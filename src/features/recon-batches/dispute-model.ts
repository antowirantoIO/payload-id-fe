import { z } from 'zod'
import { compareDecimals } from '@/lib/decimal-money'
import type { BatchRecord, Item } from './model'

export const disputesHref = '/reconciliation/disputes'
export const disputeHref = (id: string) => `${disputesHref}/${encodeURIComponent(id)}`
export const disputeStatuses = ['OPEN', 'INVESTIGATING', 'ESCALATED', 'RESOLVED', 'CLOSED'] as const
export const priorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export const resolutions = [
  'NO_ACTION',
  'ADJUSTED_INTERNAL',
  'ADJUSTED_PROVIDER',
  'WRITE_OFF',
  'REFUND',
] as const
export const actions = ['assign', 'investigate', 'notes', 'escalate', 'resolve'] as const
export const operators = [
  { id: '702ddbb9-61b1-41cd-a5c3-9c4fcfc96043', name: 'Demo Analyst' },
  { id: 'fd5b97af-bbc0-474d-96bd-77bd1c59fde5', name: 'Demo Recon Lead' },
]

const disputeTypes = {
  AMOUNT_MISMATCH: 'AMOUNT_MISMATCH',
  STATUS_MISMATCH: 'STATUS_MISMATCH',
  INTERNAL_ONLY: 'MISSING_PROVIDER',
  PROVIDER_ONLY: 'MISSING_INTERNAL',
  FEE_MISMATCH: 'FEE_MISMATCH',
  DATE_MISMATCH: 'AMOUNT_MISMATCH',
} as const satisfies Partial<Record<Item['match_status'], string>>

const note = z.string().trim().min(1).max(1000)
export const commandSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assign'), assigned_to: z.uuid() }),
  z.object({ action: z.literal('investigate') }),
  z.object({ action: z.literal('notes'), notes: note }),
  z.object({ action: z.literal('escalate'), escalated_to: z.uuid(), reason: note }),
  z.object({
    action: z.literal('resolve'),
    resolution_type: z.enum(resolutions),
    resolution_notes: note,
  }),
])
export type Command = z.infer<typeof commandSchema>
export const disputeEvent = z.object({
  id: z.uuid(),
  disputeId: z.uuid(),
  revision: z.uuid().nullable(),
  at: z.iso.datetime(),
  command: commandSchema,
})
export const disputeLog = z.array(disputeEvent)
export type DisputeEvent = z.infer<typeof disputeEvent>
type Operator = (typeof operators)[number]
export type Dispute = {
  id: string
  recon_item_id: string
  recon_batch_id: string
  dispute_type: (typeof disputeTypes)[keyof typeof disputeTypes]
  status: (typeof disputeStatuses)[number]
  priority: (typeof priorities)[number]
  amount_at_stake: string
  assigned_to?: Operator
  assigned_at?: string
  escalated_to?: Operator
  escalated_at?: string
  resolution_type?: (typeof resolutions)[number]
  resolution_notes?: string
  resolved_by?: Operator
  resolved_at?: string
  created_at: string
  updated_at: string
  history: DisputeEvent[]
  revision: string | null
}

export function availableActions(status: Dispute['status']): readonly Command['action'][] {
  if (status === 'OPEN') return ['investigate', 'assign', 'notes', 'resolve']
  if (status === 'INVESTIGATING') return ['resolve', 'escalate', 'assign', 'notes']
  if (status === 'ESCALATED') return ['resolve', 'assign', 'notes']
  return []
}

export function canAdjustInternal(item: Item) {
  return !!(
    item.transaction_id &&
    item.recon_provider_data_id &&
    item.internal_amount &&
    item.provider_amount &&
    compareDecimals(item.internal_amount, item.provider_amount) === 0 &&
    ['PAID', 'SUCCESS', 'SETTLED'].includes(item.provider_status ?? '')
  )
}

