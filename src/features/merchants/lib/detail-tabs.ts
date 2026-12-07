export const merchantDetailTabs = ['overview', 'settlement', 'integration', 'activity'] as const

export function merchantDetailTab(value: unknown) {
  return merchantDetailTabs.find((tab) => tab === value) ?? 'overview'
}
