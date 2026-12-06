import 'server-only'
import { canViewModule, type WorkspaceProfile } from '@/lib/auth/workspace'

export function merchantScheduleAccess(profile: WorkspaceProfile) {
  if (!canViewModule(profile, 'accounting', 'schedules')) return
  const platform = profile.tenant_type === 'PLATFORM' && !profile.merchant_id
  return {
    scope: JSON.stringify([profile.id, profile.tenant_id, profile.merchant_id]),
    canWrite: platform || profile.permissions.includes('settlement.update'),
    tenantId: platform ? undefined : profile.tenant_id,
  }
}
