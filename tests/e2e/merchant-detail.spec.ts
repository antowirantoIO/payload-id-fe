import { expect, test } from '@playwright/test'
import { mockMerchantApi } from './merchant-fixtures'

test('merchant detail tabs preserve URL navigation, lifecycle and responsive layout', async ({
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
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Merchant Information' })).toBeVisible()
  await page.getByRole('tab', { name: 'Settlement', exact: true }).click()
  await expect(page).toHaveURL(/\?tab=settlement$/)
  await expect(page.getByRole('heading', { name: 'Settlement preferences' })).toBeVisible()
  await expect(summary.getByRole('heading', { name: 'Retail 1', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Integration' }).click()
  await expect(page).toHaveURL(/\?tab=integration$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Integration settings' })).toBeVisible()
  await expect(summary).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\?tab=settlement$/)
  await expect(page.getByRole('tab', { name: 'Settlement', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.goForward()
  await expect(page).toHaveURL(/\?tab=integration$/)
  await expect(page.getByRole('tab', { name: 'Integration' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.getByRole('tab', { name: 'Overview' }).click()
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
  await page.getByRole('tab', { name: 'Activity', exact: true }).click()
  await expect(summary).toBeVisible()
  await expect(page.getByText(/Begin onboarding review/)).toBeVisible()
  await page.goto('/merchants/demo-merchant-5?tab=integration')
  const lifecycle = page.getByRole('region', { name: 'Lifecycle actions', exact: true })
  await expect(lifecycle.getByRole('button', { name: 'SUSPENDED', exact: true })).toBeVisible()
  await lifecycle.getByRole('button', { name: 'TERMINATED', exact: true }).click()
  await expect(page.getByRole('dialog').getByLabel('Reason for change *')).toBeVisible()
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Confirm change' }),
  ).toBeVisible()
})
