import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { signInForTransactions, stubPaymentTransactions } from './transaction-fixtures'

test('transactions load server pages, search, export, detail, history and recover from errors', async ({
  page,
}) => {
  test.setTimeout(75_000)
  const api = await stubPaymentTransactions(page)
  await signInForTransactions(page)
  await page.goto('/payments/transactions')
  await expect(
    page.getByRole('heading', { name: 'Payment transactions', exact: true }),
  ).toBeVisible()
  const range = (text: string) => expect(page.getByText(text, { exact: true })).toBeVisible()
  await range('Showing 1–10 of 36 transactions')
  await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toContainText('Newest first')
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await range('Showing 11–20 of 36 transactions')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export this page (CSV)', exact: true }).click()
  const csv = await readFile(await (await download).path(), 'utf8')
  expect(csv).toContain('DEMO-ORDER-00011')
  expect(csv).not.toContain('DEMO-ORDER-00001')
  await page.getByRole('checkbox', { name: 'Select page', exact: true }).check()
  await expect(page.getByRole('button', { name: 'Export selected CSV' })).toBeVisible()
  await page.getByRole('button', { name: 'Bulk callback' }).click()
  await expect(page.getByRole('dialog')).toContainText('This action is not available yet.')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()

  await page.getByRole('combobox', { name: 'Rows per page' }).click()
  await page.getByRole('option', { name: '20', exact: true }).click()
  await range('Showing 1–20 of 36 transactions')
  const search = page.getByLabel('Search transactions', { exact: true })
  await search.fill('DEMO-ORDER-00025, Customer 36')
  await range('Showing 1–2 of 2 transactions')
  await search.fill('DEMO-ORDER-00025')
  await range('Showing 1–1 of 1 transactions')
  await page.locator('tbody a').first().click()
  await expect(page).toHaveURL(/\/payments\/transactions\/[^/]+$/, { timeout: 20_000 })
  await expect(page.getByRole('heading', { name: 'Transaction Detail' })).toBeVisible()
  await expect(page.getByText('fixture-provider', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Preview JSON', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('DEMO-ORDER-00025')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByText('fixture-provider', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to Transactions', exact: true }).click()
  await expect(page).toHaveURL(/\/payments\/transactions$/, { timeout: 20_000 })
  await search.fill('not-a-transaction')
  await expect(page.getByText(/No transactions match these filters/)).toBeVisible()
  await page.getByRole('button', { name: 'Reset filters' }).click()
  await range('Showing 1–10 of 36 transactions')
  api.setUnavailable(true)
  await page.getByRole('button', { name: 'Refresh data' }).click()
  await expect(page.getByText('Unable to load transactions')).toBeVisible()
  api.setUnavailable(false)
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await range('Showing 1–10 of 36 transactions')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.goto('/payments/transactions/00000000-0000-4000-8000-000000000999')
  await expect(
    page.getByRole('alert').filter({ hasText: 'This transaction was not found' }),
  ).toBeVisible()
})

test('advanced filters combine multiple rules with AND or OR before pagination', async ({
  page,
}) => {
  await stubPaymentTransactions(page)
  await signInForTransactions(page)
  await page.goto('/payments/transactions')
  await expect(page.getByRole('button', { name: /^Paid date:/ })).toBeVisible()
  await page.getByRole('button', { name: 'Advanced filters' }).click()
  const panel = page.getByRole('dialog', { name: 'Advanced filters' })
  await panel.getByRole('button', { name: 'Add condition' }).click()
  const fields = panel.getByRole('combobox', { name: 'Filter field' })
  await fields.nth(0).click()
  for (const label of ['Settlement', 'Paid date', 'Expires']) {
    await expect(page.getByRole('option', { name: label, exact: true })).toBeVisible()
  }
  await page.getByRole('option', { name: 'External ID', exact: true }).click()
  await panel.getByPlaceholder('Value', { exact: true }).nth(0).fill('DEMO-ORDER-00001')
  await panel.getByRole('button', { name: 'Add condition' }).click()
  await fields.nth(1).click()
  await page.getByRole('option', { name: 'External ID', exact: true }).click()
  await panel.getByPlaceholder('Value', { exact: true }).nth(1).fill('DEMO-ORDER-00036')
  await panel.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText(/No transactions match these filters/)).toBeVisible()
  await page.getByRole('button', { name: 'Advanced filters' }).click()
  await panel.getByRole('combobox', { name: 'Match', exact: true }).click()
  await page.getByRole('option', { name: 'any', exact: true }).click()
  await panel.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Showing 1–2 of 2 transactions')).toBeVisible()
  await expect(page.getByRole('link', { name: 'DEMO-PAY-0000036' })).toBeVisible()
})
