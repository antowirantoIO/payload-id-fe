import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { chooseOption } from './form-controls'

test('batch mismatch can be assigned, investigated, escalated and resolved without changing match evidence', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
  const accounting: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (/\/accounting\/|\/api\/.*\brecon\b/.test(path)) accounting.push(path)
  })
  await page.goto('/reconciliation/batches')
  await page
    .getByRole('table')
    .getByRole('row', { name: /Completed/ })
    .first()
    .getByRole('link')
    .click()
  const items = page.getByRole('region', { name: 'Reconciliation items' })
  await expect(items).toBeVisible({ timeout: 20_000 })
  await items.getByRole('combobox').click()
  await page.getByRole('option', { name: '50', exact: true }).click()
  const mismatch = items.getByRole('row', { name: /Amount mismatch/ })
  await mismatch.getByRole('link', { name: 'View dispute · Open', exact: true }).click()
  const status = page.getByRole('status', { name: 'Dispute status' })
  await expect(status).toHaveText('Open', { timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Escalate dispute' })).toHaveCount(0)
  const dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'Confirm demo action' })
  const action = (name: string) => page.getByRole('button', { name, exact: true }).click()

  await action('Assign dispute')
  await chooseOption(page, dialog.getByRole('combobox', { name: 'Assignee' }), 'Demo Analyst')
  await confirm.click()
  await action('Start investigation')
  await confirm.click()
  await expect(status).toHaveText('Investigating')
  await action('Add note')
  await dialog.getByLabel('Note', { exact: true }).fill('   ')
  await expect(confirm).toBeDisabled()
  await dialog
    .getByLabel('Note', { exact: true })
    .fill('Compared with the demo provider statement.')
  await confirm.click()
  await action('Escalate dispute')
  await dialog.getByRole('combobox', { name: 'Escalated to' }).click()
  await expect(page.getByRole('option', { name: 'Demo Analyst' })).toBeDisabled()
  await page.getByRole('option', { name: 'Demo Recon Lead', exact: true }).click()
  await dialog.getByLabel('Escalation reason').fill('Requires a second review.')
  await confirm.click()
  await expect(status).toHaveText('Escalated')
  await page.reload()
  await expect(status).toHaveText('Escalated')
  await action('Resolve dispute')
  await dialog.getByRole('combobox', { name: 'Resolution', exact: true }).click()
  await expect(page.getByRole('option', { name: 'Internal adjustment' })).toBeDisabled()
  await page.getByRole('option', { name: 'No action', exact: true }).click()
  await dialog.getByLabel('Resolution notes').fill('Confirmed test data; no adjustment needed.')
  await confirm.click()
  await expect(status).toHaveText('Resolved')
  await expect(page.getByRole('button', { name: 'Add note' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Activity history' })).toContainText(
    'Compared with the demo provider statement.',
  )
  await page.getByRole('link', { name: 'View source batch' }).click()
  await items.getByRole('combobox').click()
  await page.getByRole('option', { name: '50', exact: true }).click()
  await expect(mismatch.getByRole('link', { name: 'View dispute · Resolved' })).toBeVisible()
  await expect(page.getByText('Unresolved disputes: 4', { exact: true })).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    items.getByRole('button', { name: 'Export CSV' }).click(),
  ])
  expect(await readFile(await download.path(), 'utf8')).toContain('"MANUALLY_RESOLVED"')
  const batchId = new URL(page.url()).pathname.split('/').at(-1)
  await page.getByRole('link', { name: 'View dispute queue' }).click()
  await expect(page).toHaveURL(
    (url) =>
      url.pathname.endsWith('/reconciliation/disputes') &&
      url.searchParams.get('batch') === batchId,
    { timeout: 20_000 },
  )
  await expect(page.getByText('Showing 1–5 of 5 records')).toBeVisible()
  await page.getByRole('combobox', { name: 'Dispute status' }).click()
  await page.getByRole('option', { name: 'Resolved', exact: true }).click()
  await expect(page.getByText('Showing 1–1 of 1 records')).toBeVisible()
  expect(accounting).toEqual([])
})
