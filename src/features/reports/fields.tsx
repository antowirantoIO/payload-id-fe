'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { DateValues } from '@/components/shared/date-picker/date-picker-values'
import { WorkspaceDatePicker } from '@/components/shared/date-picker/workspace-date-picker'
import { SelectField as SharedSelectField } from '@/components/shared/form/fields'
import type { Range } from './model'

export const readRange = (form: FormData): Range => ({
  start_date: String(form.get('start_date') ?? ''),
  end_date: String(form.get('end_date') ?? ''),
})

export function SelectField({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string
  name: string
  options: { value: string; label: string }[]
  value?: string
  onChange?: (value: string) => void
}) {
  return (
    <SharedSelectField
      label={label}
      name={name}
      options={options}
      {...(onChange
        ? { value: value ?? null, onChange }
        : { defaultValue: value ?? options[0]?.value })}
    />
  )
}

export function ReportDateRange({ range }: { range?: Range }) {
  const t = useTranslations('reports')
  const [value, setValue] = useState<DateValues | undefined>(() =>
    range ? [range.start_date, range.end_date] : undefined,
  )
  return (
    <>
      <WorkspaceDatePicker
        label={t('dateRange')}
        value={value}
        onChange={setValue}
        time="none"
        triggerClassName="h-(--portal-field-height) w-full justify-start rounded-(--portal-field-radius)"
      />
      <input type="hidden" name="start_date" value={value?.[0] ?? ''} />
      <input type="hidden" name="end_date" value={value?.[1] ?? ''} />
    </>
  )
}

export function Interval({ value, optional }: { value?: string; optional?: boolean }) {
  const t = useTranslations('reports')
  return (
    <SelectField
      name="interval"
      label={t('interval')}
      value={value}
      options={[
        ...(optional ? [{ value: '', label: t('none') }] : []),
        ...(['daily', 'weekly', 'monthly'] as const).map((interval) => ({
          value: interval,
          label: t(`intervals.${interval}`),
        })),
      ]}
    />
  )
}
