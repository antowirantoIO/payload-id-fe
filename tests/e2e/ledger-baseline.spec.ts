import { expect, type Page, test } from '@playwright/test'
import { mockMerchantApi } from './merchant-fixtures'

async function expectToolbarLayout(page: Page, wide: boolean) {
  const searchTools = page.locator('[data-slot="workspace-search-tools"]')
  const filters = page.locator('[data-slot="workspace-quick-filters"]')
  const actions = page.locator('[data-slot="workspace-filter-actions"]')
  const advanced = actions.getByRole('button', { name: 'Advanced filters', exact: true })
  const search = searchTools.getByRole('textbox', { name: /^Search/ })
  const sort = searchTools.getByRole('combobox', { name: 'Sort by', exact: true })
  const view = searchTools.getByRole('button', { name: 'View', exact: true })
  const fontFamily = await page
    .locator('body')
    .evaluate((body) => getComputedStyle(body).fontFamily)
  expect(fontFamily).toMatch(/inter/i)
  for (const control of [
    search,
    sort,
    view,
    filters.getByRole('combobox', { name: 'Status', exact: true }),
    filters.getByRole('button', { name: /^Created date:/ }),
    advanced,
  ]) {
    await expect(control).toHaveCSS('font-family', fontFamily)
    await expect(control).toHaveCSS('font-size', '13px')
    await expect(control).toHaveCSS('font-weight', '400')
  }
  const box = (locator: typeof search) =>
    locator.evaluate((node) => node.getBoundingClientRect().toJSON())
  const [input, sortButton, viewButton, filterRow, actionRow] = await Promise.all([
    box(search),
    box(sort),
    box(view),
    box(filters),
    box(actions),
  ])
  expect(Math.abs(input.top - sortButton.top)).toBeLessThan(1)
  expect(Math.abs(input.top - viewButton.top)).toBeLessThan(1)
  expect(input.right).toBeLessThan(sortButton.left)
  expect(sortButton.right).toBeLessThan(viewButton.left)
  expect(filterRow.top).toBeGreaterThan(input.bottom)
  expect(Math.abs(input.left - filterRow.left)).toBeLessThan(1)
  if (wide) expect(actionRow.left).toBeGreaterThan(filterRow.right)
  if (page.viewportSize()!.width <= 390) expect(actionRow.top).toBeGreaterThan(filterRow.bottom)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
}

test('ledger surfaces stay consistent across themes and viewport sizes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  const loginCard = page.getByRole('main').getByRole('region')
  await expect(loginCard).toBeVisible()
  await expect(loginCard.getByText('Secure account access', { exact: true })).toBeVisible()
  await expect(page.locator('.portal-canvas')).toHaveCount(0)
  const brandPanel = page.locator('[data-slot="login-brand-panel"]')
  await expect(brandPanel).toBeVisible()
  await page.screenshot({ path: 'test-results/ledger-login.png', fullPage: true })
  await page.setViewportSize({ width: 320, height: 740 })
  await expect(brandPanel).toBeHidden()
  const password = page.getByLabel('Password', { exact: true })
  await password.focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Show password', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide password', exact: true }).click()
  await expect(password).toHaveAttribute('type', 'password')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(loginCard).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.screenshot({ path: 'test-results/ledger-login-mobile.png', fullPage: true })
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
  await expect(
    page.getByRole('heading', { name: 'Backoffice overview', exact: true }),
  ).toBeVisible()
  await expect(page.locator('aside').first()).toHaveCSS('width', '260px')
  const navbar = page.getByRole('banner').locator('> div')
  await expect(navbar).toHaveCSS('height', '65px')
  await expect(navbar).toHaveCSS('border-radius', '16px')
  await page.screenshot({ path: 'test-results/ledger-overview.png', fullPage: true })
  await page.getByRole('button', { name: 'Quick search', exact: true }).click()
  const search = page.getByRole('dialog', { name: 'Quick search' })
  await search.getByRole('textbox', { name: 'Quick search' }).fill('Transactions')
  await search.getByRole('link', { name: 'Transactions', exact: true }).click()
  await expect(page).toHaveURL(/\/payments\/transactions$/)
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await expect(page.locator('tbody tr').first()).toHaveCSS('height', '46px')
  const appFont = await page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily)
  await expect(page.locator('tbody a').first()).toHaveCSS('font-family', appFont)
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  const firstCell = page.locator('tbody tr').first().locator('td').nth(1)
  // Resolve the intended token independently of the cell, then check its rendered opacity.
  const cardColor = await page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.backgroundColor = 'var(--card)'
    document.body.append(probe)
    const color = getComputedStyle(probe).backgroundColor
    probe.remove()
    return color
  })
  await expect(firstCell).toHaveCSS('background-color', cardColor)
  expect(cardColor).toMatch(/^rgb\(/)
  expect(
    await firstCell.evaluate((cell) => {
      let node: Element | null = cell
      while (node) {
        if (Number(getComputedStyle(node).opacity) !== 1) return false
        node = node.parentElement
      }
      return true
    }),
  ).toBe(true)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: 'test-results/ledger-transactions-dark.png', fullPage: true })
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  const heading = page.getByRole('heading', { name: 'Payment transactions', exact: true })
  for (const width of [1440, 1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(heading).toHaveCSS('font-size', '19px')
    await expectToolbarLayout(page, width === 1440)
    await page.screenshot({ path: `test-results/ledger-transactions-${width}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('tbody a').first().click()
  await expect(page.getByRole('heading', { name: 'Transaction Detail', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/ledger-transaction-detail.png' })
})

test('all six menu lists use the transaction workspace pattern', async ({ page }) => {
  test.setTimeout(60_000)
  await mockMerchantApi(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('admin@payload.local')
  await page.getByLabel('Password', { exact: true }).fill('Admin12345!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 })
  for (const route of [
    '/payments/transactions',
    '/payouts/transactions',
    '/merchants',
    '/partners/providers',
    '/partners/channels',
    '/partners/routing',
  ]) {
    await test.step(route, async () => {
      await page.goto(route)
      const firstRow = page.getByRole('main').locator('tbody tr[data-state]').first()
      await expect(firstRow).toBeVisible()
      await expect(firstRow).toHaveCSS('height', '46px')
      const main = page.getByRole('main')
      await expect(main.getByRole('textbox', { name: /^Search/ })).toBeVisible()
      await expect(main.getByRole('combobox', { name: 'Status', exact: true })).toBeVisible()
      await expect(main.getByRole('button', { name: 'View', exact: true })).toBeVisible()
      await expect(main.getByRole('button', { name: 'Export CSV', exact: true })).toBeVisible()
      await expect(main.getByRole('combobox', { name: 'Sort by', exact: true })).toBeVisible()
      await expect(main.getByRole('navigation', { name: 'Pagination', exact: true })).toBeVisible()
      await expect(
        main.getByRole('button', { name: 'Created date: All dates', exact: true }),
      ).toBeVisible()
      await expect(
        main.getByRole('status').filter({ hasText: /Showing 1–\d+ of \d+/ }),
      ).toBeVisible()
      await expect(main.getByRole('tablist')).toHaveCount(0)
      await expect(main.getByRole('button', { name: /^(Multi-search|Saved views)$/ })).toHaveCount(
        0,
      )
      await expectToolbarLayout(page, true)
      await page.setViewportSize({ width: 390, height: 844 })
      await expectToolbarLayout(page, false)
      await page.setViewportSize({ width: 1440, height: 1000 })
    })
  }
})
