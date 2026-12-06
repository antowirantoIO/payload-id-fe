import { expect, it, vi } from 'vitest'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { sumDecimals } from '@/lib/decimal-money'
import {
  availableActions,
  eventsSchema,
  projectSettlements,
  searchSettlements,
  toSettlementCsv,
} from './model'
import { settlementWorkspace } from './server'

vi.mock('server-only', () => ({}))

const profile: WorkspaceProfile = {
  id: 'demo-user',
  email: 'operator@example.test',
  name: 'Demo user',
  tenant_id: '00000000-0000-4000-8000-000000000101',
  tenant_type: 'PLATFORM',
  merchant_id: undefined,
  roles: [],
  permissions: ['settlement.read', 'settlement.approve', 'settlement.trigger'],
}
const at = '2026-12-10T12:00:00.000Z'
const eventId = '00000000-0000-4000-8000-000000000200'

it('isolates tenant and merchant fixtures and limits demo actions to authorized platform users', () => {
  const platform = settlementWorkspace(profile)
  expect(new Set(platform.base.map(({ settlement }) => settlement.tenant?.id)).size).toBe(2)
  expect(platform.permissions).toEqual({ approve: true, trigger: true })
  const reseller = { ...profile, tenant_type: 'RESELLER' }
  const scoped = settlementWorkspace(reseller)
  expect(scoped.base.every(({ settlement }) => settlement.tenant?.id === reseller.tenant_id)).toBe(
    true,
  )
  expect(scoped.permissions).toEqual({ approve: false, trigger: false })
  const merchantId = scoped.base[0].settlement.merchant?.id
  const merchant = settlementWorkspace({ ...reseller, merchant_id: merchantId })
  expect(merchant.base.every(({ settlement }) => settlement.merchant?.id === merchantId)).toBe(true)
  expect(
    merchant.base.some(({ settlement }) => settlement.id === platform.base[0].settlement.id),
  ).toBe(false)
  expect(settlementWorkspace({ ...profile, id: 'another-user' }).scope).not.toBe(platform.scope)
  const readOnly = settlementWorkspace({ ...profile, permissions: ['settlement.read'] })
  expect(
    readOnly.base.flatMap(({ settlement }) => availableActions(settlement, readOnly.permissions)),
  ).toEqual([])
})

it('projects valid transitions, preserves batch amounts and ignores stale or unauthorized actions', () => {
  const { base, permissions, actor } = settlementWorkspace(profile)
  const [approval, pending, approved, , , failed] = base.map(({ settlement }) => settlement.id)
  const events = eventsSchema.parse([
    { id: eventId, at, kind: 'action', settlementId: approval, action: 'reject', reason: '  ' },
    { id: eventId, at, kind: 'action', settlementId: approval, action: 'approve', reason: '' },
    { id: eventId, at, kind: 'action', settlementId: approval, action: 'cancel', reason: 'Stale' },
    {
      id: eventId.replace(/.$/, '1'),
      at,
      kind: 'action',
      settlementId: pending,
      action: 'cancel',
      reason: 'Demo',
    },
    {
      id: eventId.replace(/.$/, '2'),
      at,
      kind: 'action',
      settlementId: approved,
      action: 'approve',
      reason: '',
    },
    {
      id: eventId.replace(/.$/, '3'),
      at,
      kind: 'action',
      settlementId: failed,
      action: 'retry',
      reason: '',
    },
    {
      id: eventId.replace(/.$/, '4'),
      at,
      kind: 'action',
      settlementId: base[7].settlement.id,
      action: 'reject',
      reason: 'Demo',
    },
  ])
  const { records, history } = projectSettlements(base, events, permissions, actor)
  expect(records.get(approval)?.settlement).toMatchObject({
    status: 'PROCESSING',
    approved_at: at,
    approved_by: actor,
    final_amount: base[0].settlement.final_amount,
  })
  expect(history.get(approval)?.[0]).toMatchObject({
    event: { action: 'approve' },
    from: 'PENDING_APPROVAL',
    to: 'PROCESSING',
  })
  expect(records.get(pending)?.settlement.status).toBe('CANCELLED')
  expect(records.get(approved)?.settlement.status).toBe('APPROVED')
  expect(records.get(failed)?.settlement.status).toBe('PROCESSING')
  expect(records.get(base[7].settlement.id)?.settlement.status).toBe('CANCELLED')
  expect(
    projectSettlements(base, events, { approve: false, trigger: false }, actor).history.size,
  ).toBe(0)
})

