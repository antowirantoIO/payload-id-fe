import type { Page } from '@playwright/test'
import type { FilterCondition } from '../../src/components/shared/data-table/filters/lib/types'
import { structuredTransactionListInput } from '../../src/features/transactions/contracts'
import { applyTransactionFilter } from '../../src/features/transactions/lib/filter'
import {
  emptyFilters,
  filterTransactions,
  mockTransactions,
} from '../../src/features/transactions/lib/mock'
import { compareDecimals } from '../../src/lib/decimal-money'

const path = '/api/payments/transactions'

export async function stubPaymentTransactions(page: Page) {
  let unavailable = false
  await page.route(`**${path}**`, async (route) => {
    const { pathname } = new URL(route.request().url())
    if (unavailable) return route.fulfill({ status: 502, json: { code: 'PAYMENT_UNAVAILABLE' } })
    if (pathname !== path) {
      const [id, section] = pathname.slice(path.length + 1).split('/')
      const row = mockTransactions.find((item) => item.id === id)
      if (!row) return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } })
      return route.fulfill({
        json: {
          data:
            section === 'history'
              ? [
                  {
                    id,
                    from_status: null,
                    to_status: row.status,
                    trigger: 'fixture-provider',
                    created_at: row.created_at,
                  },
                ]
              : row,
        },
      })
    }
    const {
      page: pageIndex,
      per_page: size,
      query,
      ...extra
    } = structuredTransactionListInput.parse(route.request().postDataJSON())
    const condition = (
      { field, operator, values }: (typeof query.quick)[number],
      id: string,
    ): FilterCondition => ({
      id,
      field,
      operator,
      value: ['in', 'not_in', 'between'].includes(operator) ? values : (values[0] ?? null),
    })
    const searched = filterTransactions(mockTransactions, {
      ...emptyFilters,
      search: query.search_terms.join(','),
      channel: extra.channel_code ?? '',
      minimum: extra.amount_min ?? '',
      maximum: extra.amount_max ?? '',
    })
    const filtered = applyTransactionFilter(searched, {
      combinator: query.filter.combinator,
      conditions: [
        ...query.quick.map((value, i) => condition(value, `quick-${i}`)),
        ...query.filter.conditions.map((value, i) => condition(value, `rule-${i}`)),
      ],
    }).sort((left, right) => {
      for (const { field, desc } of query.sort) {
        const a = left[field]
        const b = right[field]
        if (a == null || b == null) {
          if (a !== b) return a == null ? 1 : -1
          continue
        }
        const cmp = ['amount', 'fee_amount', 'net_amount'].includes(field)
          ? compareDecimals(a, b)
          : a.localeCompare(b)
        if (cmp) return desc ? -cmp : cmp
      }
      return right.id.localeCompare(left.id)
    })
    return route.fulfill({
      json: {
        data: filtered.slice((pageIndex - 1) * size, pageIndex * size),
        pagination: {
          current_page: pageIndex,
          per_page: size,
          total_items: filtered.length,
          total_pages: Math.ceil(filtered.length / size),
        },
      },
    })
  })
  return {
    setUnavailable: (value: boolean) => {
      unavailable = value
    },
  }
}

export async function signInForTransactions(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.waitForURL('**/dashboard', { timeout: 20_000 })
}
