'use client'

import { useTranslations } from 'next-intl'

import { useId } from 'react'
import { WorkspaceDatePicker } from '@/components/shared/date-picker/workspace-date-picker'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { FieldConfig, FilterOperator, FilterValue } from './lib/types'
import { operatorNeedsArrayValue, operatorNeedsRangeValue, operatorNeedsValue } from './lib/types'

interface FilterValueInputProps {
  field: FieldConfig
  operator: FilterOperator
  value: FilterValue
  onChange: (value: FilterValue) => void
}

/**
 * Render value editor sesuai field type & operator. Kalau operator gak butuh
 * value (is_known, is_true, dll.) → return null (caller skip render).
 */
export function FilterValueInput({ field, operator, value, onChange }: FilterValueInputProps) {
  const t = useTranslations('table')
  const id = useId()
  const exactDecimal = field.type === 'number' && field.exactDecimal

  if (!operatorNeedsValue(operator)) return null

  if (field.type === 'date' && operator !== 'last_n_days') {
    const range = operatorNeedsRangeValue(operator)
    const current = Array.isArray(value) ? value : [value]
    return (
      <WorkspaceDatePicker
        label={field.label}
        mode={range ? 'range' : 'single'}
        time={field.includeTime ? 'optional' : 'none'}
        value={
          current[0] ? [String(current[0]), current[1] ? String(current[1]) : undefined] : undefined
        }
        onChange={(next) =>
          onChange(range ? (next?.[1] ? [next[0], next[1]] : []) : (next?.[0] ?? ''))
        }
      />
    )
  }

  // Range — `between`
  if (operatorNeedsRangeValue(operator)) {
    const v = Array.isArray(value) ? (value as [string, string]) : ['', '']
    return (
      <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <Input
          type={exactDecimal ? 'text' : 'number'}
          inputMode={exactDecimal ? 'decimal' : undefined}
          aria-label={t('rangeStart', {
            field: field.label,
            timezone: field.includeTime ? ' (UTC)' : '',
          })}
          value={String(v[0] ?? '')}
          onChange={(e) => onChange([e.target.value, v[1] ?? ''])}
          className="h-9 min-w-0 text-xs"
          placeholder={t('start')}
        />
        <span className="text-muted-foreground text-xs">—</span>
        <Input
          type={exactDecimal ? 'text' : 'number'}
          inputMode={exactDecimal ? 'decimal' : undefined}
          aria-label={t('rangeEnd', {
            field: field.label,
            timezone: field.includeTime ? ' (UTC)' : '',
          })}
          value={String(v[1] ?? '')}
          onChange={(e) => onChange([v[0] ?? '', e.target.value])}
          className="h-9 min-w-0 text-xs"
          placeholder={t('end')}
        />
      </div>
    )
  }

  // Array — in / not_in / has_any / has_all
  if (operatorNeedsArrayValue(operator)) {
    if (field.type === 'enum') {
      const selected = Array.isArray(value) ? (value as string[]) : []
      return (
        <div className="flex flex-wrap gap-1">
          {field.options.map((opt) => {
            const checked = selected.includes(opt.value)
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChange(
                    checked ? selected.filter((s) => s !== opt.value) : [...selected, opt.value],
                  )
                }
                className={`rounded-md border px-2 py-1 text-xs font-medium transition-[color,background-color,border-color] duration-150 ${
                  checked
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-border bg-background text-muted-foreground hover:border-border hover:bg-muted/40'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      )
    }

    // tags / generic — comma-separated input
    const arr = Array.isArray(value) ? (value as string[]) : []
    return (
      <Input
        value={arr.join(', ')}
        onChange={(e) =>
          onChange(
            e.target.value
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          )
        }
        className="h-8 w-48 text-xs"
        placeholder={t('valuesPlaceholder')}
      />
    )
  }

  // Boolean toggle (technically only is_true / is_false handled above; fallback)
  if (field.type === 'boolean') {
    return (
      <Switch id={id} checked={Boolean(value)} onCheckedChange={(checked) => onChange(checked)} />
    )
  }

  // last_n_days — number
  if (operator === 'last_n_days') {
    return (
      <div className="flex items-center gap-1">
        <Input
          type="number"
          min={1}
          value={String(value ?? '')}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-8 w-20 text-xs"
        />
        <span className="text-muted-foreground text-xs">{t('days')}</span>
      </div>
    )
  }

  // Number single
  if (field.type === 'number') {
    return (
      <Input
        type={exactDecimal ? 'text' : 'number'}
        inputMode={exactDecimal ? 'decimal' : undefined}
        value={String(value ?? '')}
        onChange={(e) =>
          onChange(
            e.target.value === '' ? null : exactDecimal ? e.target.value : Number(e.target.value),
          )
        }
        className="h-8 w-32 text-xs"
      />
    )
  }

  // Text default
  return (
    <Input
      value={String(value ?? '')}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 w-48 text-xs"
      placeholder={t('value')}
    />
  )
}
