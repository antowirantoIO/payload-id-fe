import 'server-only'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { demoWallets } from './fixtures'
import { canManageWallets, walletScope } from './model'

export { demoWalletHistory, findDemoWallet } from './fixtures'

export function walletWorkspace(profile: WorkspaceProfile) {
  const { merchantId, tenantId, allTenants } = walletScope(profile)
  const canManage = canManageWallets(profile)
  return {
    base: demoWallets(profile),
    canManage,
    scope: JSON.stringify([
      profile.id,
      tenantId,
      merchantId,
      profile.tenant_type,
      allTenants,
      canManage,
    ]),
  }
}
