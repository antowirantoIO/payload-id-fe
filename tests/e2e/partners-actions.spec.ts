import { expect, type Page, test } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
}

async function openDetail(page: Page, code: string) {
  const link = page.getByRole('link', { name: code, exact: true })
  const href = await link.getAttribute('href')
  expect(href).toBeTruthy()
  await link.click()
  await expect(page).toHaveURL((url) => url.pathname === href, { timeout: 15_000 })
  await expect(page.getByRole('link', { name: 'Back to list', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Summary', exact: true })).toBeVisible()
  await expect(page.locator('[data-slot="sheet-content"]')).toHaveCount(0)
}

async function backToList(page: Page) {
  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Back to list', exact: true })).toHaveCount(0)
}

test('provider local create edit status archive and restore', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  const calls: string[] = []
  page.on('request', (request) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) calls.push(request.url())
  })
  await page.goto('/partners/providers')
  await page.getByRole('button', { name: 'Add provider', exact: true }).click()
  await page.getByLabel('Provider code *', { exact: true }).fill('E2E_PROVIDER')
  await page.getByLabel('Provider name *', { exact: true }).fill('Workspace Provider')
  await page.getByLabel('Base URL *', { exact: true }).fill('https://workspace-provider.example')
  await page.getByRole('button', { name: 'Save provider', exact: true }).click()
  await expect(page).toHaveURL(/\/partners\/providers\/[^/]+$/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Workspace Provider', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit provider', exact: true }).click()
  await page.getByLabel('Provider name *', { exact: true }).fill('Updated Workspace Provider')
  await page.getByRole('button', { name: 'Save provider', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Updated Workspace Provider', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Maintenance', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await page.getByRole('button', { name: 'Archive provider', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await backToList(page)
  await page.getByRole('combobox', { name: 'Record scope' }).click()
  await page.getByRole('option', { name: 'Archived records', exact: true }).click()
  await openDetail(page, 'E2E_PROVIDER')
  await page.getByRole('button', { name: 'Restore provider', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await backToList(page)
  await expect(page.getByRole('link', { name: 'E2E_PROVIDER', exact: true })).toBeVisible()
  expect(calls).toEqual([])
})

test('partner inline search and local endpoint checks do not call providers', async ({ page }) => {
  await login(page)
  const writes: string[] = []
  page.on('request', (request) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())) writes.push(request.url())
  })
  await page.goto('/partners/providers')
  await openDetail(page, 'PROVIDER_01')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Test connection', exact: true }).click()
  await expect(page.getByRole('dialog').last()).toContainText(
    'does not contact the external provider',
  )
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await expect(
    page
      .getByRole('region', { name: 'Activity' })
      .getByText('Endpoint configuration checked in this workspace.', { exact: true }),
  ).toBeVisible()
  await backToList(page)
  await page.getByRole('textbox', { name: 'Search providers', exact: true }).fill('Nusantara')
  await expect(page.getByRole('link', { name: 'PROVIDER_01', exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Search providers', exact: true }).fill('not-found')
  await expect(page.getByRole('link', { name: 'PROVIDER_01', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset filters', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Search providers', exact: true })).toHaveValue('')
  await expect(page.getByRole('link', { name: 'PROVIDER_01', exact: true })).toBeVisible()
  expect(writes).toEqual([])
})
test('channel local create edit status archive and restore', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  await page.goto('/partners/channels')
  await page.getByRole('button', { name: 'Add channel', exact: true }).click()
  await page.getByLabel('Code', { exact: true }).fill('E2E_CHANNEL')
  await page.getByLabel('Name', { exact: true }).fill('Workspace Channel')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page).toHaveURL(/\/partners\/channels\/[^/]+$/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Edit channel', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Updated Channel')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(
    page
      .getByRole('complementary', { name: 'Summary', exact: true })
      .getByText('Updated Channel', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Maintenance', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await page.getByRole('button', { name: 'Archive channel', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await backToList(page)
  await page.getByRole('combobox', { name: 'Record scope' }).click()
  await page.getByRole('option', { name: 'Archived records', exact: true }).click()
  await openDetail(page, 'E2E_CHANNEL')
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await backToList(page)
  await expect(page.getByRole('link', { name: 'E2E_CHANNEL', exact: true })).toBeVisible()
})

test('routing rules support local lifecycle without broken detail navigation', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  await page.goto('/partners/routing')
  await page.getByRole('button', { name: 'Add routing rule', exact: true }).click()
  for (const [label, value] of Object.entries({
    'Provider code': 'E2E',
    'Provider name': 'Workspace Provider',
    'Channel code': 'E2E_TRANSFER',
    'Channel name': 'Workspace Channel',
    'Provider channel code': 'E2E_RULE',
  }))
    await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByRole('button', { name: 'Save rule', exact: true }).click()
  await expect(page).toHaveURL(/\/partners\/routing\/[^/]+$/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Summary', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 740 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Edit routing rule', exact: true }).click()
  await page.getByLabel('Maximum amount', { exact: true }).fill('2500000.50')
  await page.getByRole('button', { name: 'Save rule', exact: true }).click()
  await expect(page.getByRole('main').getByText('2500000.50', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Disable rule', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await page.getByRole('button', { name: 'Archive rule', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await backToList(page)
  await page.getByRole('combobox', { name: 'Record scope' }).click()
  await page.getByRole('option', { name: 'Archived records', exact: true }).click()
  await openDetail(page, 'E2E_RULE')
  await page.getByRole('button', { name: 'Restore rule', exact: true }).click()
  await page
    .getByRole('dialog')
    .last()
    .getByRole('button', { name: 'Confirm', exact: true })
    .click()
  await backToList(page)
  await expect(page.getByRole('link', { name: 'E2E_RULE', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/partners-routing-mobile.png', fullPage: true })
})

test('channel mappings and credential key metadata work across workspace routes', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await login(page)
  await page.goto('/partners/channels', { waitUntil: 'domcontentloaded' })
  const writes: string[] = []
  page.on('request', (request) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())) writes.push(request.url())
  })
  await page.getByRole('link', { name: 'Channel mappings', exact: true }).click()
  await page.getByRole('button', { name: 'Add mapping', exact: true }).click()
  const dialog = page.getByRole('dialog')
  for (const field of ['Provider', 'Channel']) {
    await dialog.getByRole('combobox', { name: field, exact: true }).click()
    await page.getByRole('option').first().click()
  }
  await dialog.getByLabel('Provider channel code').fill('DEMO_MAPPING')
  await dialog.getByLabel('Minimum amount').fill('100.25')
  await dialog.getByLabel('Maximum amount').fill('99.99')
  await dialog.getByRole('button', { name: 'Save mapping' }).click()
  await expect(dialog.getByRole('alert')).toHaveText(
    'Maximum amount must be at least the minimum amount.',
  )
  await dialog.getByLabel('Maximum amount').fill('500.50')
  await dialog.getByRole('button', { name: 'Save mapping' }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  const mapping = page.getByRole('row', { name: /DEMO_MAPPING/ })
  await mapping.getByRole('button', { name: 'Edit mapping' }).click()
  await expect(dialog.getByLabel('Maximum amount')).toHaveValue('500.50')
  await dialog.getByLabel('Maximum amount').fill('900.75')
  await dialog.getByRole('button', { name: 'Save mapping' }).click()
  await expect(dialog).toHaveCount(0)
  await mapping.getByRole('button', { name: 'Edit mapping' }).click()
  await expect(dialog.getByLabel('Maximum amount')).toHaveValue('900.75')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await mapping.getByRole('button', { name: 'Archive mapping' }).click()
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  await expect(mapping).toHaveCount(0)
  await page.getByRole('button', { name: 'Show archived' }).click()
  await mapping.getByRole('button', { name: 'Restore mapping' }).click()
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  await page.getByRole('button', { name: 'Show current' }).click()
  await expect(mapping).toBeVisible()

  await page.goto('/partners/providers', { waitUntil: 'domcontentloaded' })
  await openDetail(page, 'PROVIDER_01')
  const key = 'E2E_METADATA'
  await page.getByLabel('Credential key name', { exact: true }).fill(key)
  await page.getByRole('button', { name: 'Add key name', exact: true }).click()
  await expect(page.getByText(`${key}: ***`, { exact: true })).toBeVisible()
  await page.getByLabel('Credential key name', { exact: true }).fill(key)
  await page.getByRole('button', { name: 'Add key name', exact: true }).click()
  await expect(page.getByText('This credential key is already registered.')).toBeVisible()
  await page.goto('/partners/credentials', { waitUntil: 'domcontentloaded' })
  const provider = page.getByRole('combobox', { name: 'Providers', exact: true })
  await provider.click()
  await page.getByRole('option', { name: /PROVIDER_01/ }).click()
  await expect(page.getByText(`${key}: ***`, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: new RegExp(key) }).click()
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByText(`${key}: ***`, { exact: true })).toHaveCount(0)
  expect(writes).toEqual([])
})

test('payout details open in their own mobile page and keep demo actions on navigation', async ({
  page,
}) => {
  await login(page)
  await page.goto('/payouts/transactions')
  await openDetail(page, 'DEMO-PAY-0000002')
  await page.setViewportSize({ width: 320, height: 740 })
  await expect(page.getByRole('heading', { name: 'Payout details', exact: true })).toBeVisible()
  await expect(page.getByText('Beneficiary 2', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0)
  await backToList(page)
  await openDetail(page, 'DEMO-PAY-0000002')
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0)
})