export function validateCommand(
  dispute: Dispute,
  item: Item,
  command: Command,
  revision: string | null,
) {
  if (dispute.revision !== revision) return 'stale' as const
  if (!availableActions(dispute.status).includes(command.action)) return 'unavailable' as const
  if (
    command.action === 'assign' &&
    (!operators.some(({ id }) => id === command.assigned_to) ||
      dispute.assigned_to?.id === command.assigned_to)
  )
    return 'target' as const
  if (
    command.action === 'escalate' &&
    (!operators.some(({ id }) => id === command.escalated_to) ||
      dispute.assigned_to?.id === command.escalated_to)
  )
    return 'target' as const
  if (
    command.action === 'resolve' &&
    command.resolution_type === 'ADJUSTED_INTERNAL' &&
    !canAdjustInternal(item)
  )
    return 'evidence' as const
  if (
    command.action === 'resolve' &&
    command.resolution_type === 'WRITE_OFF' &&
    compareDecimals(dispute.amount_at_stake, '0') <= 0
  )
    return 'evidence' as const
  return null
}

function apply(dispute: Dispute, event: DisputeEvent) {
  const { at, command } = event
  const next = {
    ...dispute,
    updated_at: at,
    revision: event.id,
    history: [...dispute.history, event],
  }
  switch (command.action) {
    case 'assign':
      return {
        ...next,
        assigned_to: operators.find(({ id }) => id === command.assigned_to),
        assigned_at: at,
      }
    case 'investigate':
      return { ...next, status: 'INVESTIGATING' } as const
    case 'escalate':
      return {
        ...next,
        status: 'ESCALATED',
        escalated_to: operators.find(({ id }) => id === command.escalated_to),
        escalated_at: at,
      } as const
    case 'resolve':
      return {
        ...next,
        status: 'RESOLVED',
        resolution_type: command.resolution_type,
        resolution_notes: command.resolution_notes,
        resolved_at: at,
        resolved_by: operators[0],
      } as const
    case 'notes':
      return next
  }
}

export function projectDisputes(
  batches: Iterable<BatchRecord>,
  events: DisputeEvent[],
  canResolve: boolean,
) {
  const records = new Map<string, { dispute: Dispute; batch: BatchRecord['batch']; item: Item }>()
  for (const { batch, items } of batches) {
    if (batch.status !== 'COMPLETED') continue
    for (const item of items) {
      if (!Object.hasOwn(disputeTypes, item.match_status)) continue
      const dispute_type = disputeTypes[item.match_status as keyof typeof disputeTypes]
      const id = `${item.id.slice(0, -4)}${(Number.parseInt(item.id.slice(-4), 16) + 3).toString(16).padStart(4, '0')}`
      const value = item.amount_difference ?? item.internal_amount ?? item.provider_amount ?? '0'
      const priority =
        compareDecimals(value, '1000000') > 0
          ? 'CRITICAL'
          : compareDecimals(value, '100000') > 0
            ? 'HIGH'
            : compareDecimals(value, '10000') > 0
              ? 'MEDIUM'
              : 'LOW'
      records.set(id, {
        batch,
        item,
        dispute: {
          id,
          recon_item_id: item.id,
          recon_batch_id: batch.id,
          dispute_type,
          amount_at_stake: value,
          priority,
          status: 'OPEN',
          created_at: item.created_at,
          updated_at: item.updated_at,
          history: [],
          revision: null,
        },
      })
    }
  }
  if (canResolve)
    for (const event of events) {
      const record = records.get(event.disputeId)
      if (
        record &&
        !record.dispute.history.some(({ id }) => id === event.id) &&
        !validateCommand(record.dispute, record.item, event.command, event.revision)
      ) {
        records.set(event.disputeId, { ...record, dispute: apply(record.dispute, event) })
      }
    }
  return records
}

export const itemResolution = (status?: Dispute['status']) =>
  status === 'RESOLVED' || status === 'CLOSED'
    ? 'MANUALLY_RESOLVED'
    : status === 'ESCALATED'
      ? 'ESCALATED'
      : undefined
