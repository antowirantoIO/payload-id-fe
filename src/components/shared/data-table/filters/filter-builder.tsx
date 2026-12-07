'use client'

import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import { FilterIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { FilterConditionRow } from './filter-condition-row'
import type { FieldConfig, FilterGroup } from './lib/types'
import { OPERATORS_BY_TYPE } from './lib/types'

interface FilterBuilderProps {
  value: FilterGroup
  onChange: (next: FilterGroup) => void
  fieldsConfig: ReadonlyArray<FieldConfig>
  triggerLabel?: string
  workspace?: boolean
}

let conditionIdCounter = 0
function newConditionId() {
  conditionIdCounter += 1
  return `c${conditionIdCounter}`
}

export function FilterBuilder({
  value,
  onChange,
  fieldsConfig,
  triggerLabel,
  workspace,
}: FilterBuilderProps) {
  const t = useTranslations('table')
  const count = value.conditions.length
  const hasFilters = count > 0

  function addCondition() {
    const first = fieldsConfig[0]
    if (!first) return
    onChange({
      ...value,
      conditions: [
        ...value.conditions,
        {
          id: newConditionId(),
          field: first.id,
          operator: OPERATORS_BY_TYPE[first.type][0],
          value: null,
        },
      ],
    })
  }

  function removeCondition(idx: number) {
    onChange({ ...value, conditions: value.conditions.filter((_, i) => i !== idx) })
  }

  function updateCondition(idx: number, next: (typeof value.conditions)[number]) {
    onChange({
      ...value,
      conditions: value.conditions.map((c, i) => (i === idx ? next : c)),
    })
  }

  function clearAll() {
    onChange({ combinator: value.combinator, conditions: [] })
  }

  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        render={
          <Button
            variant="outline"
            size={workspace ? 'toolbar' : 'sm'}
            shape={workspace ? 'pill' : 'standard'}
            aria-label={triggerLabel ?? t('filters')}
            className={cn(
              'gap-1.5',
              workspace ? 'h-[38px] px-3 font-normal' : 'h-9 text-xs font-medium',
              hasFilters && 'border-primary/40 bg-primary/5 text-foreground',
            )}
          >
            <FilterIcon className="size-3.5" />
            {triggerLabel ?? t('filters')}
            {hasFilters && (
              <span
                aria-hidden="true"
                className="bg-primary text-primary-foreground ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-medium tabular-nums"
              >
                {count}
              </span>
            )}
          </Button>
        }
      />
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner side="bottom" align="start" sideOffset={8} className="z-40">
          <PopoverPrimitive.Popup
            className={cn(
              'bg-popover text-popover-foreground border-border/60 @container relative z-40 flex max-h-[min(85dvh,var(--available-height))] w-[720px] max-w-[calc(100vw-1rem)] flex-col overflow-y-auto overscroll-contain rounded-xl border shadow-2xl outline-none',
              'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.98] data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
            )}
          >
            {/* Header */}
            <div className="border-border/60 flex shrink-0 items-start justify-between gap-2 border-b px-3 py-2 sm:gap-4 sm:px-5 sm:py-4">
              <div className="flex items-start gap-3">
                <div className="bg-primary/10 text-primary ring-primary/15 flex size-8 shrink-0 items-center justify-center rounded-lg ring-1">
                  <SlidersHorizontalIcon className="size-4" />
                </div>
                <div className="space-y-0.5">
                  <PopoverPrimitive.Title className="text-sm font-semibold leading-none tracking-tight">
                    {t('moreFiltersLabel')}
                  </PopoverPrimitive.Title>
                  <p className="text-muted-foreground text-xs">{t('filterDescription')}</p>
                </div>
              </div>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-muted-foreground hover:text-destructive shrink-0 text-xs font-medium underline-offset-2 transition-colors hover:underline"
                >
                  {t('clearAll')}
                </button>
              )}
            </div>

            {/* Body */}
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              {!hasFilters ? (
                <div className="px-3 py-4 sm:px-5">
                  <div className="space-y-1 rounded-lg border border-dashed bg-muted/30 px-3 py-3 text-center">
                    <p className="text-foreground text-sm font-medium">{t('noConditions')}</p>
                    <p className="text-muted-foreground text-xs">{t('addConditionHint')}</p>
                  </div>
                </div>
              ) : (
                <div className="px-3 py-3 sm:px-5 sm:py-4">
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{t('match')}</span>
                    <Select
                      value={value.combinator}
                      onValueChange={(v) => {
                        if (v === 'and' || v === 'or') onChange({ ...value, combinator: v })
                      }}
                    >
                      <SelectTrigger
                        aria-label={t('match')}
                        size="sm"
                        className="h-7 w-[80px] text-xs font-medium"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="and">{t('matchAll')}</SelectItem>
                        <SelectItem value="or">{t('matchAny')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <span className="text-muted-foreground">{t('following')}</span>
                  </div>

                  <div className="space-y-2">
                    {value.conditions.map((c, idx) => (
                      <div key={c.id} className="min-w-0">
                        {idx > 0 && (
                          <div className="text-muted-foreground mb-1.5 pl-2.5 text-xs font-medium">
                            {t(value.combinator).toLowerCase()}
                          </div>
                        )}
                        <div className="rounded-lg border border-border/60 bg-muted/30 p-2">
                          <FilterConditionRow
                            condition={c}
                            fieldsConfig={fieldsConfig}
                            onChange={(next) => updateCondition(idx, next)}
                            onRemove={() => removeCondition(idx)}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-surface/50 border-border/60 flex shrink-0 items-center justify-between gap-2 border-t px-3 py-2 sm:px-5 sm:py-3">
              <Button
                variant="outline"
                size="sm"
                onClick={addCondition}
                className="text-foreground h-8 gap-1.5 text-xs font-medium"
              >
                <PlusIcon className="size-3.5" />
                {t('addCondition')}
              </Button>
              <PopoverPrimitive.Close
                render={<Button size="sm" className="h-8 px-4 text-xs font-medium" />}
              >
                {t('done')}
              </PopoverPrimitive.Close>
            </div>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
