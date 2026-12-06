import { expect, it, vi } from 'vitest'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { featureNavigation } from '@/lib/workspace/features'
import {
  buildReport,
  financialReport,
  fixture,
  jobStatus,
  jobTiming,
  rangeSchema,
  reportSchema,
  scheduleSchema,
  serialize,
} from './model'
import { reportsWorkspace } from './server'

vi.mock('server-only', () => ({}))
const profile: WorkspaceProfile = {
  id: 'u',
  tenant_id: 't',
  tenant_type: 'PLATFORM',
  merchant_id: undefined,
  email: 'test@example.test',
  name: 'Test',
  roles: [],
  permissions: ['report.read', 'report.create', 'report.export'],
}
const workspace = { ...reportsWorkspace(profile), today: '2026-01-03' }
const data = fixture(workspace)
const range = { start_date: '2025-12-29', end_date: '2026-01-03' }
const custom = reportSchema.parse({
  ...range,
  type: 'custom',
  group_by: 'channel',
  interval: 'weekly',
  dimensions: ['merchant_id'],
  metrics: ['count', 'volume'],
})

it('keeps capability-specific sidebar and schedule permissions', () => {
  const sections = (permissions: string[]) =>
    featureNavigation({ ...profile, permissions })
      .flatMap(({ items }) => items)
      .find((item) => item.key === 'reports')
      ?.children.map((child) => child.href)
  expect(sections([])).toBeUndefined()
  expect(sections(['report.export'])).toEqual(['/reports/exports'])
  expect(sections(['report.read'])).toEqual([
    '/reports/custom',
    '/reports/schedules',
    '/reports/financial',
  ])
  expect(reportsWorkspace({ ...profile, permissions: ['report.read'] }).schedule).toBe(false)
  const merchant = reportsWorkspace({ ...profile, merchant_id: 'merchant-scope' })
  expect(merchant.scope).not.toBe(workspace.scope)
  expect(fixture(merchant).every((item) => item.merchant_id === 'merchant-scope')).toBe(true)
})

it('validates dates and custom selections, includes both date boundaries and groups by ISO week', () => {
  expect(rangeSchema.safeParse({ start_date: '2026-02-30', end_date: '2026-03-01' }).success).toBe(
    false,
  )
  expect(
    rangeSchema.safeParse({ start_date: range.end_date, end_date: range.start_date }).success,
  ).toBe(false)
  expect(reportSchema.safeParse({ ...custom, dimensions: [], metrics: [] }).success).toBe(false)
  const result = buildReport(data, custom)
  expect(result.columns).toEqual(['period', 'merchant_id', 'count', 'volume'])
  expect(result.rows).toHaveLength(3)
  expect(result.rows.every(([week, , count]) => week === '2026-01' && count === 6)).toBe(true)
  expect(
    buildReport(data, { ...custom, start_date: '2040-01-01', end_date: '2040-01-01' }).rows,
  ).toEqual([])
  const fee = { ...custom, type: 'fee' } as const
  expect(buildReport(data, { ...fee, type: 'refund' })).toEqual(buildReport(data, fee))
})

it('reconciles financial channel totals and keeps current coverage independent of the selected range', () => {
  const values = financialReport(data, range)
  expect(values.net_revenue).toBe(values.gross_revenue - values.cost_of_revenue)
  expect(values.byChannel.reduce((sum, row) => sum + row.profit, 0)).toBe(values.net_revenue)
  const empty = financialReport(data, { start_date: '2040-01-01', end_date: '2040-01-01' })
  expect(empty.tpv).toBe(0)
  expect(empty.coverage).toEqual(values.coverage)
})

it('validates recipients, tracks async transitions and serializes real CSV/JSON files', () => {
  const schedule = {
    report_type: 'revenue',
    schedule: 'weekly',
    recipients: ['ops@example.test'],
    filters: range,
  }
  expect(scheduleSchema.safeParse(schedule).success).toBe(true)
  expect(scheduleSchema.safeParse({ ...schedule, recipients: ['bad'] }).success).toBe(false)
  const job = {
    ...range,
    id: 'test',
    type: 'revenue',
    format: 'csv',
    group_by: 'merchant',
    interval: 'daily',
    created_at: 10_000,
  } as const
  expect(jobStatus(job, 10_000, true)).toBe('PENDING')
  expect(jobStatus(job, 10_000 + jobTiming.processing, true)).toBe('PROCESSING')
  expect(jobStatus(job, 10_000 + jobTiming.completed, false)).toBe('FAILED')
  expect(jobStatus(job, 10_000 + jobTiming.completed, true)).toBe('COMPLETED')
  expect(jobStatus(job, 10_000 + jobTiming.completed + jobTiming.lifetime, true)).toBe('EXPIRED')
  const table = { columns: ['name', 'amount'], rows: [['=2+2', -42]] }
  expect(serialize(table, 'csv')).toBe(`"name","amount"\r\n"'=2+2",-42`)
  expect(JSON.parse(serialize(table, 'json'))).toEqual([{ name: '=2+2', amount: -42 }])
})