it('simulates a bank payout, retries without changing items, and rejects stale or duplicate outcomes', () => {
  const { base, permissions, actor } = settlementWorkspace(profile)
  const original = base[0]
  const settlementId = original.settlement.id
  const id = (n: number) => eventId.replace(/.$/, String(n))
  const events = eventsSchema.parse([
    { id: id(1), at, kind: 'action', settlementId, revision: null, action: 'approve', reason: '' },
    {
      id: id(2),
      at,
      kind: 'action',
      settlementId,
      revision: id(1),
      action: 'failDemo',
      reason: ' ',
    },
    {
      id: id(2),
      at,
      kind: 'action',
      settlementId,
      revision: id(1),
      action: 'failDemo',
      reason: 'Demo timeout',
    },
    { id: id(3), at, kind: 'action', settlementId, revision: id(2), action: 'retry', reason: '' },
    {
      id: id(4),
      at,
      kind: 'action',
      settlementId,
      revision: id(1),
      action: 'completeDemo',
      reason: '',
    },
    {
      id: id(2),
      at,
      kind: 'action',
      settlementId,
      revision: id(3),
      action: 'failDemo',
      reason: 'Duplicate',
    },
    {
      id: id(5),
      at,
      kind: 'action',
      settlementId,
      revision: id(3),
      action: 'completeDemo',
      reason: '',
    },
  ])
  const failed = projectSettlements(base, events.slice(0, 3), permissions, actor).records.get(
    settlementId,
  )?.settlement
  expect(failed).toMatchObject({ status: 'FAILED', failed_at: at, failure_reason: 'Demo timeout' })
  const result = projectSettlements(base, events, permissions, actor)
  expect(result.history.get(settlementId)?.map(({ to }) => to)).toEqual([
    'PROCESSING',
    'FAILED',
    'PROCESSING',
    'COMPLETED',
  ])
  const completed = result.records.get(settlementId)
  expect(completed?.settlement).toMatchObject({
    status: 'COMPLETED',
    completed_at: at,
    final_amount: original.settlement.final_amount,
    approved_by: actor,
  })
  expect(completed?.settlement.failure_reason).toBeUndefined()
  expect(completed?.items).toBe(original.items)
  expect(availableActions({ status: 'COMPLETED', settlement_mode: 'BANK' }, permissions)).toEqual(
    [],
  )
  expect(
    availableActions({ status: 'PROCESSING', settlement_mode: 'WALLET' }, permissions),
  ).toEqual([])
  expect(
    availableActions(
      { status: 'PROCESSING', settlement_mode: 'BANK' },
      { approve: true, trigger: false },
    ),
  ).toEqual([])
})

it('replays only known merchant triggers and reconciles settlement and item amounts', () => {
  const { base, permissions, actor } = settlementWorkspace(profile)
  const walletId = '00000000-0000-4000-8000-000000000300'
  const unknownId = '00000000-0000-4000-8000-000000000400'
  const merchant = base[0].settlement.merchant
  const events = eventsSchema.parse([
    { id: eventId, at, kind: 'trigger', merchantId: merchant?.id, mode: 'BANK' },
    { id: walletId, at, kind: 'trigger', merchantId: merchant?.id, mode: 'WALLET' },
    { id: unknownId, at, kind: 'trigger', merchantId: unknownId, mode: 'BANK' },
  ])
  const { records } = projectSettlements(base, events, permissions, actor)
  expect(records.get(eventId)?.settlement).toMatchObject({ status: 'PENDING_APPROVAL', merchant })
  expect(records.get(walletId)?.settlement).toMatchObject({
    status: 'COMPLETED',
    settlement_fee: '0.00',
  })
  expect(records.has(unknownId)).toBe(false)
  expect(
    projectSettlements(base, events, { ...permissions, trigger: false }, actor).records.size,
  ).toBe(base.length)
  for (const { settlement, items } of records.values()) {
    expect(items).toHaveLength(settlement.total_transactions)
    expect(items.every((item) => item.settlement_id === settlement.id)).toBe(true)
    expect(sumDecimals(items.map((item) => item.transaction_amount))).toBe(settlement.gross_amount)
    expect(sumDecimals(items.map((item) => item.fee_amount))).toBe(settlement.total_fee)
    expect(sumDecimals(items.map((item) => item.net_amount))).toBe(settlement.net_amount)
    expect(sumDecimals([settlement.final_amount, settlement.settlement_fee])).toBe(
      settlement.net_amount,
    )
  }
})

it('searches reference and merchant values and escapes CSV formulas and quotes', () => {
  const rows = settlementWorkspace(profile)
    .base.slice(0, 3)
    .map(({ settlement }) => settlement)
  expect(searchSettlements(rows, 'demo-0001, KOPI KOTA')).toEqual(rows.slice(0, 2))
  expect(
    toSettlementCsv(
      ['merchant', 'data_source'],
      [
        [' =1+1', 'DEMO'],
        ['A, "B"', 'DEMO'],
      ],
    ),
  ).toBe('"merchant","data_source"\r\n"\' =1+1","DEMO"\r\n"A, ""B""","DEMO"')
})
