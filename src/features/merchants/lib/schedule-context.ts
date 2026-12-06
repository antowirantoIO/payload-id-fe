import { scheduleWorkspace } from '@/features/settlement-schedules/client'

export type MerchantScheduleAccess = { scope: string; canWrite: boolean; tenantId?: string }

export function merchantScheduleContext(
  merchant: { id: string; name: string; tenant: { id: string } | null },
  access?: MerchantScheduleAccess,
) {
  if (!access || !merchant.tenant || (access.tenantId && access.tenantId !== merchant.tenant.id))
    return
  return scheduleWorkspace(
    { id: merchant.id, tenantId: merchant.tenant.id, label: merchant.name },
    access.scope,
    access.canWrite,
  )
}
