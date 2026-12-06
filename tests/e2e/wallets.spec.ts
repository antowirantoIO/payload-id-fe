import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('demo wallets support pagination, filtering, export and mobile details', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })

  await page.setViewportSize({ width: 1280, height: 800 })
  const accountingRequests: string[] = []
  page.on('request', (request) => {
    if (/\/accounting\/|\/api\/.*wallet/.test(new URL(request.url()).pathname))
      accountingRequests.push(request.url())
  })
  await page.goto('/balances/wallets')
  await expect(page.getByRole('heading', { name: 'Wallets', exact: true })).toBeVisible()
  const balances = page.getByRole('region', { name: 'Balances for matching wallets' })
  await expect(page.getByText(/Demo data|These are sample balances and activities/)).toHaveCount(0)
  const cards = balances.locator('dl > div')
  await expect(cards).toHaveCount(3)
  await expect(cards.first()).toHaveCSS('background-image', /radial-gradient/)
  expect(
    await cards.evaluateAll(
      (items) => new Set(items.map((item) => item.getBoundingClientRect().top)).size,
    ),
  ).toBe(1)
  await page.setViewportSize({ width: 320, height: 740 })
  expect(
    await cards.evaluateAll(
      (items) => new Set(items.map((item) => item.getBoundingClientRect().top)).size,
    ),
  ).toBe(3)
  await expect(page.getByText('Showing 1–10 of 28 records')).toBeVisible()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(page.getByText('Showing 11–20 of 28 records')).toBeVisible()

  await page
    .getByRole('searchbox', { name: 'Search wallets' })
    .or(page.getByRole('textbox', { name: 'Search wallets' }))
    .fill('DEMO-001, DEMO-005')
  await expect(page.getByText('Showing 1–2 of 2 records')).toBeVisible()
  await page.getByRole('combobox', { name: 'Status', exact: true }).click()
  await page.getByRole('option', { name: 'Frozen', exact: true }).click()
  await expect(page.getByRole('link', { name: 'DEMO-001', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'DEMO-005', exact: true })).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Balances for matching wallets' })
      .getByText('IDR 9,475,000.00', { exact: true }),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  expect(download.suggestedFilename()).toBe('wallets-demo.csv')
  const contents = await readFile((await download.path()) ?? '', 'utf8')
  expect(contents).toContain('"DEMO-005"')
  expect(contents).not.toContain('"DEMO-001"')
  expect(contents).toContain('"DEMO"')

  await page.getByRole('link', { name: 'DEMO-005', exact: true }).click()
  await expect(page).toHaveURL(/\/balances\/wallets\/[^/]+$/)
  await expect(page.getByRole('heading', { name: 'Wallet details', exact: true })).toBeVisible()
  await expect(page.getByText(/Demo data|These are sample balances and activities/)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Mutation history', exact: true })).toBeVisible()
  const history = page.getByRole('region', { name: 'Mutation history', exact: true })
  await expect(history.getByRole('table')).toBeVisible()
  await expect(history.getByRole('columnheader', { name: /^Time \(UTC\)/ })).toBeVisible()
  await expect(history.getByRole('columnheader', { name: /^Reference/ })).toBeVisible()
  await expect(history.locator('thead')).toHaveCSS('position', 'sticky')
  await expect(
    history.locator('header').getByRole('button', { name: 'Export statement CSV' }),
  ).toBeVisible()
  await expect(history.getByRole('row', { name: /Withdrawal hold/ })).toHaveCount(1)
  await expect(history.getByRole('columnheader', { name: /^Held balance/ })).toBeVisible()
  await expect(page.locator('[data-slot="sheet-content"]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await expect(page).toHaveURL(/\/balances\/wallets$/)
  await page.getByRole('link', { name: 'DEMO-009', exact: true }).click()
  await expect(page.getByText('No wallet activity has been recorded.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Wallet actions/ })).toHaveCount(0)
  await page.goto('/balances/wallets/not-a-wallet')
  await expect(page.getByRole('heading', { name: 'Wallet details', exact: true })).toHaveCount(0)
  await page.goto('/id/balances/wallets')
  await expect(page.getByRole('heading', { name: 'Dompet', exact: true })).toBeVisible()
  await expect(page.getByText('Data demo', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Cari dompet', exact: true })).toBeVisible()
  expect(accountingRequests).toEqual([])
})

test('wallet actions update balances, status, and statement in the same tab', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })

  const accountingRequests: string[] = []
  page.on('request', (request) => {
    if (/\/accounting\/|\/api\/.*wallet/.test(new URL(request.url()).pathname))
      accountingRequests.push(request.url())
  })
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/balances/wallets')
  const actions = page.getByRole('button', { name: 'Wallet actions for DEMO-001', exact: true })
  const dialog = page.getByRole('dialog')
  const openAction = async (name: string, reason: string) => {
    await actions.click()
    await page.getByRole('menuitem', { name, exact: true }).click()
    await dialog.getByRole('textbox', { name: 'Reason', exact: true }).fill(reason)
    return dialog.getByRole('button', { name, exact: true })
  }

  await (await openAction('Freeze wallet', 'Review requested')).click()
  await expect(page).toHaveURL(/\/balances\/wallets$/)
  await expect(
    page.getByRole('row', { name: /DEMO-001/ }).getByText('Frozen', { exact: true }),
  ).toBeVisible()
  await actions.click()
  await expect(page.getByRole('menuitem')).toHaveCount(1)
  await page.keyboard.press('Escape')

  await page.getByRole('link', { name: 'DEMO-001', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Wallet details', exact: true })).toBeVisible()
  const detailHeader = page.locator('header').filter({
    has: page.getByRole('heading', { name: 'Wallet details', exact: true }),
  })
  await expect(detailHeader.getByRole('link', { name: 'Back to list', exact: true })).toBeVisible()
  await expect(
    detailHeader.getByRole('button', { name: 'Wallet actions for DEMO-001' }),
  ).toBeVisible()
  await expect(actions).toHaveCount(1)
  await (await openAction('Unfreeze wallet', 'Review complete')).click()
  const credit = await openAction('Credit balance', 'Correct settlement')
  await dialog.getByRole('textbox', { name: 'Amount (IDR)', exact: true }).fill('25,45')
  await credit.click()
  await expect(page.getByText('IDR 6,825,025.45', { exact: true })).toBeVisible()

  const debit = await openAction('Debit balance', 'Correct duplicate')
  const amount = dialog.getByRole('textbox', { name: 'Amount (IDR)', exact: true })
  await amount.fill('6825025.46')
  await debit.click()
  await expect(dialog.getByRole('alert')).toHaveText('The amount exceeds the available balance.')
  await amount.fill('0.45')
  await debit.click()
  await expect(page.getByText('IDR 6,825,025.00', { exact: true })).toBeVisible()

  const reset = await openAction('Reset sandbox balance', 'Reset for the next scenario')
  await expect(reset).toBeDisabled()
  await dialog.getByRole('checkbox').check()
  await reset.click()
  await page.reload()
  await expect(page.getByText('IDR 10,000,000.00', { exact: true }).first()).toBeVisible()
  const history = page.getByRole('region', { name: 'Mutation history', exact: true })
  await expect(history.getByRole('row', { name: /Sandbox reset/ })).toBeVisible()
  await expect(history.getByText('Showing 1–5 of 8 records')).toBeVisible()
  await history.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(history.getByText('Showing 6–8 of 8 records')).toBeVisible()
  await expect(history.getByRole('row', { name: /Withdrawal hold/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await expect(history.locator('[data-slot="workspace-quick-filters"]')).toHaveCount(0)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export statement CSV', exact: true }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^wallet-statement-.*\.csv$/)
  const csv = await readFile((await download.path()) ?? '', 'utf8')
  expect(csv).toContain('"ADJUSTMENT_DEBIT"')
  expect(csv).toContain('"Correct duplicate"')
  expect(csv).toContain('SANDBOX_RESET')
  expect(accountingRequests).toEqual([])
})
