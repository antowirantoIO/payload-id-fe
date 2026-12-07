import { expect, it } from 'vitest'
import { merchantDetailTab, merchantDetailTabs } from './detail-tabs'

it('resolves valid merchant deep links and falls back to Overview for unknown tabs', () => {
  for (const tab of merchantDetailTabs) expect(merchantDetailTab(tab)).toBe(tab)
  expect(merchantDetailTab(null)).toBe('overview')
  expect(merchantDetailTab('unknown')).toBe('overview')
})
