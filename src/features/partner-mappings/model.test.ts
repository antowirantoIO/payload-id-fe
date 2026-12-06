import { expect, it } from 'vitest'
import { conflicts, exceedsMaximum, type Mapping, parseMappings } from './model'

const row: Mapping = {
  id: 'mapping-1',
  provider_id: 'provider-1',
  channel_id: 'channel-1',
  code: 'DEMO',
  status: 'INACTIVE',
  archived: false,
  updated_at: '2026-12-05T00:00:00Z',
}

it('permits only one current mapping per provider and channel, including on restore', () => {
  expect(conflicts([row], row)).toBe(false)
  expect(conflicts([row], { ...row, id: 'mapping-2', archived: true })).toBe(true)
  expect(conflicts([{ ...row, archived: true }], { ...row, id: 'mapping-2' })).toBe(false)
  expect(conflicts([row], { ...row, id: 'mapping-2', channel_id: 'channel-2' })).toBe(false)
})

it('compares limits exactly and rejects malformed stored records', () => {
  expect(exceedsMaximum('9007199254740993.01', '9007199254740993.00')).toBe(true)
  expect(exceedsMaximum('01.10', '1.1')).toBe(false)
  expect(exceedsMaximum(undefined, '1')).toBe(false)
  expect(parseMappings([row])).toEqual([row])
  expect(parseMappings([{ ...row, expiry: -1 }])).toBeUndefined()
})
