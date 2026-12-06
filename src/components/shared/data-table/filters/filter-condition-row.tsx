'use client'

import { TrashIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FilterValueInput } from './filter-value-input'
import { FieldTypeIcon } from './icons'
import type { FieldConfig, FilterCondition } from './lib/types'
import { OPERATORS_BY_TYPE } from './lib/types'

interface FilterConditionRowProps {
  condition: FilterCondition
  fieldsConfig: ReadonlyArray<FieldConfig>
  onChange: (next: FilterCondition) => void
  onRemove: () => void
}

export function FilterConditionRow({
  condition,
  fieldsConfig,
  onChange,
  onRemove,
}: FilterConditionRowProps) {
  const t = useTranslations('table')
  const field = fieldsConfig.find((f) => f.id === condition.field) ?? fieldsConfig[0]
  if (!field) return null

  const operators = OPERATORS_BY_TYPE[field.type]

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-1.5 @min-[580px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.55fr)_auto] @min-[580px]:items-center">
      <Select
        value={field.id}
        onValueChange={(value) => {
          const next = fieldsConfig.find((f) => f.id === value)
          if (!next) return
          // Reset operator ke default field baru (pertama dari list)
          const nextOp = OPERATORS_BY_TYPE[next.type][0]
          onChange({
            ...condition,
            field: next.id,
            operator: nextOp,
            value: null,
          })
        }}
      >
        <SelectTrigger aria-label={t('filterField')} size="sm" className="w-full text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {fieldsConfig.map((f) => (
            <SelectItem key={f.id} value={f.id}>
              <span className="flex items-center gap-2">
                <FieldTypeIcon type={f.type} className="text-muted-foreground size-3.5" />
                {f.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={condition.operator}
        onValueChange={(value) =>
          onChange({
            ...condition,
            operator: value as FilterCondition['operator'],
            value: null,
          })
        }
      >
        <SelectTrigger aria-label={t('filterOperator')} size="sm" className="w-full text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {operators.map((op) => (
            <SelectItem key={op} value={op}>
              {t(`operators.${op}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="col-span-full min-w-0 empty:hidden @min-[580px]:col-span-1 @min-[580px]:col-start-3 @min-[580px]:row-start-1 [&>input]:w-full">
        <FilterValueInput
          field={field}
          operator={condition.operator}
          value={condition.value}
          onChange={(value) => onChange({ ...condition, value })}
        />
      </div>

      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onRemove}
        className="text-muted-foreground hover:text-destructive col-start-3 row-start-1 size-8 @min-[580px]:col-start-4"
        aria-label={t('removeCondition')}
      >
        <TrashIcon className="size-3.5" />
      </Button>
    </div>
  )
}
