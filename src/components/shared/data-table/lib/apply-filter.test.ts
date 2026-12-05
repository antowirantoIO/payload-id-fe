import { expect, it } from 'vitest'
import { applyTableFilter } from './apply-filter'

it('includes both UTC day boundaries and excludes records without a paid timestamp', () => {
  const rows = [
    { paid_at: '2026-11-13T23:59:59.999Z' },
    { paid_at: '2026-11-14T00:00:00Z' },
    { paid_at: '2026-11-15T06:59:59.999+07:00' },
    { paid_at: '2026-11-15T00:00:00Z' },
    {},
  ]
  expect(
    applyTableFilter(rows, {
      combinator: 'and',
      conditions: [
        {
          id: 'quick-period-paid_at',
          field: 'paid_at',
          operator: 'between',
          value: ['2026-11-14', '2026-11-14'],
        },
      ],
    }),
  ).toEqual(rows.slice(1, 3))
})

it('retains zero as a valid numeric range boundary', () => {
  expect(
    applyTableFilter([{ amount: 0 }, { amount: 1 }], {
      combinator: 'and',
      conditions: [{ id: 'amount', field: 'amount', operator: 'between', value: [0, 0] }],
    }),
  ).toEqual([{ amount: 0 }])
})
