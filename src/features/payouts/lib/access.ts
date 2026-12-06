import { type WorkspaceProfile, workspaceFor } from '@/lib/auth/workspace'
import type { PayoutAccess } from './model'

export function payoutAccess(profile: WorkspaceProfile): PayoutAccess {
  const workspace = workspaceFor(profile)
  const canUpdate = profile.permissions.includes('payout.update')
  return {
    canApprove: profile.permissions.includes('payout.approve'),
    canUpdate,
    canRetry:
      canUpdate &&
      workspace === 'platform' &&
      profile.roles.some((role) => role.code === 'SUPER_ADMIN'),
    canCreate: profile.permissions.includes('payout.create') && Boolean(profile.merchant_id),
    scope: profile.merchant_id
      ? { merchantId: profile.merchant_id }
      : workspace === 'platform'
        ? {}
        : { tenantId: profile.tenant_id },
  }
}
