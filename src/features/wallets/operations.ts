import { z } from 'zod'
import { compareDecimals, sumDecimals } from '@/lib/decimal-money'
import type { Wallet, WalletMutation } from './contracts'

export const walletActions = ['freeze', 'unfreeze', 'credit', 'debit', 'reset'] as const
export type WalletAction = (typeof walletActions)[number]
export const sandboxBalance = '10000000.00'

export const walletEventSchema = z.object({
  id: z.uuid(),
  walletId: z.uuid(),
  action: z.enum(walletActions),
  amount: z.string().max(21).optional(),
  reason: z.string().trim().min(1).max(240),
  createdAt: z.iso.datetime({ offset: true }),
})
export type WalletEvent = z.infer<typeof walletEventSchema>

export function availableWalletActions(status: Wallet['status']): readonly WalletAction[] {
  if (status === 'ACTIVE') return ['freeze', 'credit', 'debit', 'reset']
  if (status === 'FROZEN') return ['unfreeze']
  return []
}

const amountPattern = /^\d{1,18}(\.\d{1,2})?$/

export function applyWalletEvent(wallet: Wallet, event: WalletEvent) {
  if (wallet.id !== event.walletId || !availableWalletActions(wallet.status).includes(event.action))
    return { error: 'unavailable' } as const
  if (!event.reason.trim() || event.reason.length > 240) return { error: 'invalidReason' } as const

  const { action, amount, createdAt, id, reason } = event
  let status = wallet.status
  let balance = wallet.balance
  let held = wallet.hold_balance
  let change = '0.00'
  let direction = 'STATUS'
  let mutationType: string

  if (action === 'credit' || action === 'debit') {
    if (!amount || !amountPattern.test(amount) || compareDecimals(amount, '0') <= 0)
      return { error: 'invalidAmount' } as const
    if (action === 'debit' && compareDecimals(amount, wallet.available_balance) > 0)
      return { error: 'insufficient' } as const

    direction = action === 'credit' ? 'CREDIT' : 'DEBIT'
    mutationType = `ADJUSTMENT_${direction}`
    change = amount
    balance = sumDecimals([wallet.balance, action === 'credit' ? amount : `-${amount}`])
  } else if (action === 'reset') {
    balance = sandboxBalance
    held = '0.00'
    const delta = sumDecimals([balance, `-${wallet.balance}`])
    change = delta.startsWith('-') ? delta.slice(1) : delta
    direction = 'RESET'
    mutationType = 'SANDBOX_RESET'
  } else {
    status = action === 'freeze' ? 'FROZEN' : 'ACTIVE'
    mutationType = action === 'freeze' ? 'WALLET_FROZEN' : 'WALLET_UNFROZEN'
  }

  const next: Wallet = {
    ...wallet,
    balance,
    hold_balance: held,
    available_balance: sumDecimals([balance, `-${held}`]),
    status,
    updated_at: createdAt,
    last_mutation_at: createdAt,
  }
  const mutation: WalletMutation = {
    id,
    wallet_id: wallet.id,
    merchant: wallet.merchant,
    mutation_type: mutationType,
    direction,
    amount: change,
    balance_before: wallet.balance,
    balance_after: balance,
    hold_before: wallet.hold_balance,
    hold_after: held,
    status_before: direction === 'STATUS' ? wallet.status : undefined,
    status_after: direction === 'STATUS' ? status : undefined,
    reference_type:
      action === 'reset' ? 'SANDBOX' : direction === 'STATUS' ? 'WALLET' : 'ADJUSTMENT',
    reference_id: id,
    description: reason.trim(),
    created_at: createdAt,
  }
  return { wallet: next, mutation } as const
}

export function projectWallets(base: Wallet[], events: WalletEvent[]) {
  const wallets = new Map(base.map((wallet) => [wallet.id, wallet]))
  const history = new Map<string, WalletMutation[]>()
  const seen = new Set<string>()
  for (const event of events) {
    const wallet = wallets.get(event.walletId)
    if (!wallet || seen.has(event.id)) continue
    const result = applyWalletEvent(wallet, event)
    if (!result.wallet) continue
    seen.add(event.id)
    wallets.set(wallet.id, result.wallet)
    const entries = history.get(wallet.id) ?? []
    entries.push(result.mutation)
    history.set(wallet.id, entries)
  }
  for (const entries of history.values()) entries.reverse()
  return { wallets: [...wallets.values()], history }
}
