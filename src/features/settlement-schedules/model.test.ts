import { describe, expect, it } from 'vitest'
import {
  projectSchedules,
  type ScheduleInput,
  scheduleCsv,
  scheduleEvents,
  scheduleHref,
  schedulesHref,
  validateSchedule,
} from './model'
import { scheduleWorkspace } from './workspace'

const merchant = {
  id: '00000000-0000-4000-8000-000000000100',
  tenantId: '00000000-0000-4000-8000-000000000101',
  label: 'Merchant',
}
const id = '00000000-0000-4000-8000-000000000102'
const at = '2026-12-07T00:00:00.000Z'
const workspace = scheduleWorkspace(merchant, 'test-user', false)
const window = { cutoff_time_start: '22:00', cutoff_time_end: '02:00', settle_at_time: '03:00' }
const input: ScheduleInput = {
  merchant_id: merchant.id,
  tenant_id: merchant.tenantId,
  channel_code: 'DANA',
  settlement_type: 'T+0_BATCHING',
  settlement_mode: 'BANK',
  windows: [window],
}
const validate = (patch: Partial<ScheduleInput>) =>
  validateSchedule({ ...input, ...patch }, [merchant], workspace.base)

describe('settlement schedule demo', () => {
  it('validates overnight windows, inclusive end minutes, and strict HH:MM', () => {
    expect(validate({})).toBeNull()
    expect(
      validate({
        windows: [window, { ...window, cutoff_time_start: '02:00', cutoff_time_end: '08:00' }],
      }),
    ).toBe('overlap')
    expect(
      validate({
        windows: [window, { ...window, cutoff_time_start: '02:01', cutoff_time_end: '08:00' }],
      }),
    ).toBeNull()
    expect(validate({ windows: [{ ...window, settle_at_time: '3:00' }] })).toBe('invalid')
  })

  it('enforces realtime wallet-only, non-realtime windows, and unique merchant-channel pairs', () => {
    expect(validate({ settlement_type: 'T+0_REALTIME', windows: [] })).toBe('realtime')
    expect(validate({ settlement_type: 'T+0_REALTIME', settlement_mode: 'WALLET' })).toBe(
      'realtime',
    )
    expect(
      validate({ settlement_type: 'T+0_REALTIME', settlement_mode: 'WALLET', windows: [] }),
    ).toBeNull()
    expect(validate({ windows: [] })).toBe('windowRequired')
    expect(validate({ channel_code: 'BCA_VA' })).toBe('duplicate')
    expect(validate({ tenant_id: id })).toBe('missing')
  })

  it('isolates fixtures and storage by merchant, tenant and workspace', () => {
    const anotherTenant = scheduleWorkspace({ ...merchant, tenantId: id }, 'test-user', false)
    const anotherMerchant = scheduleWorkspace({ ...merchant, id }, 'test-user', false)
    expect(workspace.base.every(({ config }) => config.merchant_id === merchant.id)).toBe(true)
    expect(anotherTenant.base.some(({ config }) => config.id === workspace.base[0].config.id)).toBe(
      false,
    )
    expect(anotherMerchant.scope).not.toBe(workspace.scope)
    expect(anotherTenant.scope).not.toBe(workspace.scope)
    expect(scheduleWorkspace(merchant, 'other-user', false).scope).not.toBe(workspace.scope)
    expect(schedulesHref(merchant.id)).toBe(
      `/merchants/${merchant.id}?tab=settlement#settlement-schedules`,
    )
    expect(scheduleHref(merchant.id, id)).toBe(
      `/merchants/${merchant.id}/settlement-schedules/${id}`,
    )
  })

  it('replays validated creates and deletes and labels CSV as demo data', () => {
    const events = scheduleEvents.parse([
      { kind: 'create', id, at, input, windowIds: [merchant.id] },
      { kind: 'delete', id, at },
    ])
    const { base } = workspace
    const merchants = [merchant]
    const created = projectSchedules(base, events.slice(0, 1), merchants, true).get(id)
    expect(created).toMatchObject({
      config: { merchant_id: merchant.id, is_active: true },
      windows: [window],
    })
    expect(projectSchedules(base, events, merchants, true).has(id)).toBe(false)
    expect(projectSchedules(base, events.slice(0, 1), merchants, false).has(id)).toBe(false)
    expect(projectSchedules(base, events.slice(0, 1), merchants.slice(1), true).has(id)).toBe(false)
    const fixture = base[0].config.id
    const deleteFixture = scheduleEvents.parse([{ kind: 'delete', id: fixture, at }])
    expect(projectSchedules(base, deleteFixture, merchants, true).has(fixture)).toBe(false)
    expect(scheduleCsv(created ? [created.config] : [])).toContain('"DANA","T+0_BATCHING","BANK"')
    expect(scheduleCsv(created ? [created.config] : [])).toContain('"DEMO"')
  })
})
