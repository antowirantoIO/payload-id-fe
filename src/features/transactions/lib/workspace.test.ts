import { expect, it } from 'vitest'
import { structuredTransactionListInput, transactionListInput, transactionSchema } from '../contracts'
import { serializeTransactionsCSV } from './csv'
import { transactionListParams } from './list-params'
import { mockTransactions } from './mock'
import { transactionQueryOptions } from './query-options'
import { transactionSorting, transactionSortLabel } from './sorting'

it('accepts the Payment production environment for records and filters', () => {
  expect(
    transactionSchema.parse({ ...mockTransactions[0], environment: 'PRODUCTION' }).environment,
  ).toBe('PRODUCTION')
  expect(transactionListInput.parse({ environment: 'PRODUCTION' }).environment).toBe('PRODUCTION')
  expect(transactionListInput.safeParse({ environment: 'LIVE' }).success).toBe(false)
})

it('exports BOM, fixed field order, CRLF, quoted values and unchanged decimal strings', () => {
  const row = {
    ...mockTransactions[0],
    external_id: 'comma,"quote"\nnewline',
    amount: '000123.4500',
    net_amount: null,
  }
  const csv = serializeTransactionsCSV([row])
  expect(
    csv.startsWith(
      '﻿id,external_id,platform_reference_id,transaction_type,status,amount,currency,fee_amount,net_amount,channel_code,settlement_status,environment,created_at\r\n',
    ),
  ).toBe(true)
  expect(csv).toContain('"comma,""quote""\nnewline"')
  expect(csv).toContain('"000123.4500"')
  expect(csv).toContain(`"${row.fee_amount}","",`)
  expect(row.amount).toBe('000123.4500')
})

it('maps preset sorting and retains custom multi-sort labels', () => {
  for (const value of ['newest', 'oldest', 'amount_desc', 'amount_asc']) {
    expect(transactionSortLabel(transactionSorting(value))).toBe(value)
  }
  expect(transactionSortLabel([])).toBe('custom')
  expect(
    transactionSortLabel([
      { id: 'amount', desc: true },
      { id: 'created_at', desc: false },
    ]),
  ).toBe('custom')
})

it('partitions cached pages by account and server query', () => {
  const query = transactionQueryOptions('workspace:user', 'page=2&per_page=10')
  expect(query.queryKey).toEqual(['payment-transactions', 'workspace:user', 'page=2&per_page=10'])
  expect(query.retry).toBe(false)
})

it('sends separate quick and advanced groups with exact decimals and multi-search', () => {
  const input = JSON.parse(
    transactionListParams(
      2,
      10,
      ' ref ; Customer Name\nref',
      {
        combinator: 'or',
        conditions: [
          {
            id: 'quick-date',
            field: 'paid_at',
            operator: 'between',
            value: ['2026-11-14T10:44', '2026-11-14T10:45:59.999'],
          },
          { id: 'rule', field: 'amount', operator: 'gte', value: '9007199254740993.0001' },
          { id: 'new-rule', field: 'external_id', operator: 'contains', value: null },
        ],
      },
      { channel_code: '', amount_min: '', amount_max: '' },
      [{ id: 'amount', desc: true }],
    ),
  )
  expect(structuredTransactionListInput.parse(input)).toEqual({
    page: 2,
    per_page: 10,
    query: {
      quick: [
        {
          field: 'paid_at',
          operator: 'between',
          values: ['2026-11-14T10:44', '2026-11-14T10:45:59.999Z'],
        },
      ],
      filter: {
        combinator: 'or',
        conditions: [{ field: 'amount', operator: 'gte', values: ['9007199254740993.0001'] }],
      },
      search_terms: ['ref', 'Customer Name'],
      sort: [{ field: 'amount', desc: true }],
    },
  })
})

it('neutralizes spreadsheet formulas in live references but preserves negative decimals', () => {
  const csv = serializeTransactionsCSV([
    { ...mockTransactions[0], external_id: ' =1+1', net_amount: '-25.0001' },
  ])
  expect(csv).toContain('"\' =1+1"')
  expect(csv).toContain('"-25.0001"')
})
