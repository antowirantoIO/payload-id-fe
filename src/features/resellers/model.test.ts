import { expect, it } from 'vitest'
import type { Reseller } from './contracts'
import { resellerCsv, resellerTab } from './model'

it('resolves supported detail tabs and never selects a restricted tab', () => {
  expect(resellerTab('merchants', true)).toBe('merchants')
  expect(resellerTab('merchants', false)).toBe('overview')
  expect(resellerTab('channels', false)).toBe('channels')
  expect(resellerTab('missing', true)).toBe('overview')
})

it('escapes CSV formula cells and excludes contact and legal data', () => {
  const csv = resellerCsv([
    {
      code: ' =1+1',
      name: 'Acme "One"',
      status: 'PENDING',
      tier: 'BRONZE',
      created_at: '2026-01-01T00:00:00Z',
      contact_email: 'fixture@example.test',
      npwp: 'private-tax-id',
    } as Reseller,
  ])
  expect(csv).toContain('"\' =1+1","Acme ""One"""')
  expect(csv).not.toContain('fixture@example.test')
  expect(csv).not.toContain('private-tax-id')
})
