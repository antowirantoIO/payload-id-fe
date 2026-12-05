import { expect, test } from '@playwright/test'
import { mockMerchantApi } from './merchant-fixtures'

test('merchant detail uses reference cards and preserves lifecycle and responsive layout', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
  await mockMerchantApi(page)
  await page.goto('/merchants/demo-merchant-1')
  await expect(page.getByRole('heading', { level: 1, name: 'Merchant Detail' })).toBeVisible()
  const summary = page.getByRole('complementary', { name: 'Merchant record summary' })
  await expect(summary.getByRole('heading', { name: 'Retail 1', exact: true })).toBeVisible()
  for (const name of [
    'Merchant Information',
    'Settlement preferences',
    'Integration settings',
    'Activity',
  ]) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('tablist')).toHaveCount(0)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'test-results/merchant-detail-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.screenshot({ path: 'test-results/merchant-detail-mobile.png', fullPage: true })
  await page.getByRole('button', { name: 'PENDING KYC', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'PENDING KYC', exact: true }).click()
  await page.getByLabel('Reason for change *', { exact: true }).fill('Begin onboarding review')
  await page.getByRole('button', { name: 'Confirm change', exact: true }).click()
  await expect(page.getByText(/Begin onboarding review/)).toBeVisible()
})
