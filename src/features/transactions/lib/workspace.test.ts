import { expect, it } from 'vitest'
import { serializeTransactionsCSV } from './csv'
import { mockTransactions } from './mock'
import { transactionQueryOptions } from './query-options'
import { transactionSorting, transactionSortLabel } from './sorting'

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

it('keeps reload revision in the query key and disables mock retries and staleness', () => {
  expect(transactionQueryOptions(0).queryKey).toEqual(['mock-payment-transactions', 0])
  expect(transactionQueryOptions(1).queryKey).toEqual(['mock-payment-transactions', 1])
  expect(transactionQueryOptions(0).retry).toBe(false)
  expect(transactionQueryOptions(0).staleTime).toBe(Infinity)
})
