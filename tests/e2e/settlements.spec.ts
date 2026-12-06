import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('demo settlements support list filters, approval and manual trigger across reloads', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })

  const accountingRequests: string[] = []
  page.on('request', (request) => {
    if (/\/accounting\/|\/api\/.*settlements/.test(new URL(request.url()).pathname)) {
      accountingRequests.push(request.url())
    }
  })
  await page.goto('/settlements/manage')
  await expect(page.getByRole('heading', { name: 'Manage settlements' })).toBeVisible()
  await expect(page.getByText(/Demo only/)).toBeVisible()
  await expect(page.getByText('Showing 1–10 of 36 records')).toBeVisible()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(page.getByText('Showing 11–20 of 36 records')).toBeVisible()
  await page
    .getByRole('textbox', { name: 'Search settlements' })
    .fill('STL-DEMO-0001, STL-DEMO-0002')
  await page.getByRole('combobox', { name: 'Status', exact: true }).click()
  await page.getByRole('option', { name: 'Pending approval', exact: true }).click()
  await expect(page.getByRole('link', { name: 'STL-DEMO-0002', exact: true })).toHaveCount(0)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  expect(download.suggestedFilename()).toBe('settlements-demo.csv')
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv).toContain('"STL-DEMO-0001"')
  expect(csv).toContain('"DEMO"')
  expect(csv).not.toContain('"STL-DEMO-0002"')

  await page.getByRole('link', { name: 'STL-DEMO-0001', exact: true }).click()
  await expect(page).toHaveURL(/\/settlements\/manage\/[^/]+$/, { timeout: 25_000 })
  await expect(page.getByRole('heading', { name: 'Settlement details' }).first()).toBeVisible()
  const transactionItems = page.getByRole('region', { name: 'Transaction items' })
  const reference = await page.context().newPage()
  await reference.goto('/payments/transactions')
  const tableStyle = (element: Element) => {
    const head = element.querySelector('th')
    const pagination = element.querySelector('[data-slot="table-pagination"]')
    if (!head || !pagination) throw new Error('Expected table header and pagination')
    return {
      headerHeight: getComputedStyle(head).height,
      headerTransform: getComputedStyle(head).textTransform,
      paginationPadding: getComputedStyle(pagination).padding,
    }
  }
  const transactions = reference.getByRole('region', { name: 'Payment transactions', exact: true })
  await expect(transactions.locator('[data-slot="workspace-search-tools"]')).toBeVisible()
  expect(await transactionItems.evaluate(tableStyle)).toEqual(
    await transactions.evaluate(tableStyle),
  )
  await reference.close()
  await expect(transactionItems.getByRole('table')).toBeVisible()
  await expect(transactionItems).toHaveClass(/\bbg-card\b/)
  await expect(transactionItems.locator('.portal-band')).toHaveCount(0)
  await expect(transactionItems.locator('[data-slot="workspace-search-tools"]')).toHaveCount(0)
  await expect(transactionItems.locator('[data-slot="workspace-quick-filters"]')).toHaveCount(0)
  await expect(transactionItems.locator('[data-slot="table-pagination"]')).toBeVisible()
  const itemsBox = await transactionItems.boundingBox()
  const summaryBox = await page.getByRole('complementary', { name: 'Summary' }).boundingBox()
  if (!itemsBox || !summaryBox)
    throw new Error('Expected the items table and summary to be visible')
  expect(itemsBox.x + itemsBox.width).toBeCloseTo(summaryBox.x + summaryBox.width, 0)
  expect(itemsBox.y).toBeGreaterThanOrEqual(summaryBox.y + summaryBox.height)
  await expect(transactionItems.getByRole('button', { name: 'Export CSV' })).toBeEnabled()
  await page.getByRole('button', { name: 'Actions for STL-DEMO-0001' }).click()
  await page.getByRole('menuitem', { name: 'Approve', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(page.getByText('Processing', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Processing', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Demo action history' })).toContainText('Approve')

  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await page.getByRole('button', { name: 'Trigger settlement', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('combobox', { name: 'Merchant', exact: true }).click()
  await page.getByRole('option', { name: /Nusantara Retail/ }).click()
  const preview = dialog.getByRole('region', { name: 'Demo settlement preview' })
  await expect(preview).toContainText('Transactions: 4')
  await expect(preview).toContainText('Resulting status: Pending approval')
  await dialog.getByRole('button', { name: 'Trigger settlement', exact: true }).click()
  await expect(page).toHaveURL(/\/settlements\/manage\/[^/]+$/)
  await expect(page.getByText('Pending approval', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Pending approval', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Transaction items' }).getByRole('row'),
  ).toHaveCount(5)
  const openAction = async (name: string) => {
    await page.getByRole('button', { name: /Actions for STL-MOCK-/ }).click()
    await page.getByRole('menuitem', { name, exact: true }).click()
    return dialog.getByRole('button', { name, exact: true })
  }
  await (await openAction('Approve')).click()
  await expect(page.getByText('Processing', { exact: true })).toBeVisible()
  const fail = await openAction('Simulate payout failure')
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('   ')
  await expect(fail).toBeDisabled()
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Demo bank timeout')
  await fail.click()
  await expect(page.getByText('Failed', { exact: true })).toBeVisible()
  await expect(page.getByText('Demo bank timeout', { exact: true })).toHaveCount(2)
  await page.reload()
  await (await openAction('Retry')).click()
  await expect(page.getByText('Processing', { exact: true })).toBeVisible()
  await expect(page.getByText('Demo bank timeout', { exact: true })).toHaveCount(1)
  await (await openAction('Simulate payout success')).click()
  await expect(page.getByText('Completed', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Completed', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Actions for STL-MOCK-/ })).toHaveCount(0)
  const history = page.getByRole('region', { name: 'Demo action history' })
  await expect(history).toContainText('Status: Processing → Failed')
  await expect(history).toContainText('Status: Failed → Processing')
  await expect(history).toContainText('Status: Processing → Completed')
  await expect(
    page.getByRole('region', { name: 'Transaction items' }).getByRole('row'),
  ).toHaveCount(5)

  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await page.getByRole('button', { name: 'Trigger settlement', exact: true }).click()
  await dialog.getByRole('combobox', { name: 'Merchant', exact: true }).click()
  await page.getByRole('option', { name: /Nusantara Retail/ }).click()
  await dialog.getByRole('combobox', { name: 'Settlement mode' }).click()
  await page.getByRole('option', { name: 'Wallet', exact: true }).click()
  await expect(preview).toContainText('Resulting status: Completed')
  await dialog.getByRole('button', { name: 'Trigger settlement', exact: true }).click()
  await expect(page).toHaveURL(/\/settlements\/manage\/[^/]+$/)
  await expect(page.getByText('Completed', { exact: true })).toBeVisible()
  await expect(history).toContainText('Trigger settlement')
  await expect(page.getByRole('button', { name: /Actions for STL-MOCK-/ })).toHaveCount(0)
  expect(accountingRequests).toEqual([])
})

test('reject and cancel require a reason and preserve it on reload', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
  await page.goto('/settlements/manage')
  for (const [reference, action] of [
    ['STL-DEMO-0001', 'Reject'],
    ['STL-DEMO-0002', 'Cancel settlement'],
  ]) {
    await page.getByRole('textbox', { name: 'Search settlements' }).fill(reference)
    await page.getByRole('link', { name: reference, exact: true }).click()
    await expect(page).toHaveURL(/\/settlements\/manage\/[^/]+$/)
    await page.getByRole('button', { name: `Actions for ${reference}` }).click()
    await page.getByRole('menuitem', { name: action, exact: true }).click()
    const dialog = page.getByRole('dialog')
    const confirm = dialog.getByRole('button', { name: action, exact: true })
    await expect(confirm).toBeDisabled()
    await dialog.getByRole('textbox', { name: 'Reason' }).fill(`Demo reason for ${action}`)
    await confirm.click()
    await expect(
      page.getByRole('complementary', { name: 'Summary' }).getByText('Cancelled', { exact: true }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('complementary', { name: 'Summary' }).getByText('Cancelled', { exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('region', { name: 'Demo action history' })).toContainText(
      `Demo reason for ${action}`,
    )
    await expect(page.getByRole('button', { name: `Actions for ${reference}` })).toHaveCount(0)
    await page.getByRole('link', { name: 'Back to list', exact: true }).click()
    await expect(page).toHaveURL(/\/settlements\/manage$/)
  }
})
