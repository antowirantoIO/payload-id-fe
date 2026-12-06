import 'server-only'

import { demoPostedPayments } from '@/features/transactions/server'
import { canViewModule, type WorkspaceProfile } from '@/lib/auth/workspace'
import { demoLedgerEntries } from './fixtures'

export function ledgerWorkspace(profile: WorkspaceProfile) {
  const canWrite =
    !profile.merchant_id &&
    profile.tenant_type === 'PLATFORM' &&
    (profile.roles.some(({ code }) => code === 'SUPER_ADMIN') ||
      profile.permissions.includes('ledger.admin'))
  const entries = demoLedgerEntries(
    profile,
    canViewModule(profile, 'payment', 'transactions') ? demoPostedPayments() : [],
  )
  return {
    entries,
    canWrite,
    scope: JSON.stringify([
      profile.id,
      profile.tenant_id,
      profile.merchant_id,
      profile.tenant_type,
      [...profile.roles.map(({ code }) => code)].sort(),
      canWrite,
    ]),
    tenant: {
      id: profile.tenant_id,
      code: 'WS',
      name: 'Workspace',
      type: profile.tenant_type,
      status: 'ACTIVE',
    },
  }
}

export { demoLedgerAccounts } from './fixtures'
export { ledgerHref } from './model'
