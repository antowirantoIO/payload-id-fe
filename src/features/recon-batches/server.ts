import 'server-only'
import { createHash } from 'node:crypto'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { batchStatuses, makeBatch, sampleRows, sources, type Tenant } from './model'

function uuid(...parts: (number | string)[]) {
  const h = createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export function reconWorkspace(profile: WorkspaceProfile) {
  const platform = profile.tenant_type === 'PLATFORM' && !profile.merchant_id
  const permissions = {
    trigger: platform || profile.permissions.includes('recon.trigger'),
    import: platform || profile.permissions.includes('recon.import'),
  }
  const tenant: Tenant = {
    id: profile.tenant_id,
    code: 'DEMO-T1',
    name: 'Demo Workspace',
    type: profile.tenant_type,
    status: 'ACTIVE',
  }
  const tenants = platform
    ? [
        tenant,
        {
          ...tenant,
          id: uuid('recon-tenant', profile.tenant_id),
          name: 'Demo Reseller',
          code: 'DEMO-T2',
          type: 'RESELLER',
        },
      ]
    : [tenant]
  const providers = ['Nusantara Pay', 'Aruna Payments', 'Sagara Gateway'].map((name, index) => ({
    id: uuid('recon-provider', profile.tenant_id, index),
    code: `DEMO-P${index + 1}`,
    name,
  }))
  const base = Array.from({ length: 24 }, (_, index) => {
    const owner = tenants[index % tenants.length]
    const provider = providers[index % providers.length]
    const at = new Date(Date.UTC(2026, 11, 6 - index, 3)).toISOString()
    const date = at.slice(0, 10)
    const source = sources[index % sources.length]
    return makeBatch(
      uuid('recon-batch', owner.id, provider.id, index),
      owner,
      provider,
      date,
      at,
      source,
      batchStatuses[(index + 2) % batchStatuses.length],
      sampleRows(date),
      source === 'FILE_IMPORT' ? 'provider-demo.csv' : undefined,
    )
  })
  return {
    base,
    tenant,
    providers,
    permissions,
    canResolve: platform || profile.permissions.includes('recon.resolve'),
    scope: JSON.stringify([
      profile.id,
      profile.tenant_id,
      profile.merchant_id,
      platform,
      permissions,
    ]),
  }
}
