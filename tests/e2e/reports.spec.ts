import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('reports generate filtered results, manage schedules, and download a persisted export', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  const authenticated = page.waitForResponse(async (response) => {
    if (!response.url().endsWith('/api/auth/session') || !response.ok()) return false
    return Boolean((await response.json().catch(() => null))?.user)
  })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await authenticated
  const requests: string[] = []
  page.on('request', (request) => {
    if (
      /\/api\/(?:v1\/|accounting\/)?(?:reports|financial-reports|export-jobs)(?:\/|$)/.test(
        new URL(request.url()).pathname,
      )
    )
      requests.push(request.url())
  })
  await page.goto('/reports')
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Period summary' })).toBeVisible()
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Operational reports' }),
  ).toHaveCount(0)
  await nav.getByRole('link', { name: 'Operational reports' }).click()
  await expect(page).toHaveURL(/\/reports\/custom$/, { timeout: 25_000 })
  await page.getByRole('combobox', { name: 'Report type' }).click()
  await page.getByRole('option', { name: 'Custom report', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Transactions', exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Generate report' }).click()
  const results = page.getByRole('region', { name: 'Report results' })
  await expect(results.getByRole('columnheader', { name: /^Transactions/ })).toBeVisible()
  const range = page.getByRole('button', { name: /^Date range \(UTC\):/ })
  await range.click()
  await page.getByRole('button', { name: 'Clear dates', exact: true }).click()
  await page.getByRole('button', { name: 'Generate report' }).click()
  const validation = page.getByRole('region', { name: 'Report setup' }).getByRole('alert')
  await expect(validation).toHaveText('Enter a valid date range and check the required fields.')
  await range.click()
  const picker = page.locator('[data-slot="workspace-date-picker"]')
  await picker.getByRole('button', { name: 'Last 7 days', exact: true }).click()
  await picker.getByRole('button', { name: 'Apply', exact: true }).click()
  const submittedRange = await range.textContent()
  expect(submittedRange).not.toContain('All dates')
  await page.getByRole('button', { name: 'Generate report' }).click()
  await expect(validation).toHaveCount(0)
  await expect(results.getByRole('columnheader', { name: /^Transactions/ })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(results.getByRole('table')).toBeVisible()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
  await page.setViewportSize({ width: 1440, height: 900 })

  await expect(nav.getByRole('link', { name: 'Financial reports' })).toHaveAttribute(
    'href',
    '/reports/financial',
  )
  await page.goto('/reports/financial', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.getByRole('region', { name: 'Cash coverage' })).toBeVisible({ timeout: 25_000 })
  await range.click()
  await picker.getByRole('button', { name: 'Last 7 days', exact: true }).click()
  await picker.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('button', { name: 'Apply date range', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Profit per channel' }).getByRole('table'),
  ).toBeVisible()
  await page.getByRole('tab', { name: 'Revenue per channel' }).click()
  await expect(
    page.getByRole('region', { name: 'Revenue per channel' }).getByRole('table'),
  ).toBeVisible()
  await expect(page.getByRole('region', { name: 'Profit per channel' })).toHaveCount(0)

  await expect(nav.getByRole('link', { name: 'Report schedules' })).toHaveAttribute(
    'href',
    '/reports/schedules',
  )
  await page.goto('/reports/schedules', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.getByRole('button', { name: 'Create schedule' }).click({ timeout: 25_000 })
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: /^Date range \(UTC\): All dates/ })).toBeVisible()
  await dialog
    .getByRole('textbox', { name: 'Recipient emails', exact: true })
    .fill('ops@example.test')
  await dialog.getByRole('button', { name: 'Create schedule' }).click()
  await expect(page.getByRole('row', { name: /ops@example\.test/ })).toBeVisible()
  await page.reload()
  await page
    .getByRole('row', { name: /ops@example\.test/ })
    .getByRole('button', { name: 'Deactivate' })
    .click()
  await dialog.getByRole('button', { name: 'Deactivate' }).click()
  await expect(page.getByRole('row', { name: /ops@example\.test/ })).toHaveCount(0)

  await expect(nav.getByRole('link', { name: 'Export jobs' })).toHaveAttribute(
    'href',
    '/reports/exports',
  )
  await page.goto('/reports/exports', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.getByRole('button', { name: 'Create export' }).click({ timeout: 25_000 })
  await dialog.getByRole('button', { name: 'Create export' }).click()
  const job = page.getByRole('row', { name: /Revenue.*Completed/ })
  await expect(job).toBeVisible({ timeout: 12_000 })
  await job.getByRole('link').click()
  await expect(page).toHaveURL(/\/reports\/exports\/[^/]+$/, { timeout: 25_000 })
  await page.reload()
  const preview = page.getByRole('region', { name: 'File preview' })
  await expect(preview.getByRole('table')).toBeVisible()
  await expect(preview).toHaveClass(/\bbg-card\b/)
  await expect(preview.locator('.portal-band')).toHaveCount(0)
  await expect(preview.locator('[data-slot="workspace-search-tools"]')).toHaveCount(0)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download file' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^report-revenue-.*\.csv$/)
  expect(await readFile(await download.path(), 'utf8')).toContain('platform_revenue')
  expect(requests).toEqual([])
})
