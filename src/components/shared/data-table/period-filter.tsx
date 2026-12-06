'use client'

import { WorkspaceDatePicker } from '@/components/shared/date-picker/workspace-date-picker'
import type { FilterGroup } from './filters/lib/types'

export function PeriodFilter({
  field,
  label,
  filter,
  onFilter,
}: {
  field: string
  label: string
  filter: FilterGroup
  onFilter: (filter: FilterGroup) => void
}) {
  const id = `quick-period-${field}`
  const matches = (condition: FilterGroup['conditions'][number]) =>
    condition.id === id || (condition.id === 'quick-period' && condition.field === field)
  const value = filter.conditions.find(matches)?.value

  return (
    <WorkspaceDatePicker
      label={label}
      pill
      compactLabel
      triggerClassName="w-full justify-start @min-[480px]:w-auto"
      value={Array.isArray(value) ? [String(value[0] ?? ''), String(value[1] ?? '')] : undefined}
      onChange={(range) => {
        const conditions = filter.conditions.filter((condition) => !matches(condition))
        if (range?.[1])
          conditions.push({ id, field, operator: 'between', value: [range[0], range[1]] })
        onFilter({ ...filter, conditions })
      }}
    />
  )
}
