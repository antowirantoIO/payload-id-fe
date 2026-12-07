import { z } from 'zod'

export const scheduleTypes = ['T+0_REALTIME', 'T+0_BATCHING', 'T+1', 'T+2'] as const
export const scheduleModes = ['WALLET', 'BANK'] as const
export const channelCodes = [
  'BCA_VA',
  'BNI_VA',
  'BRI_VA',
  'MANDIRI_VA',
  'QRIS',
  'OVO',
  'DANA',
  'SHOPEEPAY',
] as const
export const schedulesHref = (merchantId: string) =>
  `/merchants/${encodeURIComponent(merchantId)}?tab=settlement#settlement-schedules`
export const scheduleHref = (merchantId: string, id: string) =>
  `/merchants/${encodeURIComponent(merchantId)}/settlement-schedules/${encodeURIComponent(id)}`

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const windowFields = z.object({
  cutoff_time_start: time,
  cutoff_time_end: time,
  settle_at_time: time,
})
const pair = z.object({
  merchant_id: z.uuid(),
  tenant_id: z.uuid(),
  channel_code: z.enum(channelCodes),
})
const settings = z.object({
  settlement_type: z.enum(scheduleTypes),
  settlement_mode: z.enum(scheduleModes),
})
const inputSchema = pair.extend(settings.shape).extend({ windows: z.array(windowFields).max(24) })
export type ScheduleInput = z.infer<typeof inputSchema>
export type WindowInput = z.infer<typeof windowFields>
export type ScheduleConfig = z.infer<typeof pair> &
  z.infer<typeof settings> & {
    id: string
    is_active: boolean
    created_at: string
    updated_at: string
  }
export type ScheduleDetail = { config: ScheduleConfig; windows: (WindowInput & { id: string })[] }
export type ScheduleMerchant = { id: string; tenantId: string; label: string }

const eventFields = { id: z.uuid(), at: z.iso.datetime() }
export const scheduleEvent = z.discriminatedUnion('kind', [
  z.object({
    ...eventFields,
    kind: z.literal('create'),
    input: inputSchema,
    windowIds: z.array(z.uuid()).max(24),
  }),
  z.object({ ...eventFields, kind: z.literal('delete'), id: z.string().min(1) }),
])
export type ScheduleEvent = z.infer<typeof scheduleEvent>
export const scheduleEvents = z.array(scheduleEvent)

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))

export function validateSchedule(
  input: ScheduleInput,
  merchants: ScheduleMerchant[],
  records: Iterable<ScheduleDetail>,
) {
  if (!inputSchema.safeParse(input).success) return 'invalid' as const
  if (
    !merchants.some(({ id, tenantId }) => id === input.merchant_id && tenantId === input.tenant_id)
  )
    return 'missing' as const
  if (input.settlement_type === 'T+0_REALTIME') {
    if (input.settlement_mode !== 'WALLET' || input.windows.length) return 'realtime' as const
  } else if (!input.windows.length) return 'windowRequired' as const
  const occupied = new Uint8Array(1440)
  for (const window of input.windows) {
    const start = toMinutes(window.cutoff_time_start)
    const end = toMinutes(window.cutoff_time_end)
    for (let minute = start; minute <= end + (end < start ? 1440 : 0); minute++) {
      const key = minute % 1440
      if (occupied[key]) return 'overlap' as const
      occupied[key] = 1
    }
  }
  for (const { config } of records) {
    if (config.merchant_id === input.merchant_id && config.channel_code === input.channel_code)
      return 'duplicate' as const
  }
  return null
}

export function makeSchedule(
  input: ScheduleInput,
  id: string,
  at: string,
  windowIds: string[],
  active = true,
): ScheduleDetail {
  const { windows, ...config } = input
  return {
    config: { ...config, id, is_active: active, created_at: at, updated_at: at },
    windows: windows.map((window, index) => ({ ...window, id: windowIds[index] })),
  }
}

export function projectSchedules(
  base: ScheduleDetail[],
  events: ScheduleEvent[],
  merchants: ScheduleMerchant[],
  canWrite: boolean,
) {
  const merchantTenants = new Map(merchants.map(({ id, tenantId }) => [id, tenantId]))
  const records = new Map(
    base
      .filter(({ config }) => merchantTenants.get(config.merchant_id) === config.tenant_id)
      .map((row) => [row.config.id, row]),
  )
  if (!canWrite) return records
  for (const event of events) {
    if (event.kind === 'delete') {
      records.delete(event.id)
    } else if (
      !records.has(event.id) &&
      event.windowIds.length === event.input.windows.length &&
      !validateSchedule(event.input, merchants, records.values())
    ) {
      records.set(event.id, makeSchedule(event.input, event.id, event.at, event.windowIds))
    }
  }
  return records
}

export function scheduleCsv(rows: ScheduleConfig[]) {
  const fields = [
    'id',
    'merchant_id',
    'tenant_id',
    'channel_code',
    'settlement_type',
    'settlement_mode',
    'is_active',
    'created_at',
    'updated_at',
  ] as const
  return [
    [...fields, 'data_source'],
    ...rows.map((row) => [...fields.map((field) => String(row[field])), 'DEMO']),
  ]
    .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
    .join('\r\n')
}
