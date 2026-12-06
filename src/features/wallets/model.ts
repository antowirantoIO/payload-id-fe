import { canViewModule, type WorkspaceProfile } from '@/lib/auth/workspace'
import type { Wallet, WalletMutation } from './contracts'

export {
  compareDecimals as compareWalletBalances,
  formatDecimalMoney as walletMoney,
  sumDecimals as sumWalletBalances,
} from '@/lib/decimal-money'

export const walletListHref = '/balances/wallets'
export const walletDetailHref = (merchantId: string) =>
  `${walletListHref}/${encodeURIComponent(merchantId)}`
export const balanceFields = ['balance', 'hold_balance', 'available_balance'] as const

export function searchWallets(rows: Wallet[], search: string) {
  const terms = search
    .toLowerCase()
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean)
  if (!terms.length) return rows
  return rows.filter((row) => {
    const fields = [
      row.id,
      row.merchant?.id,
      row.merchant?.code,
      row.merchant?.name,
      row.tenant?.code,
      row.tenant?.name,
    ]
    return terms.some((term) => fields.some((value) => value?.toLowerCase().includes(term)))
  })
}

export function walletScope(profile: WorkspaceProfile) {
  return {
    merchantId: profile.merchant_id || undefined,
    tenantId: profile.tenant_id,
    allTenants:
      !profile.merchant_id &&
      profile.tenant_type === 'PLATFORM' &&
      profile.roles.some((role) => role.code === 'SUPER_ADMIN'),
  }
}

export function walletInScope(wallet: Wallet, scope: ReturnType<typeof walletScope>) {
  if (scope.merchantId)
    return wallet.merchant?.id === scope.merchantId && wallet.tenant?.id === scope.tenantId
  return scope.allTenants || wallet.tenant?.id === scope.tenantId
}

export function canManageWallets(profile: WorkspaceProfile) {
  return (
    canViewModule(profile, 'accounting', 'wallets') &&
    !profile.merchant_id &&
    (walletScope(profile).allTenants || profile.permissions.includes('wallet.admin'))
  )
}

export function walletStatementCsv(wallet: Wallet, history: WalletMutation[]) {
  const columns = [
    'mutation_id',
    'wallet_id',
    'created_at',
    'currency',
    'type',
    'direction',
    'amount',
    'balance_before',
    'balance_after',
    'hold_before',
    'hold_after',
    'status_before',
    'status_after',
    'reference_type',
    'reference_id',
    'description',
  ]
  return [
    columns,
    ...history.map((entry) => [
      entry.id,
      wallet.id,
      entry.created_at,
      wallet.currency,
      entry.mutation_type,
      entry.direction,
      entry.amount,
      entry.balance_before,
      entry.balance_after,
      entry.hold_before,
      entry.hold_after,
      entry.status_before ?? '',
      entry.status_after ?? '',
      entry.reference_type,
      entry.reference_id,
      entry.description ?? '',
    ]),
  ]
    .map((row) =>
      row
        .map((value) => {
          const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value
          return `"${safe.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
}
