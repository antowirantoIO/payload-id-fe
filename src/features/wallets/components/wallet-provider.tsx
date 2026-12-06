'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import type { Wallet } from '../contracts'
import {
  applyWalletEvent,
  projectWallets,
  type WalletAction,
  type WalletEvent,
  walletEventSchema,
} from '../operations'

const eventsSchema = z.array(walletEventSchema)
const empty: WalletEvent[] = []

function useWalletState({
  base,
  scope,
  canManage,
}: {
  base: Wallet[]
  scope: string
  canManage: boolean
}) {
  const key = `wallet-local-v1:${scope}`
  const [events, setEvents] = useState<WalletEvent[] | null>(null)
  useEffect(() => {
    let loaded = empty
    if (canManage) {
      try {
        const parsed = eventsSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? '[]'))
        if (parsed.success) loaded = parsed.data
      } catch {
        /* Storage is optional. */
      }
    }
    setEvents(loaded)
  }, [key, canManage])

  const projected = useMemo(() => projectWallets(base, events ?? empty), [base, events])

  function runAction(walletId: string, action: WalletAction, reason: string, amount?: string) {
    const wallet = projected.wallets.find((item) => item.id === walletId)
    if (!canManage || !events || !wallet) return 'unavailable' as const
    const event = {
      id: crypto.randomUUID(),
      walletId,
      action,
      reason: reason.trim(),
      amount,
      createdAt: new Date().toISOString(),
    }
    const result = applyWalletEvent(wallet, event)
    if (result.error) return result.error
    const next = [...events, event]
    setEvents(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Keep changes in memory. */
    }
    return null
  }

  return { ...projected, canManage, ready: events !== null, runAction }
}

const WalletContext = createContext<ReturnType<typeof useWalletState> | null>(null)

export function WalletProvider({
  children,
  ...props
}: Parameters<typeof useWalletState>[0] & { children: ReactNode }) {
  return <WalletContext.Provider value={useWalletState(props)}>{children}</WalletContext.Provider>
}

export function useWallets() {
  const context = useContext(WalletContext)
  if (!context) throw new Error('WalletProvider is required')
  return context
}
