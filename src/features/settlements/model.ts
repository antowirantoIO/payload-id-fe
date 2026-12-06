import { z } from 'zod'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import {
  type DemoAction,
  demoActions,
  type Settlement,
  type SettlementItem,
  type SettlementPermissions,
  type SettlementRecord,
  settlementModes,
} from './contracts'

export const settlementListHref = '/settlements/manage'
export const settlementHref = (id: string) => `${settlementListHref}/${encodeURIComponent(id)}`
export const amounts = [
  'gross_amount',
  'total_fee',
  'net_amount',
  'settlement_fee',
  'final_amount',
] as const
export const reasonRequired = (action: DemoAction) =>
  action === 'cancel' || action === 'reject' || action === 'failDemo'

export const initialStatus = (mode: Settlement['settlement_mode']) =>
  mode === 'WALLET' ? 'COMPLETED' : 'PENDING_APPROVAL'

export const statusAfter = (action: DemoAction): Settlement['status'] => {
  if (action === 'completeDemo') return 'COMPLETED'
  if (action === 'failDemo') return 'FAILED'
  if (action === 'cancel' || action === 'reject') return 'CANCELLED'
  return 'PROCESSING'
}

export function settlementAccess(profile: WorkspaceProfile) {
  const platform = profile.tenant_type === 'PLATFORM' && !profile.merchant_id
  return {
    allTenants: platform,
    tenantId: profile.tenant_id,
    merchantId: profile.merchant_id,
    permissions: {
      approve: platform && profile.permissions.includes('settlement.approve'),
      trigger: platform && profile.permissions.includes('settlement.trigger'),
    },
  }
}

export function availableActions(
  { status, settlement_mode }: Pick<Settlement, 'status' | 'settlement_mode'>,
  permissions: SettlementPermissions,
): DemoAction[] {
  if (status === 'PENDING_APPROVAL' && permissions.approve) return ['approve', 'reject', 'cancel']
  if (status === 'PENDING' && permissions.approve) return ['cancel']
  if (status === 'FAILED' && permissions.trigger) return ['retry']
  if (status === 'PROCESSING' && settlement_mode === 'BANK' && permissions.trigger)
    return ['completeDemo', 'failDemo']
  return []
}

const eventFields = { id: z.uuid(), at: z.iso.datetime() }
export const eventSchema = z.discriminatedUnion('kind', [
  z.object({
    ...eventFields,
    kind: z.literal('action'),
    settlementId: z.uuid(),
    action: z.enum(demoActions),
    revision: z.uuid().nullable().optional(),
    reason: z.string().trim().max(240),
  }),
  z.object({
    ...eventFields,
    kind: z.literal('trigger'),
    merchantId: z.uuid(),
    mode: z.enum(settlementModes),
  }),
])
export const eventsSchema = z.array(eventSchema)
export type SettlementEvent = z.infer<typeof eventsSchema>[number]

export function buildRecord(
  input: Pick<
    Settlement,
    | 'id'
    | 'merchant'
    | 'tenant'
    | 'settlement_reference'
    | 'settlement_mode'
    | 'status'
    | 'created_at'
  >,
  count: number,
  seed: number,
  ids: (index: number) => [string, string],
): SettlementRecord {
  let gross = 0
  let fees = 0
  const items = Array.from({ length: count }, (_, index): SettlementItem => {
    const [id, transaction_id] = ids(index)
    const amount = 58_000 + seed * 2_500 + index * 4_250
    const fee = 1_100 + index * 50
    gross += amount
    fees += fee
    return {
      id,
      settlement_id: input.id,
      transaction_id,
      transaction_amount: amount.toFixed(2),
      fee_amount: fee.toFixed(2),
      net_amount: (amount - fee).toFixed(2),
      created_at: input.created_at,
    }
  })
  const bankFee = input.settlement_mode === 'BANK' ? 2_500 : 0
  const processed = ['PROCESSING', 'COMPLETED', 'FAILED'].includes(input.status)
  const cutOffDate = new Date(input.created_at)
  cutOffDate.setUTCDate(cutOffDate.getUTCDate() - 1)
  return {
    items,
    settlement: {
      ...input,
      total_transactions: count,
      gross_amount: gross.toFixed(2),
      total_fee: fees.toFixed(2),
      net_amount: (gross - fees).toFixed(2),
      settlement_fee: bankFee.toFixed(2),
      final_amount: (gross - fees - bankFee).toFixed(2),
      currency: 'IDR',
      schedule_date: input.created_at,
      cut_off_date: cutOffDate.toISOString(),
      updated_at: input.created_at,
      ...(processed ? { processed_at: input.created_at } : {}),
      ...(input.status === 'COMPLETED' ? { completed_at: input.created_at } : {}),
      ...(input.status === 'FAILED' ? { failed_at: input.created_at } : {}),
    },
  }
}

