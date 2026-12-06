import 'server-only'

import { payoutAccess } from './lib/access'
import { filterPayouts, mockPayouts } from './lib/mock'
import type { WorkspaceProfile } from '@/lib/auth/workspace'

export function findWorkspacePayout(profile: WorkspaceProfile, id: string) {
  return filterPayouts(mockPayouts, {}, payoutAccess(profile).scope).find((row) => row.id === id)
}
