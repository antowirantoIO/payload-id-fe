import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { chooseOption } from './form-controls'
import { mockMerchantApi } from './merchant-fixtures'

test('merchant detail scopes demo schedule actions and preserves changes across reloads', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const [merchant, otherMerchant] = await mockMerchantApi(page, { uuidIds: true })
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })

  const accounting: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (/\/accounting\/|\/api\/.*settlement-schedules/.test(path)) accounting.push(path)
  })
  await page.goto('/settlements/schedules')
  await expect(page).toHaveURL(/\/merchants\/manage$/)
  await page.goto(`/merchants/${merchant.id}`)
  await page.getByRole('tab', { name: 'Settlement', exact: true }).click()
  await expect(page).toHaveURL(/\?tab=settlement$/)
  const schedules = page.getByRole('region', { name: 'Settlement schedules', exact: true })
  await expect(schedules.getByRole('combobox', { name: 'Merchant', exact: true })).toHaveCount(0)
  await schedules.getByRole('link', { name: 'BNI_VA', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Settlement windows' })).toContainText('WIB')
  await page.getByRole('link', { name: 'Back to merchant schedules', exact: true }).click()
  await schedules.getByRole('button', { name: 'Add schedule', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('combobox', { name: 'Merchant', exact: true })).toHaveCount(0)
  const channel = dialog.getByRole('combobox', { name: 'Channel', exact: true })
  await channel.click()
  await expect(page.getByRole('option', { name: 'BCA_VA', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await chooseOption(page, channel, 'DANA')
  await dialog.getByRole('button', { name: 'Add window', exact: true }).click()
  await dialog.getByRole('button', { name: 'Add schedule', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('overlap')
  await dialog.getByRole('button', { name: 'Remove window 2', exact: true }).click()
  await dialog.getByRole('button', { name: 'Add schedule', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/merchants/${merchant.id}/settlement-schedules/[^/]+$`))
  const detailUrl = page.url()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Settlement windows' })).toContainText('15:00')
  await page.goto(detailUrl.replace(merchant.id, otherMerchant.id))
  await expect(page.getByText(/not available in this workspace/)).toBeVisible()
  await page.goto(`/merchants/${otherMerchant.id}?tab=settlement#settlement-schedules`)
  await expect(schedules.getByRole('link', { name: 'BNI_VA', exact: true })).toBeVisible()
  await expect(schedules.getByRole('link', { name: 'DANA', exact: true })).toHaveCount(0)
  await page.goto(`/merchants/${merchant.id}?tab=settlement#settlement-schedules`)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    schedules.getByRole('button', { name: 'Export CSV', exact: true }).click(),
  ])
  expect(download.suggestedFilename()).toBe('settlement-schedules-demo.csv')
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv).toContain('"DANA"')
  expect(csv).toContain('"DEMO"')
  expect(csv).not.toContain(otherMerchant.id)

  await page.goto(detailUrl)
  await page.getByRole('button', { name: 'Delete schedule', exact: true }).click()
  await dialog.getByRole('button', { name: 'Delete schedule', exact: true }).click()
  await expect(page).toHaveURL(
    new RegExp(`/merchants/${merchant.id}\\?tab=settlement#settlement-schedules$`),
  )
  await page.goto(detailUrl)
  await expect(page.getByText(/not available in this workspace/)).toBeVisible()
  expect(accounting).toEqual([])
})
