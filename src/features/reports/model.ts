import { z } from 'zod'

const dayMs = 86_400_000
export const intervals = ['daily', 'weekly', 'monthly'] as const
export const groups = ['channel', 'merchant', 'provider'] as const
export const dimensions = [
  'merchant_id',
  'channel_id',
  'provider_id',
  'tenant_id',
  'currency',
] as const
export const metrics = [
  'count',
  'volume',
  'fee',
  'platform_revenue',
  'provider_fee',
  'reseller_markup',
  'net_amount',
  'platform_fee',
] as const
export const reportTypes = ['revenue', 'fee', 'refund', 'custom'] as const
export const exportTypes = ['revenue', 'fee'] as const
export const formats = ['csv', 'json'] as const
export const scheduleTypes = [
  'transaction_summary',
  'settlement',
  'revenue',
  'fee',
  'refund',
  'payout',
  'recon',
  'merchant_growth',
  'provider_performance',
  'reseller_revenue',
] as const
export const statuses = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const
export const dateRange = z.object({ start_date: z.iso.date(), end_date: z.iso.date() })
const validRange = ({ start_date, end_date }: Range) => start_date <= end_date
export const rangeSchema = dateRange.refine(validRange)
export const reportSchema = dateRange
  .extend({
    type: z.enum(reportTypes),
    group_by: z.enum(groups),
    interval: z.enum(['', ...intervals]),
    merchant_id: z.string().optional(),
    dimensions: z.array(z.enum(dimensions)),
    metrics: z.array(z.enum(metrics)),
  })
  .refine(
    (v) =>
      validRange(v) && (v.type !== 'custom' || Boolean(v.dimensions.length || v.metrics.length)),
  )
export const exportSchema = dateRange
  .extend({
    type: z.enum(exportTypes),
    format: z.enum(formats),
    group_by: z.enum(groups),
    interval: z.enum(intervals),
    merchant_id: z.string().optional(),
  })
  .refine(validRange)
export const scheduleSchema = z.object({
  report_type: z.enum(scheduleTypes),
  schedule: z.enum(intervals),
  recipients: z.array(z.email()).min(1).max(20),
  filters: rangeSchema.optional(),
})
export const scheduleRecord = scheduleSchema.extend({ id: z.uuid(), created_at: z.iso.datetime() })
export const jobRecord = z
  .object({
    ...exportSchema.shape,
    id: z.uuid(),
    created_at: z.number().int().nonnegative().max(253_402_214_400_000),
  })
  .refine(validRange)
export type Range = z.infer<typeof dateRange>
export type Report = z.infer<typeof reportSchema>
export type Job = z.infer<typeof jobRecord>
export type Schedule = z.infer<typeof scheduleRecord>
export type Workspace = {
  scope: string
  tenant: string
  today: string
  merchants: { id: string; name: string }[]
  read: boolean
  financial: boolean
  export: boolean
  schedule: boolean
}

const utc = (value: string) => Date.parse(`${value}T00:00:00Z`)
const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10)
export function defaultRange(today: string): Range {
  return { start_date: isoDay(utc(today) - 29 * dayMs), end_date: today }
}

function period(day: string, interval: Report['interval']) {
  if (interval === 'daily') return day
  if (interval !== 'weekly') return day.slice(0, 7)
  const date = new Date(utc(day))
  const thursday = utc(day) + (4 - (date.getUTCDay() || 7)) * dayMs
  const year = new Date(thursday).getUTCFullYear()
  const week = Math.ceil(((thursday - Date.UTC(year, 0, 1)) / dayMs + 1) / 7)
  return `${year}-${String(week).padStart(2, '0')}`
}

const channels = [
  { code: 'VA', revenue: '4101', expense: '5111' },
  { code: 'QRIS', revenue: '4102', expense: '5112' },
  { code: 'EWALLET', revenue: '4103', expense: '5113' },
  { code: 'RETAIL', revenue: '4104', expense: '5115' },
  { code: 'CARD', revenue: '4105', expense: '5116' },
  { code: 'OTHER', revenue: '4109', expense: null },
] as const

export function fixture(w: Workspace) {
  return w.merchants.flatMap((merchant, i) =>
    Array.from({ length: 90 }, (_, offset) => {
      const at = utc(w.today) - offset * dayMs
      // Use the absolute day so surviving rows remain stable across UTC midnight.
      const index = Math.floor(at / dayMs) + i * 17
      const channel = channels[index % channels.length]
      const volume = 50_000 + (index % 71) * 8_500
      const platform_fee = 1_000 + (index % 17) * 130
      const provider_fee = channel.expense ? 300 + (index % 13) * 65 : 0
      const reseller_markup = i === 1 ? 150 : 0
      const fee = platform_fee + provider_fee + reseller_markup
      return {
        day: isoDay(at),
        merchant_id: merchant.id,
        channel_id: channel.code,
        provider_id: channel.expense ? 'Doku' : '—',
        tenant_id: w.tenant,
        currency: 'IDR',
        count: 1,
        volume,
        fee,
        platform_revenue: platform_fee,
        platform_fee,
        provider_fee,
        reseller_markup,
        net_amount: volume - fee,
      }
    }),
  )
}
export type Fixture = ReturnType<typeof fixture>
export type Cell = string | number
export type ReportTable = { columns: string[]; rows: Cell[][] }
const within = (day: string, v: Range) => day >= v.start_date && day <= v.end_date
export const merchantAllowed = (w: Workspace, id?: string) =>
  !id || w.merchants.some((m) => m.id === id)
