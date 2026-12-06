import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { chooseOption } from './form-controls'

test('Ledger filters entries, exports matches, and opens a balanced mobile journal', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })

  await page.setViewportSize({ width: 1280, height: 800 })
  const requests: string[] = []
  page.on('request', (request) => {
    if (/\/accounting\/|\/api\/.*ledger/.test(new URL(request.url()).pathname))
      requests.push(request.url())
  })
  await page.goto('/balances/ledger')
  await expect(page.getByRole('heading', { name: 'Ledger', exact: true })).toBeVisible()
  await expect(page.getByText(/Demo data|These are sample/)).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Totals for matching entries' })).toHaveCount(0)
  await expect(page.getByText('Showing 1–10 of 18 records')).toBeVisible()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(page.getByText('Showing 11–18 of 18 records')).toBeVisible()

  await page.setViewportSize({ width: 320, height: 740 })
  const date = page.getByRole('button', { name: /Posted at \(UTC\): All dates/ })
  await date.click()
  await expect(page.getByRole('button', { name: 'Previous month' })).toBeVisible()
  await page.keyboard.press('Escape')
  const search = page.getByRole('textbox', { name: 'Search ledger' })
  await search.fill('nothing-to-match')
  await expect(page.getByText('No entries match your search and filters.')).toBeVisible()
  await search.fill('1202')
  await page.getByRole('combobox', { name: 'Entry type', exact: true }).click()
  await page.getByRole('option', { name: 'Debit', exact: true }).click()
  await expect(page.getByText('Showing 1–6 of 6 records')).toBeVisible()
  await page
    .getByRole('button', { name: /^Expand PAY-/ })
    .first()
    .click()
  await expect(page.getByRole('button', { name: /^Collapse PAY-/ })).toBeVisible()
  await expect(
    page.getByRole('group', { name: 'Journal entries' }).getByText('Credit', { exact: true }),
  ).toHaveCount(2)
  await expect(page.getByText('1 of 3 lines match').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('ledger-mock.csv')
  const csv = await readFile((await download.path()) ?? '', 'utf8')
  expect(csv.split('\r\n')).toHaveLength(7)
  expect(csv).not.toContain('"CREDIT"')

  await page.getByRole('link', { name: /^PAY-/ }).first().click()
  await expect(page).toHaveURL(/\/balances\/ledger\/PAY-/)
  await expect(page.getByRole('heading', { name: 'Journal details' })).toBeVisible()
  await expect(page.getByText('Balanced', { exact: true })).toBeVisible()
  const lines = page.getByRole('region', { name: 'Journal entries' }).locator('details')
  await expect(lines).toHaveCount(3)
  await lines.first().locator('summary').click()
  await expect(lines.first().getByText('Entry ID', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.locator('[data-slot="sheet-content"]')).toHaveCount(0)
  await page.getByRole('link', { name: /^Open transaction/ }).click()
  await expect(page).toHaveURL(/\/payments\/transactions\/[0-9a-f-]+$/, { timeout: 15000 })

  await page.goto('/balances/ledger/missing')
  await expect(page.getByRole('heading', { name: 'Journal not found' })).toBeVisible()
  await page.goto('/id/balances/ledger')
  await expect(page.getByRole('heading', { name: 'Buku Besar' })).toBeVisible()
  expect(requests).toEqual([])
})

test('CoA CRUD and manual posting stay in the tab and enforce accounting rules', async ({
  page,
}) => {
  test.setTimeout(60000)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15000 })
  await page.goto('/balances/ledger')
  await page.getByRole('link', { name: 'Chart of Accounts' }).click()
  await expect(page.getByRole('heading', { name: 'Chart of Accounts' })).toBeVisible()
  await expect(page.getByRole('row', { name: /1100.*Header account/ })).toBeVisible()
  const create = async (code: string, name: string) => {
    await page.getByRole('button', { name: 'Add account' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Code', { exact: true }).fill(code)
    await dialog.getByLabel('Account name', { exact: true }).fill(name)
    await chooseOption(
      page,
      dialog.getByRole('combobox', { name: 'Parent account', exact: true }),
      /^1100 · /,
    )
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(dialog).toHaveCount(0)
  }
  await create('1198', 'Clearing account')
  await create('1199', 'Temporary account')
  await page.getByRole('button', { name: 'Edit account 1198' }).click()
  await page.getByRole('dialog').getByLabel('Account name').fill('Manual clearing')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Manual clearing', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Delete account 1199' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click()
  await expect(page.getByRole('link', { name: 'View ledger entries for 1199' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to list' }).click()
  await page.getByRole('link', { name: 'Post journal' }).click()

  await page.getByLabel('Description').fill('Month-end clearing')
  await chooseOption(
    page,
    page.getByRole('combobox', { name: 'Account for line 1' }),
    '1198 · Manual clearing',
  )
  await chooseOption(
    page,
    page.getByRole('combobox', { name: 'Account for line 2' }),
    '1101 · Kas Bank Utama',
  )
  const amounts = page.getByRole('textbox', { name: 'Amount (IDR)', exact: true })
  await amounts.nth(0).fill('123.45')
  await amounts.nth(1).fill('123.44')
  await page.getByRole('button', { name: 'Post journal', exact: true }).click()
  await expect(
    page.getByText('Total debit must equal total credit.', { exact: true }),
  ).toBeVisible()
  await amounts.nth(1).fill('123.45')
  await page.getByRole('button', { name: 'Post journal', exact: true }).click()
  await expect(page).toHaveURL(/\/balances\/ledger\/MAN-/)
  await expect(page.getByText('Balanced', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Balanced', { exact: true })).toBeVisible()
  await page.goto('/balances/ledger/accounts')
  await expect(page.getByRole('button', { name: 'Delete account 1198' })).toBeDisabled()
  await page.getByRole('link', { name: 'View ledger entries for 1198' }).click()
  await expect(page.getByRole('textbox', { name: 'Search ledger' })).toHaveValue('1198')
  await expect(page.getByRole('link', { name: /^MAN-/ })).toBeVisible()
})
