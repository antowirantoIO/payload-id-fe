import 'server-only'
import { createHash } from 'node:crypto'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { settlementStatuses } from './contracts'
import { buildRecord, settlementAccess } from './model'

function fixtureId(...parts: (string | number)[]) {
  const hex = createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

const names = [
  'Nusantara Retail',
  'Kopi Kota',
  'Sagara Digital',
  'Aruna Mart',
  'Toko Lestari',
  'Bumi Karya',
]

export function settlementWorkspace(profile: WorkspaceProfile) {
  const { tenantId, merchantId, allTenants, permissions } = settlementAccess(profile)
  const scope = JSON.stringify([profile.id, tenantId, merchantId, allTenants, permissions])
  const base = Array.from({ length: merchantId ? 12 : 36 }, (_, i) => {
    const group = merchantId ? 0 : i % names.length
    const tenantGroup = allTenants ? group % 2 : 0
    const id = fixtureId('settlement', allTenants ? 'platform' : tenantId, merchantId ?? '', i)
    return buildRecord(
      {
        id,
        tenant: {
          id: allTenants ? fixtureId('settlement-tenant', tenantGroup) : tenantId,
          code: `DEMO-T${tenantGroup + 1}`,
          name: allTenants ? (tenantGroup ? 'Demo Reseller' : 'Demo Platform') : 'Demo Workspace',
          type: allTenants ? (tenantGroup ? 'RESELLER' : 'PLATFORM') : profile.tenant_type,
          status: 'ACTIVE',
        },
        merchant: {
          id:
            merchantId ||
            fixtureId('settlement-merchant', allTenants ? 'platform' : tenantId, group),
          code: `DEMO-M${String(group + 1).padStart(3, '0')}`,
          name: names[group],
        },
        settlement_reference: `STL-DEMO-${String(i + 1).padStart(4, '0')}`,
        settlement_mode:
          ['PENDING_APPROVAL', 'FAILED'].includes(
            settlementStatuses[i % settlementStatuses.length],
          ) || i % 2 === 0
            ? 'BANK'
            : 'WALLET',
        status: settlementStatuses[i % settlementStatuses.length],
        created_at: new Date(Date.UTC(2026, 11, 6 - i, 0)).toISOString(),
      },
      8 + (i % 12),
      i,
      (index) => [fixtureId(id, 'item', index), fixtureId(id, 'transaction', index)],
    )
  })
  return {
    scope,
    base,
    permissions,
    actor: { id: 'demo-operator', name: 'Demo Operator', email: 'operator@example.test' },
  }
}