export function buildReport(data: Fixture, v: Report): ReportTable {
  const grouping =
    v.type === 'revenue'
      ? [`${v.group_by}_id` as (typeof dimensions)[number]]
      : v.type === 'custom'
        ? [...new Set(v.dimensions)]
        : []
  const values =
    v.type === 'custom'
      ? [...new Set(v.metrics)]
      : v.type === 'revenue'
        ? ([
            'count',
            'volume',
            'fee',
            'platform_revenue',
            'provider_fee',
            'reseller_markup',
          ] as const)
        : ([
            'count',
            'volume',
            'fee',
            'platform_fee',
            'provider_fee',
            'reseller_markup',
            'platform_revenue',
          ] as const)
  const byPeriod = v.type !== 'revenue' && (v.type !== 'custom' || !!v.interval)
  const buckets = new Map<string, { keys: string[]; totals: number[] }>()
  for (const row of data) {
    if (!within(row.day, v) || (v.merchant_id && row.merchant_id !== v.merchant_id)) continue
    const keys = [
      ...(byPeriod ? [period(row.day, v.interval)] : []),
      ...grouping.map((key) => row[key]),
    ]
    const lookup = JSON.stringify(keys)
    const bucket = buckets.get(lookup) ?? { keys, totals: values.map(() => 0) }
    values.forEach((metric, i) => {
      bucket.totals[i] += row[metric]
    })
    buckets.set(lookup, bucket)
  }
  return {
    columns: [...(byPeriod ? ['period'] : []), ...grouping, ...values],
    rows: [...buckets.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, row]) => [...row.keys, ...row.totals]),
  }
}

export function financialReport(data: Fixture, range: Range) {
  const filtered = data.filter((row) => within(row.day, range))
  const sum = (rows: Fixture, key: (typeof metrics)[number]) =>
    rows.reduce((total, row) => total + row[key], 0)
  const balances = (rows: Fixture) =>
    rows.reduce(
      (total, row) => {
        total.cash_position += Math.floor(row.net_amount * 0.8)
        total.wallet_total += Math.floor(row.net_amount * (row.channel_id === 'QRIS' ? 0.95 : 0.65))
        total.provider_receivable += Math.floor(row.volume * 0.15)
        total.reseller_payable += row.reseller_markup
        return total
      },
      { cash_position: 0, wallet_total: 0, provider_receivable: 0, reseller_payable: 0 },
    )
  const outstanding = balances(filtered)
  const current = balances(data)
  const gross = sum(filtered, 'platform_revenue')
  const cost = sum(filtered, 'provider_fee')
  const byChannel = channels.map((channel) => {
    const rows = filtered.filter((row) => row.channel_id === channel.code)
    const revenue = sum(rows, 'platform_revenue')
    const expense = sum(rows, 'provider_fee')
    return {
      ...channel,
      revenue_amount: revenue,
      expense_amount: expense,
      profit: revenue - expense,
    }
  })
  return {
    count: filtered.length,
    tpv: sum(filtered, 'volume'),
    gross_revenue: gross,
    cost_of_revenue: cost,
    net_revenue: gross - cost,
    outstanding: {
      ...outstanding,
      merchant_payable: outstanding.wallet_total + Math.floor(outstanding.provider_receivable / 2),
    },
    coverage: {
      cash_balance: current.cash_position,
      wallet_total: current.wallet_total,
      shortfall: Math.max(0, current.wallet_total - current.cash_position),
      coverage_ratio: current.wallet_total
        ? Number((current.cash_position / current.wallet_total).toFixed(4))
        : 999.99,
      status: current.cash_position >= current.wallet_total ? 'OK' : 'WARNING',
    },
    byChannel,
  }
}

export const jobTiming = { processing: 1000, completed: 3000, lifetime: 86_400_000 }
export function jobTable(data: Fixture, job: Job) {
  return buildReport(data, { ...job, dimensions: [], metrics: [] })
}
export function jobStatus(job: Job, now: number, hasRows: boolean): (typeof statuses)[number] {
  const elapsed = now - job.created_at
  if (elapsed < jobTiming.processing) return 'PENDING'
  if (elapsed < jobTiming.completed) return 'PROCESSING'
  if (!hasRows) return 'FAILED'
  return elapsed >= jobTiming.completed + jobTiming.lifetime ? 'EXPIRED' : 'COMPLETED'
}

export function serialize(table: ReportTable, format: Job['format']) {
  if (format === 'json')
    return JSON.stringify(
      table.rows.map((row) => Object.fromEntries(table.columns.map((key, i) => [key, row[i]]))),
      null,
      2,
    )
  return [table.columns, ...table.rows]
    .map((row) =>
      row
        .map((cell) => {
          if (typeof cell === 'number') return String(cell)
          const text = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(cell) ? `'${cell}` : cell
          return `"${text.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
}
