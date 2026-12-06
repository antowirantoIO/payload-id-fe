import type { Locator, Page } from '@playwright/test'

export async function chooseOption(page: Page, field: Locator, label: string | RegExp) {
  await field.click()
  await page.getByRole('option', { name: label, exact: typeof label === 'string' }).click()
}

export async function chooseDate(page: Page, label: string, date: string) {
  const day = new Date(`${date}T12:00:00Z`)
  const year = String(day.getUTCFullYear())
  const month = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(day)
  await page.getByRole('button', { name: new RegExp(`^${label}:`) }).click()
  const picker = page.getByRole('dialog', { name: label, exact: true })
  await picker.getByRole('button', { name: 'Year', exact: true }).click()
  await picker
    .getByRole('group', { name: 'Year', exact: true })
    .getByRole('button', { name: year, exact: true })
    .click()
  await picker.getByRole('button', { name: 'Month', exact: true }).click()
  await picker
    .getByRole('group', { name: 'Month', exact: true })
    .getByRole('button', { name: month, exact: true })
    .click()
  await picker
    .getByRole('button', {
      name: new RegExp(`${month} ${day.getUTCDate()}(?:st|nd|rd|th), ${year}`),
    })
    .click()
  await picker.getByRole('button', { name: 'Apply', exact: true }).click()
}
