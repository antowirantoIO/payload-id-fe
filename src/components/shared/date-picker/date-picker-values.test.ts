import { expect, it } from 'vitest'
import { datePickerValue, presetDates } from './date-picker-values'

it('uses UTC day boundaries for all six presets across the turn of a year', () => {
  const now = new Date('2026-01-01T01:30:00+01:00')
  expect(presetDates('today', now)).toEqual(['2026-01-01', '2026-01-01'])
  expect(presetDates('yesterday', now)).toEqual(['2025-12-31', '2025-12-31'])
  expect(presetDates('lastSeven', now)).toEqual(['2025-12-26', '2026-01-01'])
  expect(presetDates('lastThirty', now)).toEqual(['2025-12-03', '2026-01-01'])
  expect(presetDates('thisMonth', now)).toEqual(['2026-01-01', '2026-01-01'])
  expect(presetDates('lastMonth', now)).toEqual(['2025-12-01', '2025-12-31'])
})

it('keeps date-only values and includes the full final minute for timed ranges', () => {
  const values = { start: '2026-11-14', end: '2026-11-14', startTime: '10:44', endTime: '10:44' }
  expect(datePickerValue({ ...values, includeTime: false })).toEqual(['2026-11-14', '2026-11-14'])
  expect(datePickerValue({ ...values, includeTime: true })).toEqual([
    '2026-11-14T10:44',
    '2026-11-14T10:44:59.999',
  ])
  expect(datePickerValue({ ...values, includeTime: true, end: undefined })).toEqual([
    '2026-11-14T10:44',
  ])
  expect(datePickerValue({ ...values, includeTime: true, endTime: '10:43' })).toBeUndefined()
  expect(datePickerValue({ ...values, includeTime: true, endTime: '24:00' })).toBeUndefined()
})
