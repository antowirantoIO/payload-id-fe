import { expect, it, vi } from 'vitest'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { importCsv } from './csv'
import {
  calculate,
  defaultMerchant,
  type Event,
  eventSchema,
  project,
  simulate,
  simulationSchema,
} from './model'
import { pricingWorkspace } from './server'

vi.mock('server-only', () => ({}))
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const at = '2026-12-06T12:00:00.000Z'
const day = at.slice(0, 10)
const profile: WorkspaceProfile = {
  id: uuid(1),
  tenant_id: uuid(2),
  tenant_type: 'PLATFORM',
  merchant_id: undefined,
  name: 'Operator',
  email: 'operator@example.test',
  roles: [],
  permissions: ['fee.read', 'fee.view', 'fee.create', 'fee.update', 'fee.delete'],
}
const w = pricingWorkspace(profile)
const rule = w.base.find((v) => v.kind === 'rule' && v.merchant_id !== defaultMerchant)!
const input = simulationSchema.parse({ ...rule, amount: '100000.25', provider_fee: '750.50' })
const make = (id: number, body: Record<string, unknown>): Event =>
  eventSchema.parse({ id: uuid(id), at, ...body })

it('uses exact decimals, fee caps, tenant markup, merchant rules, fallback and no-match', () => {
  expect(
    calculate({ fee_type: 'PERCENTAGE', percentage_amount: '0.01', min_fee: '15' }, '100'),
  ).toBe('15')
  expect(
    calculate(
      { fee_type: 'COMBINATION', percentage_amount: '0.20', flat_amount: '1', max_fee: '9' },
      '500',
    ),
  ).toBe('9')
  expect(simulate(w.base, input, day)).toMatchObject({
    platform_fee: '1500.0025',
    total_fee: '2450.5025',
    net_amount: '97549.7475',
    fee_rule_id: rule.id,
    is_default: false,
  })
  expect(simulate(w.base, { ...input, merchant_id: w.merchants[1].id }, day)?.is_default).toBe(true)
  expect(simulate(w.base, { ...input, channel_id: w.channels[1].id }, day)).toBeNull()
  expect(simulate(w.base, input, '2025-12-31')).toBeNull()
  expect(simulationSchema.safeParse({ ...input, amount: '-1' }).success).toBe(false)
  expect(simulationSchema.safeParse({ ...input, amount: '0' }).success).toBe(false)
  expect(simulationSchema.safeParse({ ...input, amount: 'not money' }).success).toBe(false)
})

it('enforces write permissions, scope, revision and periods; preserves deactivated rules for history', () => {
  const draft = { ...rule, effective_from: day }
  const duplicate = make(10, { action: 'create', draft })
  const update = make(11, {
    action: 'update',
    target: rule.id,
    revision: rule.revision,
    draft: { ...rule, flat_amount: '600' },
  })
  const state = project(w, [])
  expect(state.apply(duplicate)).toBe('conflict')
  expect(
    state.apply(make(12, { action: 'create', draft: { ...draft, tenant_id: uuid(88) } })),
  ).toBe('invalid')
  expect(state.apply(update)).toBeNull()
  expect(state.apply(update)).toBe('stale')
  expect(
    state.apply(
      make(13, { action: 'remove', target: rule.id, revision: rule.revision, reason: 'Demo' }),
    ),
  ).toBe('stale')
  expect(
    state.apply(
      make(14, { action: 'remove', target: rule.id, revision: update.id, reason: 'Demo' }),
    ),
  ).toBeNull()
  expect(state.rows.get(rule.id)?.is_active).toBe(false)
  expect(simulate(state.rows.values(), input, day)?.is_default).toBe(true)
  const restricted = pricingWorkspace({ ...profile, permissions: ['fee.read'] })
  expect(project(restricted, []).apply(update)).toBe('forbidden')
  expect(restricted.base.some((row) => row.kind === 'provider')).toBe(false)
  expect(pricingWorkspace({ ...profile, tenant_id: uuid(99) }).scope).not.toBe(w.scope)
})

it('uses the volume-0 tier, rejects overlaps, clones base rates only, and deletes provider fees', () => {
  const state = project(w, [])
  const tier = {
    tier_name: 'Demo tier',
    min_volume: '0',
    max_volume: '100',
    fee_type: 'FLAT',
    flat_amount: '125',
  }
  const add = make(11, { action: 'tier', target: rule.id, revision: rule.revision, tier })
  expect(state.apply(add)).toBeNull()
  expect(
    state.apply(
      make(12, {
        action: 'tier',
        target: rule.id,
        revision: add.id,
        tier: { ...tier, min_volume: '100' },
      }),
    ),
  ).toBe('conflict')
  expect(simulate(state.rows.values(), input, day)?.platform_fee).toBe('125')
  const clone = make(13, {
    action: 'clone',
    target: rule.id,
    revision: add.id,
    merchant_id: w.merchants[1].id,
  })
  expect(state.apply(clone)).toBeNull()
  expect(state.rows.get(clone.id)).toMatchObject({
    merchant_id: w.merchants[1].id,
    effective_from: rule.effective_from,
    tiers: [],
  })
  const provider = w.base.find((r) => r.kind === 'provider')!
  expect(
    state.apply(
      make(14, {
        action: 'remove',
        target: provider.id,
        revision: provider.revision,
        reason: 'Demo',
      }),
    ),
  ).toBeNull()
  expect(state.rows.has(provider.id)).toBe(false)
})

it('rejects malformed CSV and distinguishes valid and malformed rows', () => {
  const header =
    'tenant_id,merchant_id,provider_id,channel_id,direction,fee_type,effective_from,flat_amount'
  const row = `${w.tenant.id},${w.merchants[0].id},${w.providers[0].id},${w.channels[1].id},PAYIN,FLAT,${day},"123.25"`
  expect(importCsv(`${header}\r\n${row}\r\nshort,row`)).toMatchObject([
    { kind: 'rule', flat_amount: '123.25', currency: 'IDR' },
    null,
  ])
  expect(importCsv(`${header}\n"abc`)).toBeNull()
  expect(importCsv('x,y\n1,2')).toBeNull()
})
