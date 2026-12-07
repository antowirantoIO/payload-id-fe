'use client'

import type { Table } from '@tanstack/react-table'
import { RotateCcwIcon, SearchIcon, XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { DataTableViewOptions } from '@/components/shared/data-table'
import {
  type FieldConfig,
  FilterBuilder,
  FilterChips,
  type FilterGroup,
} from '@/components/shared/data-table/filters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PeriodFilter } from './period-filter'

export type RecordScope = 'current' | 'archived'

export function WorkspaceToolbar<TData>({
  table,
  search,
  onSearch,
  filter,
  onFilter,
  sort,
  onSort,
  density,
  onDensityChange,
  scope,
  onReset,
  fields: configuredFields,
  quickFields,
  sortOptions,
  searchLabel,
  searchPlaceholder,
  searchMaxLength,
  enableMultiValuePaste = true,
  advancedFilters = true,
  extraFilters,
  extraFiltersActive,
}: {
  table: Table<TData>
  search: string
  onSearch: (value: string) => void
  filter: FilterGroup
  onFilter: (value: FilterGroup) => void
  sort?: string
  onSort?: (value: string) => void
  density: 'compact' | 'normal' | 'comfortable'
  onDensityChange: (value: 'compact' | 'normal' | 'comfortable') => void
  scope?: {
    value: RecordScope
    onChange: (value: RecordScope) => void
  }
  onReset: () => void
  fields: FieldConfig[]
  quickFields: string[]
  sortOptions?: { value: string; label: string }[]
  searchLabel?: string
  searchPlaceholder?: string
  searchMaxLength?: number
  enableMultiValuePaste?: boolean
  advancedFilters?: boolean
  extraFilters?: ReactNode
  extraFiltersActive?: boolean
}) {
  const t = useTranslations('table')
  const fields = configuredFields.map((field) => {
    if (field.type !== 'date') return field
    if (field.id === 'created_at') return { ...field, label: t('createdDate') }
    if (field.id === 'paid_at') return { ...field, label: t('paidDate') }
    return field
  })
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 gap-2.5">
        <div
          data-slot="workspace-search-tools"
          className="flex min-w-0 items-center gap-1.5 sm:gap-2"
        >
          <div className="relative min-w-0 flex-1 @min-[640px]:mr-auto @min-[640px]:max-w-md">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={searchLabel ?? t('search')}
              placeholder={searchPlaceholder ?? t('searchPlaceholder')}
              value={search}
              maxLength={searchMaxLength}
              onChange={(event) => onSearch(event.target.value)}
              onPaste={
                enableMultiValuePaste
                  ? (event) => {
                      const text = event.clipboardData.getData('text')
                      if (/[\n;]/.test(text)) {
                        event.preventDefault()
                        const { selectionStart, selectionEnd } = event.currentTarget
                        onSearch(
                          search.slice(0, selectionStart ?? search.length) +
                            text.replace(/[\n;]+/g, ', ') +
                            search.slice(selectionEnd ?? search.length),
                        )
                      }
                    }
                  : undefined
              }
              className="h-[38px] rounded-full bg-card pr-8 pl-8 text-sm"
            />
            {search && (
              <Button
                variant="ghost"
                size="icon-xs"
                shape="pill"
                aria-label={t('clearSearch')}
                onClick={() => onSearch('')}
                className="absolute inset-y-0 right-1 my-auto"
              >
                <XIcon aria-hidden="true" />
              </Button>
            )}
          </div>
          {sortOptions && (
            <Select
              value={sort}
              onValueChange={(value) => {
                if (value) onSort?.(value)
              }}
            >
              <SelectTrigger
                aria-label={t('sort')}
                className="h-[38px] w-[6.75rem] shrink-0 rounded-full bg-card text-xs sm:w-36 sm:text-sm"
              >
                <SelectValue className="min-w-0 truncate">
                  {sortOptions.find((option) => option.value === sort)?.label ?? t('customSort')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {sort === 'custom' && <SelectItem value="custom">{t('customSort')}</SelectItem>}
                {sortOptions.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <DataTableViewOptions
            table={table}
            density={density}
            onDensityChange={onDensityChange}
            enableColumnPinning
            workspace
          />
        </div>
        <fieldset
          aria-label={t('filters')}
          className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-t border-border/60 pt-2.5"
        >
          <div
            data-slot="workspace-quick-filters"
            className="grid w-full min-w-0 grid-cols-2 gap-1.5 @min-[480px]:flex @min-[480px]:w-auto @min-[480px]:flex-wrap @min-[480px]:items-center sm:gap-2"
          >
            {scope && (
              <Select<RecordScope>
                value={scope.value}
                onValueChange={(value) => {
                  if (value) scope.onChange(value)
                }}
              >
                <SelectTrigger
                  aria-label={t('recordScope')}
                  className="h-[38px] w-full max-w-full rounded-full bg-card text-sm @min-[480px]:w-auto"
                >
                  <SelectValue>
                    {scope.value === 'current' ? t('currentRecords') : t('archivedRecords')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">{t('currentRecords')}</SelectItem>
                  <SelectItem value="archived">{t('archivedRecords')}</SelectItem>
                </SelectContent>
              </Select>
            )}
            {fields
              .filter(
                ({ id, type }) =>
                  type === 'date' &&
                  (id === 'created_at' || id === 'paid_at' || quickFields.includes(id)),
              )
              .map(({ id, label }) => (
                <PeriodFilter
                  key={id}
                  field={id}
                  label={label}
                  filter={filter}
                  onFilter={onFilter}
                />
              ))}
            {quickFields.map((field) => {
              const config = fields.find((item) => item.id === field)
              if (config?.type !== 'enum') return null
              const current = filter.conditions.find((item) => item.id === `quick-${field}`)
              const value = Array.isArray(current?.value) ? String(current.value[0]) : 'all'
              return (
                <Select
                  key={field}
                  value={value}
                  onValueChange={(next) => {
                    if (!next) return
                    const conditions = filter.conditions.filter(
                      (item) => item.id !== `quick-${field}`,
                    )
                    onFilter({
                      ...filter,
                      conditions:
                        next === 'all'
                          ? conditions
                          : [
                              ...conditions,
                              { id: `quick-${field}`, field, operator: 'in', value: [next] },
                            ],
                    })
                  }}
                >
                  <SelectTrigger
                    aria-label={config.label}
                    className="h-[38px] w-full max-w-full rounded-full bg-card text-sm @min-[480px]:w-auto"
                  >
                    <SelectValue>
                      {value === 'all'
                        ? config.label
                        : config.options.find((item) => item.value === value)?.label}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('all')}</SelectItem>
                    {config.options.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            })}
          </div>
          <div
            data-slot="workspace-filter-actions"
            className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2"
          >
            {extraFilters}
            {advancedFilters && (
              <FilterBuilder
                value={{
                  ...filter,
                  conditions: filter.conditions.filter((item) => !item.id.startsWith('quick-')),
                }}
                onChange={(next) =>
                  onFilter({
                    ...next,
                    conditions: [
                      ...filter.conditions.filter((item) => item.id.startsWith('quick-')),
                      ...next.conditions,
                    ],
                  })
                }
                fieldsConfig={fields}
                triggerLabel={t('moreFiltersLabel')}
                workspace
              />
            )}
            {(filter.conditions.length > 0 ||
              search ||
              scope?.value === 'archived' ||
              extraFiltersActive) && (
              <Button
                variant="ghost"
                size="toolbar"
                shape="pill"
                className="h-[38px] text-muted-foreground"
                onClick={onReset}
              >
                <RotateCcwIcon aria-hidden="true" /> {t('reset')}
              </Button>
            )}
          </div>
        </fieldset>
      </div>
      {filter.conditions.length > 0 && (
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg bg-muted/45 px-2.5 py-2">
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            {t('activeFilters')}
          </span>
          <FilterChips value={filter} onChange={onFilter} fieldsConfig={fields} />
        </div>
      )}
    </div>
  )
}
