import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { makeMerchants } from '../../src/features/merchants/lib/model'
import { mockMerchantApi } from './merchant-fixtures'

function documentOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

function staticRoutes(directory: string, path = ''): string[] {
  const entries = readdirSync(directory, { withFileTypes: true })
  return [
    ...(entries.some((entry) => entry.name === 'page.tsx') ? [path || '/'] : []),
    ...entries.flatMap((entry) => {
      if (!entry.isDirectory() || entry.name.startsWith('[')) return []
      const next = entry.name.startsWith('(') ? path : `${path}/${entry.name}`
      return staticRoutes(join(directory, entry.name), next)
    }),
  ]
}

test('mobile pages contain wide content without scrolling the whole document', async ({ page }) => {
  test.setTimeout(process.env.FULL_MOBILE_AUDIT ? 480_000 : 120_000)
  await mockMerchantApi(page)
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/login', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('main')).toBeVisible()
  await expect
    .poll(() => documentOverflow(page), { message: '/login: horizontal document overflow' })
    .toBeLessThanOrEqual(1)
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 20_000 })

  await test.step('advanced filters fit a short phone viewport', async () => {
    await page.setViewportSize({ width: 320, height: 430 })
    await page.goto('/payments/transactions', { timeout: 25_000 })
    await page.getByRole('button', { name: 'Advanced filters', exact: true }).click()
    const panel = page.getByRole('dialog', { name: 'Advanced filters', exact: true })
    const add = panel.getByRole('button', { name: 'Add condition', exact: true })
    await add.click()
    const reference = 'MOBILE-REFERENCE-'.repeat(12)
    await panel.getByPlaceholder('Value', { exact: true }).fill(reference)
    await add.click()
    await panel.getByRole('combobox', { name: 'Filter field', exact: true }).last().click()
    await page.getByRole('option', { name: 'Amount', exact: true }).click()
    await panel.getByRole('combobox', { name: 'Filter operator', exact: true }).last().click()
    await page.getByRole('option', { name: 'between', exact: true }).click()
    const start = panel.getByRole('spinbutton', { name: 'Amount start', exact: true })
    const end = panel.getByRole('spinbutton', { name: 'Amount end', exact: true })
    await start.fill('1000')
    await end.fill('10000')
    const [startBox, endBox] = await Promise.all([start.boundingBox(), end.boundingBox()])
    expect(startBox?.y).toBe(endBox?.y)
    expect((endBox?.x ?? 320) + (endBox?.width ?? 1)).toBeLessThanOrEqual(320)
    await expect(panel.getByRole('button', { name: 'Done', exact: true })).toBeInViewport()
    await panel.getByRole('button', { name: 'Done', exact: true }).click()
    const chip = page.getByText(reference, { exact: true })
    await expect(chip).toBeVisible()
    const chipBox = await chip.boundingBox()
    expect((chipBox?.x ?? 320) + (chipBox?.width ?? 1)).toBeLessThanOrEqual(320)
    expect(await documentOverflow(page)).toBeLessThanOrEqual(1)
    await page.setViewportSize({ width: 320, height: 740 })
  })

  await test.step('transaction JSON stays within a phone-sized dialog', async () => {
    await page.goto('/payments/transactions/00000000-0000-4000-8000-000000000001', {
      timeout: 25_000,
    })
    await page.getByRole('button', { name: 'Preview JSON', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Preview JSON', exact: true })
    await expect(dialog).toBeInViewport()
    const preview = dialog.locator('pre')
    await expect(preview).toContainText('DEMO-ORDER-00001')
    expect(
      await dialog.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(1)
    await page.keyboard.press('Escape')
  })

  const merchantId = makeMerchants()[0].id
  const routes = [
    ...(process.env.FULL_MOBILE_AUDIT
      ? staticRoutes('src/app/[locale]')
      : [
          '/dashboard',
          '/payments/transactions',
          '/payouts/transactions',
          '/merchants',
          '/merchants/create',
          '/partners/providers',
          '/partners/channels',
          '/partners/routing',
          '/payments/refunds',
        ]),
    `/merchants/${merchantId}`,
    `/merchants/${merchantId}/edit`,
    '/payments/transactions/00000000-0000-4000-8000-000000000001',
    // Login was measured anonymously above. Business Profile is merchant/reseller-only.
  ].filter((route) => route !== '/login' && route !== '/business-profile')
  for (const route of routes) {
    await test.step(route, async () => {
      try {
        const response = await page.goto(route, { timeout: 15_000, waitUntil: 'domcontentloaded' })
        expect.soft(response?.ok(), `${route}: HTTP ${response?.status()}`).toBe(true)
        if (!response?.ok()) return
        expect.soft(page.url(), route).not.toMatch(/\/login$/)
        if (route === '/merchants' || route.startsWith(`/merchants/${merchantId}`)) {
          await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
          if (route === '/merchants') await expect(page.locator('tbody tr').first()).toBeVisible()
        }
        await expect(page.getByRole('main')).toBeVisible()
        const overflow = await documentOverflow(page)
        expect.soft(overflow, `${route}: horizontal document overflow`).toBeLessThanOrEqual(1)
      } catch (error) {
        expect.soft(String(error), route).toBe('')
      }
    })
  }
})
