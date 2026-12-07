import type { Reseller } from './contracts'

export function resellerCsv(rows: Reseller[]) {
  return [
    ['Code', 'Name', 'Status', 'Tier', 'Created at'],
    ...rows.map(({ code, name, status, tier, created_at }) => [
      code,
      name,
      status,
      tier,
      created_at,
    ]),
  ]
    .map((row) =>
      row
        .map((value) => {
          const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value
          return `"${safe.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
}

export const detailTabs = ['overview', 'merchants', 'channels'] as const
export function resellerTab(value: unknown, canViewMerchants: boolean) {
  return (
    detailTabs.find((tab) => tab === value && (tab !== 'merchants' || canViewMerchants)) ??
    'overview'
  )
}
