import 'server-only'
import { canViewModule, type WorkspaceProfile } from '@/lib/auth/workspace'
import type { Workspace } from './model'

export function reportsWorkspace(profile: WorkspaceProfile): Workspace {
  const read = canViewModule(profile, 'accounting', 'reports')
  const financial = canViewModule(profile, 'accounting', 'financial')
  const canExport = canViewModule(profile, 'accounting', 'exports')
  const schedule = read && profile.permissions.includes('report.create')
  return {
    scope: JSON.stringify([profile.id, profile.tenant_id, profile.merchant_id]),
    tenant: profile.tenant_id,
    today: new Date().toISOString().slice(0, 10),
    merchants: profile.merchant_id
      ? [{ id: profile.merchant_id, name: 'Merchant' }]
      : ['Nusantara Retail', 'Kopi Kota', 'Sagara Digital'].map((name, index) => ({
          id: `merchant-${index + 1}`,
          name,
        })),
    read,
    financial,
    export: canExport,
    schedule,
  }
}
