import 'server-only'
import { createHash } from 'node:crypto'
import { canViewModule, type WorkspaceProfile } from '@/lib/auth/workspace'
import { type Draft, defaultMerchant, type Row, type Workspace } from './model'

function id(value: string) {
  const hex = createHash('sha256').update(`pricing:${value}`).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

export function pricingWorkspace(profile: WorkspaceProfile): Workspace {
  const accounting = canViewModule(profile, 'accounting', 'fees')
  const provider = canViewModule(profile, 'provider', 'fees')
  const has = (permission: string) => profile.permissions.includes(permission)
  const permissions = {
    rule: {
      read: accounting,
      create: has('fee.create'),
      update: has('fee.update'),
      remove: has('fee.update'),
    },
    provider: {
      read: provider,
      create: has('fee.create'),
      update: has('fee.update'),
      remove: has('fee.delete'),
    },
    markup: { read: accounting, create: has('fee.create'), update: false, remove: false },
  }
  const tenant = { id: profile.tenant_id, name: 'Demo workspace' }
  const merchants = (
    profile.merchant_id ? ['Demo merchant'] : ['Nusantara Retail', 'Kopi Kota', 'Sagara Digital']
  ).map((name) => ({ id: profile.merchant_id ?? id(`${tenant.id}:${name}`), name }))
  const providers = ['Nusantara Pay', 'Sagara Gateway'].map((name) => ({ id: id(name), name }))
  const channels = ['QRIS', 'Virtual Account', 'Bank Transfer'].map((name) => ({
    id: id(name),
    name,
  }))
  const common = { currency: 'IDR', effective_from: '2026-01-01' } as const
  const scope = { tenant_id: tenant.id, channel_id: channels[0].id, direction: 'PAYIN' } as const
  const pairs = { provider_id: providers[0].id, channel_id: channels[0].id }
  const drafts: Draft[] = [
    {
      ...common,
      ...scope,
      ...pairs,
      kind: 'rule',
      merchant_id: defaultMerchant,
      fee_type: 'PERCENTAGE',
      percentage_amount: '0.015',
      min_fee: '500',
    },
    {
      ...common,
      ...scope,
      ...pairs,
      kind: 'rule',
      merchant_id: merchants[0].id,
      fee_type: 'COMBINATION',
      percentage_amount: '0.01',
      flat_amount: '500',
      max_fee: '8000',
    },
    {
      ...common,
      ...scope,
      provider_id: providers[1].id,
      channel_id: channels[2].id,
      direction: 'PAYOUT',
      kind: 'rule',
      merchant_id: defaultMerchant,
      fee_type: 'FLAT',
      flat_amount: '2500',
    },
    { ...common, ...pairs, kind: 'provider', fee_type: 'PERCENTAGE', percentage_amount: '0.005' },
    {
      ...common,
      provider_id: providers[1].id,
      channel_id: channels[2].id,
      kind: 'provider',
      fee_type: 'FLAT',
      flat_amount: '1000',
    },
    { ...common, ...scope, kind: 'markup', fee_type: 'FLAT', flat_amount: '200' },
  ]
  const base: Row[] = drafts.flatMap((draft, index) => {
    if (!permissions[draft.kind].read) return []
    const key = id(`${tenant.id}:${profile.merchant_id ?? ''}:${index}`)
    const at = `${common.effective_from}T00:00:00.000Z`
    return [
      {
        ...draft,
        id: key,
        revision: key,
        created_at: at,
        updated_at: at,
        is_active: true,
        tiers: [],
      },
    ]
  })
  return {
    scope: JSON.stringify([profile.id, tenant.id, profile.merchant_id, permissions]),
    tenant,
    merchants,
    providers,
    channels,
    base,
    permissions,
  }
}
