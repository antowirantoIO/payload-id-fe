import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { chooseDate } from './form-controls'

test('reconciliation demo filters batches, imports CSV, and reruns a provider/date locally', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })

  const requests: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (/\/accounting\/|\/api\/.*\brecon\b/.test(path)) requests.push(path)
  })
  await page.goto('/reconciliation/batches')
  await expect(
    page.getByRole('heading', { name: 'Reconciliation batches', exact: true }),
  ).toBeVisible()
  const importButton = page.getByRole('button', { name: 'Import CSV', exact: true })
  await expect(importButton).toBeEnabled()
  await expect(page.getByText('Showing 1–10 of 24 records')).toBeVisible()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(page.getByText('Showing 11–20 of 24 records')).toBeVisible()
  await page.getByRole('combobox', { name: 'Status', exact: true }).click()
  await page.getByRole('option', { name: 'Completed', exact: true }).click()
  await expect(page.getByText('Showing 1–6 of 6 records')).toBeVisible()

  await importButton.click()
  const dialog = page.getByRole('dialog')
  await chooseDate(page, 'Reconciliation date', '2026-12-05')
  const attach = (body: string) =>
    dialog
      .getByLabel('CSV file')
      .setInputFiles({ name: 'synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from(body) })
  await attach('reference_id,amount\nDEMO-1,50000')
  await expect(dialog.getByRole('alert')).toContainText('Missing required fields')
  await attach(
    'reference_id,amount,status,date\nDEMO-1,50001.25,SUCCESS,2026-12-05\nDEMO-2,57500,SUCCESS,2026-12-05',
  )
  await expect(dialog.getByText(/2 rows ready to import/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Import CSV', exact: true }).click()
  await expect(page).toHaveURL(/\/reconciliation\/batches\/[^/]+$/, { timeout: 25_000 })
  await page.reload()
  await expect(page.getByText('synthetic.csv', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Reconciliation report' })).toBeVisible()
  const items = page.getByRole('region', { name: 'Reconciliation items' })
  await expect(items.locator('[data-slot="workspace-quick-filters"]')).toHaveCount(0)
  await expect(items.getByText('Showing 1–5 of 9 records')).toBeVisible()
  const openDispute = items.getByRole('link', { name: 'View dispute · Open', exact: true })
  await expect(openDispute).toHaveAttribute('href', /\/reconciliation\/disputes\/[^/]+$/)
  const importedDispute = await openDispute.getAttribute('href')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    items.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  const csv = await readFile(await download.path(), 'utf8')
  expect(download.suggestedFilename()).toBe('recon-report-demo.csv')
  expect(csv).toContain('"AMOUNT_MISMATCH","50000","50001.25","1.25"')
  expect(csv).toContain('"DEMO"')
  expect(csv).toContain('"INTERNAL_ONLY"')

  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await page.getByRole('button', { name: 'Run reconciliation', exact: true }).click()
  await chooseDate(page, 'Reconciliation date', '2026-12-05')
  await dialog.getByRole('button', { name: 'Run reconciliation', exact: true }).click()
  await expect(page).toHaveURL(/\/reconciliation\/batches\/[^/]+$/, { timeout: 25_000 })
  await expect(page.getByText('Manual trigger', { exact: true })).toBeVisible()
  await expect(
    items.getByRole('row', { name: /Amount mismatch/ }).getByText('IDR 1.25', { exact: true }),
  ).toBeVisible()
  await expect(openDispute).toHaveAttribute('href', /\/reconciliation\/disputes\/[^/]+$/)
  expect(await openDispute.getAttribute('href')).not.toBe(importedDispute)
  expect(requests).toEqual([])
})
