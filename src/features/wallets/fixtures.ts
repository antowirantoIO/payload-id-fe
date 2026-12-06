import { createHash } from 'node:crypto'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import type { Wallet, WalletMutation } from './contracts'
import { walletInScope, walletScope } from './model'

const uuid = (group: number, index: number) =>
  `00000000-0000-4000-${String(8000 + group)}-${String(index).padStart(12, '0')}`
function fixtureId(namespace: string, key: string) {
  const hex = createHash('sha256')
    .update(JSON.stringify([namespace, key]))
    .digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
const date = (day: number, hours = 8) => new Date(Date.UTC(2026, 10, day, hours)).toISOString()
const decimal = (value: number) => value.toFixed(2)
const names = [
  'Nusantara Retail',
  'Kopi Kota',
  'Sagara Digital',
  'Aruna Mart',
  'Toko Lestari',
  'Bumi Karya',
]

export function demoWallets(profile: WorkspaceProfile): Wallet[] {
  const scope = walletScope(profile)
  return Array.from({ length: scope.merchantId ? 1 : 28 }, (_, index) => {
    const number = index + 1
    const code = String(number).padStart(3, '0')
    const status = index % 9 === 8 ? 'CLOSED' : index % 6 === 4 ? 'FROZEN' : 'ACTIVE'
    const balance = status === 'CLOSED' ? 0 : 7_350_000 + index * 687_500
    const held = status === 'CLOSED' ? 0 : 525_000 + index * 25_000
    const tenantGroup = (index % 2) + 1
    const merchantId =
      scope.merchantId ??
      (scope.allTenants ? uuid(2, number) : fixtureId(scope.tenantId, `merchant-${number}`))
    return {
      id: fixtureId(merchantId, 'wallet'),
      merchant: {
        id: merchantId,
        code: `DEMO-${code}`,
        name: `${names[index % names.length]}${index < names.length ? '' : ` ${Math.floor(index / names.length) + 1}`}`,
      },
      tenant: {
        id: scope.allTenants ? uuid(3, tenantGroup) : scope.tenantId,
        code: `DEMO-T${tenantGroup}`,
        name: scope.allTenants
          ? tenantGroup === 1
            ? 'Demo Platform'
            : 'Demo Reseller'
          : 'Demo Workspace',
      },
      balance: decimal(balance),
      hold_balance: decimal(held),
      available_balance: decimal(balance - held),
      currency: 'IDR',
      status,
      created_at: date(1 - index),
      updated_at: date(28 - index),
      last_mutation_at: status === 'CLOSED' ? null : date(28 - index),
    } satisfies Wallet
  }).filter((wallet) => walletInScope(wallet, scope))
}

export function demoWalletHistory(wallet: Wallet): WalletMutation[] {
  if (!wallet.last_mutation_at) return []
  const base = Number(wallet.balance)
  const hold = Number(wallet.hold_balance)
  const entries = [
    {
      type: 'SETTLEMENT_CREDIT',
      direction: 'CREDIT',
      amount: 750_000,
      before: base - 750_000,
      after: base,
      holdBefore: hold,
      holdAfter: hold,
      reference: 'SETTLEMENT',
    },
    {
      type: 'WITHDRAWAL_HOLD',
      direction: 'HOLD',
      amount: 125_000,
      before: base - 750_000,
      after: base - 750_000,
      holdBefore: hold - 125_000,
      holdAfter: hold,
      reference: 'WITHDRAWAL',
    },
    {
      type: 'SETTLEMENT_CREDIT',
      direction: 'CREDIT',
      amount: 1_250_000,
      before: base - 2_000_000,
      after: base - 750_000,
      holdBefore: hold - 125_000,
      holdAfter: hold - 125_000,
      reference: 'SETTLEMENT',
    },
  ]
  const last = Date.parse(wallet.last_mutation_at)
  return entries.map((entry, index) => ({
    id: fixtureId(wallet.id, `mutation-${index}`),
    wallet_id: wallet.id,
    merchant: wallet.merchant,
    mutation_type: entry.type,
    direction: entry.direction,
    amount: decimal(entry.amount),
    balance_before: decimal(entry.before),
    balance_after: decimal(entry.after),
    hold_before: decimal(entry.holdBefore),
    hold_after: decimal(entry.holdAfter),
    reference_type: entry.reference,
    reference_id: fixtureId(wallet.id, `reference-${index}`),
    created_at: new Date(last - index * 86_400_000).toISOString(),
  }))
}

export function findDemoWallet(profile: WorkspaceProfile, merchantId: string) {
  return demoWallets(profile).find((wallet) => wallet.merchant?.id === merchantId)
}
