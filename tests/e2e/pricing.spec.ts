import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'
import { chooseOption } from './form-controls'

async function signIn(page: Page, path: string) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  const authenticated = page.waitForResponse(async (response) => {
    if (!response.url().endsWith('/api/auth/session') || !response.ok()) return false
    const session = await response.json().catch(() => null)
    return Boolean(session?.user && !session.error)
  })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await authenticated
  await page.goto(path)
  await expect(page).toHaveURL(new RegExp(`${path}$`))
}

test('pricing creates a rule, previews fees, adds a tier, and deactivates the rule locally', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await signIn(page, '/pricing')
  const requests: string[] = []
  page.on('request', (request) => {
    if (
      /\/api\/.*(?:fee-rules|tenant-fee-markups|\/fees)(?:\/|$)/.test(
        new URL(request.url()).pathname,
      )
    )
      requests.push(request.url())
  })
  await expect(page.getByRole('heading', { name: 'Fees & commissions', exact: true })).toBeVisible()
  const demoNotice = page.getByText('Demo only · Changes stay in this tab.', { exact: false })
  await expect(demoNotice).toHaveCount(0)
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const pricingMenu = nav.getByRole('button', { name: 'Fees & commissions', exact: true })
  await expect(pricingMenu).toHaveAttribute('aria-expanded', 'true')
  await expect(nav.getByRole('link', { name: 'Provider fees', exact: true })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Tenant markups', exact: true })).toBeVisible()
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Fee rules', exact: true }),
  ).toHaveCount(0)
  await nav.getByRole('link', { name: 'Fee rules', exact: true }).click()
  await expect(page).toHaveURL(/\/pricing\/rules$/)
  await expect(demoNotice).toHaveCount(0)
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Provider fees', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(demoNotice).toHaveCount(0)
  const select = (name: string, label: string) =>
    chooseOption(page, dialog.getByRole('combobox', { name, exact: true }), label)
  await select('Merchant', 'Nusantara Retail')
  await select('Provider', 'Nusantara Pay')
  await select('Channel', 'Virtual Account')
  await dialog.getByLabel('Flat amount', { exact: true }).fill('1250.25')
  await dialog.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page).toHaveURL(/\/pricing\/rules\/[^/]+$/, { timeout: 20_000 })
  await expect(demoNotice).toHaveCount(0)
  const detail = page.url()
  await expect(page.getByRole('region', { name: 'Fee rules' })).toContainText('1,250.25')
  await page.getByRole('button', { name: 'Add tier', exact: true }).click()
  await dialog.getByLabel('Flat amount', { exact: true }).fill('1000')
  await dialog.getByLabel('Tier name', { exact: true }).fill('Starter')
  await dialog.getByLabel('Minimum volume', { exact: true }).fill('0')
  await dialog.getByRole('button', { name: 'Add tier', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Volume tiers' })).toContainText('Starter')
  await page.getByRole('link', { name: 'Back to list', exact: true }).click()
  await expect(page).toHaveURL(/\/pricing\/rules$/)
  await page.getByRole('button', { name: 'Simulate fees', exact: true }).click()
  await select('Channel', 'Virtual Account')
  await dialog.getByLabel('Transaction amount').fill('50000')
  await dialog.getByLabel('Provider fee').fill('125')
  await dialog.getByRole('button', { name: 'Simulate fees', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('48,875')
  await dialog.getByRole('link', { name: 'Merchant rule used' }).click()
  await expect(page).toHaveURL(detail)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Volume tiers' })).toContainText('Starter')
  await page.getByRole('button', { name: 'Deactivate', exact: true }).click()
  await dialog.getByLabel('Reason').fill('Demo rate retired')
  await dialog.getByRole('button', { name: 'Deactivate', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Fee rules' })).toContainText('Inactive')
  await expect(page.getByRole('region', { name: 'Change history' })).toContainText(
    'Demo rate retired',
  )
  expect(requests).toEqual([])
})

test('imports only valid fee rows, manages provider fees, and creates tenant markup', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await signIn(page, '/pricing/rules')
  await page.getByRole('button', { name: 'Import CSV', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const [template] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Download template' }).click(),
  ])
  const csv = await readFile(await template.path(), 'utf8')
  await dialog.getByLabel('Fee rules CSV file').setInputFiles({
    name: 'demo.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`${csv}\r\nbad,row`),
  })
  await expect(dialog.getByRole('status')).toContainText('1 valid / 2 rows')
  await dialog.getByRole('button', { name: 'Import CSV', exact: true }).click()
  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()
  await expect(page.getByRole('link', { name: /Nusantara Retail.*Virtual Account/ })).toBeVisible()

  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await nav.getByRole('link', { name: 'Provider fees', exact: true }).click()
  await expect(page).toHaveURL(/\/pricing\/provider-fees$/)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await chooseOption(
    page,
    dialog.getByRole('combobox', { name: 'Provider', exact: true }),
    'Sagara Gateway',
  )
  await chooseOption(
    page,
    dialog.getByRole('combobox', { name: 'Channel', exact: true }),
    'Virtual Account',
  )
  await dialog.getByLabel('Flat amount', { exact: true }).fill('250')
  await dialog.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page).toHaveURL(/\/pricing\/provider-fees\/[^/]+$/, { timeout: 25_000 })
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await dialog.getByLabel('Flat amount', { exact: true }).fill('375')
  await dialog.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Provider fees' })).toContainText('IDR 375')
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await dialog.getByLabel('Reason').fill('Demo catalog cleanup')
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('unavailable')

  await page.goto('/pricing/markups')
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await chooseOption(
    page,
    dialog.getByRole('combobox', { name: 'Channel', exact: true }),
    'Virtual Account',
  )
  await dialog.getByLabel('Flat amount', { exact: true }).fill('400')
  await dialog.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page).toHaveURL(/\/pricing\/markups\/[^/]+$/, { timeout: 25_000 })
  await expect(page.getByRole('region', { name: 'Tenant markups' })).toContainText('IDR 400')
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)
})
