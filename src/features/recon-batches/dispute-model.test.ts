import { expect, it, vi } from 'vitest'
import {
  availableActions,
  type Command,
  commandSchema,
  disputeEvent,
  itemResolution,
  operators,
  projectDisputes,
  validateCommand,
} from './dispute-model'
import { makeBatch, sampleRows } from './model'
import { reconWorkspace } from './server'

vi.mock('server-only', () => ({}))

const date = '2026-12-07'
const at = `${date}T04:00:00Z`
const id = '00000000-0000-4000-8000-000000000100'
const workspace = reconWorkspace({
  id,
  tenant_id: id,
  tenant_type: 'PLATFORM',
  merchant_id: undefined,
  email: 'demo@example.test',
  name: 'Demo',
  roles: [],
  permissions: ['recon.read'],
})
const provider = workspace.providers[0]
const baseline = makeBatch(
  id,
  workspace.tenant,
  provider,
  date,
  at,
  'MANUAL',
  'COMPLETED',
  sampleRows(date),
)
const load = (rows = [baseline]) => Array.from(projectDisputes(rows, [], true).values())

it('opens one dispute per actionable mismatch, without creating cases for matched items or unfinished batches', () => {
  const records = load()
  expect(records).toHaveLength(baseline.batch.total_disputed)
  expect(new Set(records.map(({ dispute }) => dispute.id)).size).toBe(records.length)
  expect(records.find(({ item }) => item.match_status === 'PROVIDER_ONLY')?.dispute).toMatchObject({
    dispute_type: 'MISSING_INTERNAL',
    status: 'OPEN',
  })
  expect(records.find(({ item }) => item.match_status === 'INTERNAL_ONLY')?.dispute).toMatchObject({
    dispute_type: 'MISSING_PROVIDER',
    amount_at_stake: '110000',
    priority: 'HIGH',
  })
  expect(load([{ ...baseline, batch: { ...baseline.batch, status: 'FAILED' } }])).toEqual([])
})

it('replays permitted transitions and rejects stale, duplicate, and foreign events without altering matching evidence', () => {
  const [{ dispute, item }] = load()
  const event = (i: number, command: Command, revision: string | null, disputeId = dispute.id) =>
    disputeEvent.parse({
      id: `00000000-0000-4000-8000-00000000020${i}`,
      at,
      revision,
      disputeId,
      command,
    })
  const assign = event(1, { action: 'assign', assigned_to: operators[0].id }, null)
  const investigate = event(2, { action: 'investigate' }, assign.id)
  const badTarget = event(
    3,
    { action: 'escalate', escalated_to: operators[0].id, reason: 'Demo escalation' },
    investigate.id,
  )
  const escalate = event(
    4,
    { action: 'escalate', escalated_to: operators[1].id, reason: 'Demo escalation' },
    investigate.id,
  )
  const resolve = event(
    5,
    {
      action: 'resolve',
      resolution_type: 'NO_ACTION',
      resolution_notes: 'No adjustment necessary',
    },
    escalate.id,
  )
  const stale = event(6, { action: 'notes', notes: 'Stale' }, assign.id)
  const foreign = event(7, { action: 'investigate' }, null, id)
  const events = [assign, investigate, stale, badTarget, escalate, resolve, investigate, foreign]
  const record = projectDisputes([baseline], events, true).get(dispute.id)
  expect(record?.dispute).toMatchObject({
    status: 'RESOLVED',
    assigned_to: operators[0],
    escalated_to: operators[1],
    history: [assign, investigate, escalate, resolve],
  })
  expect(record?.item).toEqual(item)
  expect(itemResolution(record?.dispute.status)).toBe('MANUALLY_RESOLVED')
  expect(availableActions('RESOLVED')).toEqual([])
  expect(projectDisputes([baseline], events, false).get(dispute.id)?.dispute).toEqual(dispute)
})

it('blocks invalid notes, ineligible corrections and zero-value write-offs', () => {
  const { dispute, item } = load().find(({ item }) => item.match_status === 'STATUS_MISMATCH')!
  const command = {
    action: 'resolve',
    resolution_type: 'ADJUSTED_INTERNAL',
    resolution_notes: 'Checked',
  } as const
  expect(validateCommand(dispute, item, command, null)).toBe('evidence')
  expect(validateCommand(dispute, { ...item, provider_status: 'PAID' }, command, null)).toBeNull()
  expect(
    validateCommand(
      dispute,
      { ...item, provider_status: 'PAID', transaction_id: undefined },
      command,
      null,
    ),
  ).toBe('evidence')
  expect(validateCommand(dispute, item, { ...command, resolution_type: 'WRITE_OFF' }, null)).toBe(
    'evidence',
  )
  expect(
    validateCommand(
      dispute,
      item,
      { action: 'escalate', escalated_to: operators[1].id, reason: 'Too soon' },
      null,
    ),
  ).toBe('unavailable')
  expect(commandSchema.safeParse({ action: 'notes', notes: '   ' }).success).toBe(false)
  expect(commandSchema.safeParse({ ...command, resolution_notes: 'x'.repeat(1001) }).success).toBe(
    false,
  )
})