export function applyAction(
  row: Settlement,
  event: Extract<SettlementEvent, { kind: 'action' }>,
  permissions: SettlementPermissions,
  actor: NonNullable<Settlement['approved_by']>,
): Settlement | null {
  if (!availableActions(row, permissions).includes(event.action)) return null
  const reason = event.reason.trim()
  if (reason.length > 240 || (reasonRequired(event.action) && !reason)) return null
  const next = { ...row, status: statusAfter(event.action), updated_at: event.at }
  if (event.action === 'reject' || event.action === 'cancel') return next
  if (event.action === 'completeDemo') return { ...next, completed_at: event.at }
  if (event.action === 'failDemo') return { ...next, failed_at: event.at, failure_reason: reason }
  return {
    ...next,
    processed_at: event.at,
    approved_at: event.at,
    failed_at: undefined,
    failure_reason: undefined,
    ...(event.action === 'approve' ? { approved_by: actor } : {}),
  }
}

type Trigger = Extract<SettlementEvent, { kind: 'trigger' }>

export function buildManualSettlement(event: Trigger, sample: Settlement) {
  return buildRecord(
    {
      id: event.id,
      tenant: sample.tenant,
      merchant: sample.merchant,
      settlement_reference: `STL-MOCK-${event.id.toUpperCase()}`,
      settlement_mode: event.mode,
      status: initialStatus(event.mode),
      created_at: event.at,
    },
    4,
    2,
    (index) => {
      const stem = event.id.slice(0, -2)
      return [`${stem}${(16 + index).toString(16)}`, `${stem}${(32 + index).toString(16)}`]
    },
  )
}

export function projectSettlements(
  base: SettlementRecord[],
  events: SettlementEvent[],
  permissions: SettlementPermissions,
  actor: NonNullable<Settlement['approved_by']>,
) {
  const records = new Map(base.map((record) => [record.settlement.id, record]))
  const history = new Map<
    string,
    { event: SettlementEvent; from?: Settlement['status']; to: Settlement['status'] }[]
  >()
  const seen = new Set<string>()
  const merchants = new Map(base.map(({ settlement }) => [settlement.merchant?.id, settlement]))
  for (const event of events) {
    if (seen.has(event.id)) continue
    if (event.kind === 'trigger') {
      const sample = merchants.get(event.merchantId)
      if (!permissions.trigger || !sample || records.has(event.id)) continue
      const record = buildManualSettlement(event, sample)
      records.set(event.id, record)
      history.set(event.id, [{ event, to: record.settlement.status }])
      seen.add(event.id)
      continue
    }
    const record = records.get(event.settlementId)
    if (!record) continue
    const entries = history.get(event.settlementId) ?? []
    const revision = entries.at(-1)?.event.id ?? null
    if (event.revision !== undefined && event.revision !== revision) continue
    const settlement = applyAction(record.settlement, event, permissions, actor)
    if (!settlement) continue
    records.set(settlement.id, { ...record, settlement })
    seen.add(event.id)
    entries.push({ event, from: record.settlement.status, to: settlement.status })
    history.set(settlement.id, entries)
  }
  return { records, history }
}

export function searchSettlements(rows: Settlement[], search: string) {
  const terms = search
    .toLowerCase()
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean)
  if (!terms.length) return rows
  return rows.filter((row) =>
    terms.some((term) =>
      [
        row.settlement_reference,
        row.id,
        row.merchant?.name,
        row.merchant?.code,
        row.tenant?.name,
        row.tenant?.code,
      ].some((value) => value?.toLowerCase().includes(term)),
    ),
  )
}

export function toSettlementCsv(fields: readonly string[], rows: string[][]) {
  return [fields, ...rows]
    .map((row) =>
      row
        .map((value) => {
          const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value
          return `"${safe.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
}
