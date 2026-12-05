export type DateValues = readonly [start: string, end?: string]

export const datePresets = [
  'today',
  'yesterday',
  'lastSeven',
  'lastThirty',
  'thisMonth',
  'lastMonth',
] as const
export type DatePreset = (typeof datePresets)[number]

export function utcDay(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function presetDates(preset: DatePreset, now: Date): [string, string] {
  const end = new Date(now)
  if (preset === 'yesterday') end.setUTCDate(end.getUTCDate() - 1)
  if (preset === 'lastMonth') end.setUTCDate(0)
  const start = new Date(end)
  if (preset === 'thisMonth' || preset === 'lastMonth') start.setUTCDate(1)
  if (preset === 'lastSeven') start.setUTCDate(start.getUTCDate() - 6)
  if (preset === 'lastThirty') start.setUTCDate(start.getUTCDate() - 29)
  return [utcDay(start), utcDay(end)]
}

export function datePickerValue({
  start,
  end,
  startTime,
  endTime,
  includeTime,
}: {
  start: string
  end?: string
  startTime: string
  endTime: string
  includeTime: boolean
}): DateValues | undefined {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/
  if (!start || (includeTime && (!time.test(startTime) || (end && !time.test(endTime))))) return
  const from = includeTime ? `${start}T${startTime}` : start
  if (!end) return [from]
  // An end minute includes every event in that minute, even with subsecond precision.
  const to = includeTime ? `${end}T${endTime}:59.999` : end
  if (from > to) return
  return [from, to]
}
