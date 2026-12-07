import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('platform operator onboards, edits, reviews and operates a reseller', async ({ page }) => {
  test.setTimeout(90_000)
  test.slow()
  const navigation = { timeout: 20_000 }
  const id = '00000000-0000-4000-8000-000000000001'
  const createdAt = '2026-01-01T00:00:00Z'
  const detail = `/resellers/${id}`
  let record: Record<string, unknown> | undefined
  let channelCodes: string[] = []

  await page.route('**/api/iam/csrf', (route) => route.fulfill({ json: { token: 'fixture-csrf' } }))
  await page.route('**/api/iam/resellers**', async (route) => {
    const { pathname } = new URL(route.request().url())
    const method = route.request().method()
    if (method !== 'GET') expect(route.request().headers()['x-csrf-token']).toBe('fixture-csrf')
    if (pathname.endsWith('/status')) {
      record = { ...record, ...route.request().postDataJSON() }
      return route.fulfill({ status: 204 })
    }
    if (pathname.endsWith('/channel-access')) {
      if (method === 'PUT') channelCodes = route.request().postDataJSON().channel_codes
      return route.fulfill({ json: { channel_codes: channelCodes } })
    }
    if (pathname.endsWith('/merchants'))
      return route.fulfill({
        json: {
          items: [
            { id, code: 'M-LINKED', name: 'Linked Merchant', status: 'ACTIVE', tenant: { id } },
          ],
          pagination: { current_page: 1, has_next: false },
        },
      })
    if (method === 'POST') {
      record = {
        ...route.request().postDataJSON(),
        id,
        type: 'RESELLER',
        status: 'PENDING',
        created_at: createdAt,
        updated_at: createdAt,
      }
      return route.fulfill({ status: 201, json: record })
    }
    if (method === 'PUT') {
      record = { ...record, ...route.request().postDataJSON() }
      return route.fulfill({ status: 204 })
    }
    if (pathname.endsWith(id)) return route.fulfill({ json: record })
    return route.fulfill({
      json: { items: record ? [record] : [], pagination: { current_page: 1, has_next: false } },
    })
  })

  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 20_000 })
  await page.goto('/resellers/manage')
  await expect(page).toHaveURL(/\/resellers$/)
  await page.getByRole('button', { name: 'Add reseller' }).click()
  await page.getByLabel('Reseller code').fill('RS-E2E')
  await page.getByLabel('Business name').fill('Nusantara Distribution')
  await page.getByLabel('Contact email').fill('operations@example.test')
  const [created] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/iam/resellers') && response.request().method() === 'POST',
    ),
    page.getByRole('button', { name: 'Add reseller' }).click(),
  ])
  expect(created.status()).toBe(201)
  await expect(page).toHaveURL(new RegExp(`${detail}$`), navigation)
  const summary = page.getByRole('complementary', { name: 'Reseller record summary' })
  await expect(summary).toContainText('Pending')

  await page.getByRole('link', { name: 'Edit reseller' }).click()
  await expect(page).toHaveURL(/\/edit$/, navigation)
  await expect(page.getByLabel('Reseller code')).toHaveJSProperty('readOnly', true)
  await page.getByLabel('Business name').fill('Nusantara Payments')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(summary).toContainText('Nusantara Payments', navigation)

  await page.getByRole('tab', { name: 'Merchants', exact: true }).click()
  await expect(page.getByRole('link', { name: 'M-LINKED' })).toBeVisible(navigation)
  await expect(summary).toBeVisible()
  await page.getByRole('tab', { name: 'Channel access', exact: true }).click()
  await expect(page).toHaveURL(/\?tab=channels$/, navigation)
  await page.getByRole('button', { name: 'Edit channel access' }).click()
  await page.getByLabel('Allowed channel codes').fill('QRIS, BNI_VA')
  await page.getByRole('button', { name: 'Save channel access' }).click()
  await expect(page.getByText('BNI_VA', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('BNI_VA', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\?tab=merchants$/, navigation)
  await expect(page.getByRole('link', { name: 'M-LINKED' })).toBeVisible()

  const action = async (name: string, status: string) => {
    await page.getByRole('button', { name, exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm change' }).click()
    await expect(summary).toContainText(status)
  }
  await action('Activate reseller', 'Active')
  await action('Suspend reseller', 'Suspended')
  await expect(page.getByRole('link', { name: 'Edit reseller' })).toHaveCount(0)
  await action('Reactivate reseller', 'Active')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await action('Terminate reseller', 'Terminated')
  await expect(page.getByText('No further status changes are available.')).toBeVisible()

  await page.getByRole('link', { name: 'Back to resellers' }).click()
  await page.getByRole('textbox', { name: 'Search resellers' }).fill('RS-E2E')
  await expect(page.getByRole('link', { name: 'RS-E2E', exact: true })).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('resellers.csv')
  expect(await readFile(await download.path(), 'utf8')).toContain('Nusantara Payments')
})
