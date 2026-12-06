import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('payout demo filters and exports by status and keeps details masked', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
  await page.goto('/payouts/transactions')
  await expect(
    page.getByRole('heading', { name: 'Payout transactions', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Review outgoing payments, recipients and payout status in one place.'),
  ).toBeVisible()
  await expect(page.getByRole('cell', { name: /DEMO-PAY/ }).first()).toBeVisible()
  await page.goto('/payouts/transactions/00000000-0000-4000-8000-000000000004')
  await expect(page.getByRole('heading', { name: 'Payout details', exact: true })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Summary', exact: true })).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByText(/\*{3,}\d{4}/)
      .first(),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await expect(page).toHaveURL(/\/payouts\/transactions$/)
  await page.getByRole('combobox', { name: 'Status', exact: true }).click()
  await page.getByRole('option', { name: 'Pending approval', exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  const csv = await readFile(await download.path(), 'utf8')
  const exported = csv.trim().split(/\r?\n/).slice(1)
  expect(exported).toHaveLength(5)
  for (const row of exported) expect(row).toContain('PENDING_APPROVAL')
})
