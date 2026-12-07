import { expect, test } from '@playwright/test'
import { signInForTransactions, stubPaymentTransactions } from './transaction-fixtures'

test('shared calendar supports keyboard selection and server-side created-date filtering', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await stubPaymentTransactions(page)
  await signInForTransactions(page)
  await page.goto('/payments/transactions')

  const trigger = page.getByRole('button', { name: /^Created date:/ })
  await trigger.click()
  const picker = page.getByRole('dialog', { name: 'Created date', exact: true })
  for (const preset of [
    'Today',
    'Yesterday',
    'Last 7 days',
    'Last 30 days',
    'This month',
    'Last month',
  ]) {
    await expect(picker.getByRole('button', { name: preset, exact: true })).toBeVisible()
  }
  const clock = picker.getByRole('switch', { name: 'Set time (UTC)', exact: true })
  await expect(clock).not.toBeChecked()
  await expect(picker.getByLabel('Start time (UTC)', { exact: true })).toBeHidden()
  const month = picker.getByRole('button', { name: 'Month', exact: true })
  const year = picker.getByRole('button', { name: 'Year', exact: true })
  await year.click()
  const years = picker.getByRole('group', { name: 'Year', exact: true })
  await expect(picker.getByRole('grid')).toBeHidden()
  await expect(years.getByRole('button')).toHaveCount(12)
  await picker.getByRole('button', { name: 'Next 12 years', exact: true }).click()
  await expect(years.getByRole('button', { name: '2026', exact: true })).toBeHidden()
  await picker.getByRole('button', { name: 'Previous 12 years', exact: true }).click()
  await years.getByRole('button', { name: '2026', exact: true }).press('Enter')
  await expect(year).toBeFocused()
  await month.click()
  const months = picker.getByRole('group', { name: 'Month', exact: true })
  await expect(picker.getByRole('grid')).toBeHidden()
  await expect(months.getByRole('button')).toHaveCount(12)
  await months.getByRole('button', { name: 'November', exact: true }).click()
  await expect(picker.getByRole('grid')).toBeVisible()
  await picker.getByRole('button', { name: 'Next month', exact: true }).click()
  await expect(month).toHaveText('Dec')
  await picker.getByRole('button', { name: 'Previous month', exact: true }).click()
  await expect(month).toHaveText('Nov')
  await picker.getByRole('button', { name: 'Previous year', exact: true }).click()
  await expect(year).toHaveText('2025')
  await picker.getByRole('button', { name: 'Next year', exact: true }).click()
  const day = picker.getByRole('button', { name: /November 14th, 2026/ })
  await day.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(picker.getByRole('button', { name: /November 13th, 2026/ })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(day).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(day).toHaveAccessibleName(/selected/i)
  await page.screenshot({ path: testInfo.outputPath('calendar-desktop.png') })
  await clock.click()
  await expect(picker.getByLabel('Start time (UTC)', { exact: true })).toBeVisible()
  await clock.click()
  await expect(picker.getByLabel('Start time (UTC)', { exact: true })).toBeHidden()
  await picker.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(page.getByText('Showing 1–8 of 8 transactions', { exact: true })).toBeVisible()
  await trigger.click()
  await expect(clock).not.toBeChecked()
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/id/payments/transactions')
  await page.getByRole('button', { name: /^Tanggal dibuat:/ }).click()
  const localized = page.getByRole('dialog', { name: 'Tanggal dibuat', exact: true })
  await expect(localized.getByRole('button', { name: 'Bulan lalu', exact: true })).toBeVisible()
  await localized.getByRole('button', { name: 'Bulan', exact: true }).click()
  await expect(localized.getByRole('button', { name: 'November', exact: true })).toBeVisible()
  await expect(localized.getByRole('button', { name: 'Terapkan', exact: true })).toBeInViewport()
  const bounds = await localized.boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320)
  await page.screenshot({ path: testInfo.outputPath('calendar-mobile.png') })
})
