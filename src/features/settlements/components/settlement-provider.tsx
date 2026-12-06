'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import type {
  DemoAction,
  Settlement,
  SettlementMode,
  SettlementPermissions,
  SettlementRecord,
} from '../contracts'
import {
  applyAction,
  buildManualSettlement,
  eventSchema,
  eventsSchema,
  projectSettlements,
  type SettlementEvent,
} from '../model'

function useSettlementState({
  base,
  scope,
  permissions,
  actor,
}: {
  base: SettlementRecord[]
  scope: string
  permissions: SettlementPermissions
  actor: NonNullable<Settlement['approved_by']>
}) {
  const key = `settlements-demo-v1:${scope}`
  const [events, setEvents] = useState<SettlementEvent[] | null>(null)
  useEffect(() => {
    try {
      const result = eventsSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? '[]'))
      setEvents(result.success ? result.data : [])
    } catch {
      setEvents([])
    }
  }, [key])

  const projected = useMemo(
    () => projectSettlements(base, events ?? [], permissions, actor),
    [base, events, permissions, actor],
  )
  const samples = useMemo(
    () =>
      new Map(
        base.flatMap(({ settlement }) =>
          settlement.merchant ? [[settlement.merchant.id, settlement] as const] : [],
        ),
      ),
    [base],
  )
  const merchants = useMemo(
    () => Array.from(samples.values()).flatMap(({ merchant }) => (merchant ? [merchant] : [])),
    [samples],
  )

  function preview(merchantId: string, mode: SettlementMode) {
    const sample = samples.get(merchantId)
    if (!ready || !permissions.trigger || !sample) return null
    return buildManualSettlement(
      { kind: 'trigger', id: sample.id, at: sample.created_at, merchantId, mode },
      sample,
    ).settlement
  }

  function save(event: SettlementEvent) {
    if (!events) return
    const next = [...events, event]
    setEvents(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* In-memory fallback. */
    }
  }

  const ready = events !== null

  function act(settlementId: string, action: DemoAction, reason: string, revision: string | null) {
    const row = projected.records.get(settlementId)?.settlement
    if (revision !== (projected.history.get(settlementId)?.at(-1)?.event.id ?? null))
      return 'stale' as const
    const event = {
      kind: 'action',
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      settlementId,
      action,
      revision,
      reason: reason.trim(),
    } as const
    if (
      !events ||
      !row ||
      event.reason.length > 240 ||
      !applyAction(row, event, permissions, actor)
    )
      return 'actionError' as const
    save(event)
    return null
  }

  function trigger(merchantId: string, mode: SettlementMode) {
    if (!events || !permissions.trigger || !samples.has(merchantId)) return null
    const id = crypto.randomUUID()
    const parsed = eventSchema.safeParse({
      kind: 'trigger',
      id,
      at: new Date().toISOString(),
      merchantId,
      mode,
    })
    if (!parsed.success) return null
    save(parsed.data)
    return id
  }

  return { ...projected, merchants, permissions, ready, act, trigger, preview }
}

const SettlementContext = createContext<ReturnType<typeof useSettlementState> | null>(null)

export function SettlementProvider({
  children,
  ...props
}: Parameters<typeof useSettlementState>[0] & { children: ReactNode }) {
  return (
    <SettlementContext.Provider value={useSettlementState(props)}>
      {children}
    </SettlementContext.Provider>
  )
}

export function useSettlements() {
  const context = useContext(SettlementContext)
  if (!context) throw new Error('SettlementProvider is required')
  return context
}
