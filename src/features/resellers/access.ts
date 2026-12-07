import { canViewModule, type WorkspaceProfile, workspaceFor } from '@/lib/auth/workspace'

export function resellerAccess(profile: WorkspaceProfile) {
  const read = workspaceFor(profile) === 'platform' && canViewModule(profile, 'iam', 'tenants')
  return {
    read,
    create: read && profile.permissions.includes('tenant.create'),
    update: read && profile.permissions.includes('tenant.update'),
    merchants: read && canViewModule(profile, 'iam', 'merchants'),
  }
}
