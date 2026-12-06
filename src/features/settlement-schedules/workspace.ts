import { channelCodes, makeSchedule, type ScheduleMerchant, scheduleTypes } from './model'

export function scheduleWorkspace(
  merchant: ScheduleMerchant,
  accountScope: string,
  canWrite: boolean,
) {
  const base = channelCodes.slice(0, 5).map((channel_code, index) => {
    const settlement_type = scheduleTypes[index % scheduleTypes.length]
    const windows =
      settlement_type === 'T+0_REALTIME'
        ? []
        : settlement_type === 'T+0_BATCHING'
          ? [
              { cutoff_time_start: '00:00', cutoff_time_end: '11:59', settle_at_time: '13:00' },
              { cutoff_time_start: '12:00', cutoff_time_end: '23:59', settle_at_time: '01:00' },
            ]
          : [{ cutoff_time_start: '00:00', cutoff_time_end: '23:59', settle_at_time: '15:00' }]
    const id = `demo-${merchant.tenantId}-${merchant.id}-${channel_code}`
    return makeSchedule(
      {
        tenant_id: merchant.tenantId,
        merchant_id: merchant.id,
        channel_code,
        settlement_type,
        settlement_mode: settlement_type === 'T+0_REALTIME' || index % 2 === 0 ? 'WALLET' : 'BANK',
        windows,
      },
      id,
      new Date(Date.UTC(2026, 11, 1 + index)).toISOString(),
      windows.map((_, index) => `${id}-${index + 1}`),
      index !== 4,
    )
  })
  return {
    base,
    merchant,
    canWrite,
    scope: JSON.stringify([accountScope, merchant.tenantId, merchant.id]),
  }
}
