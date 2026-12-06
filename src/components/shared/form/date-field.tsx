'use client'

import { WorkspaceDatePicker } from '@/components/shared/date-picker/workspace-date-picker'

export function DateField({
  label,
  name,
  value,
  onChange,
}: {
  label: string
  name?: string
  value?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="min-w-0">
      <WorkspaceDatePicker
        label={label}
        mode="single"
        time="none"
        value={value ? [value] : undefined}
        onChange={(next) => onChange(next?.[0] ?? '')}
        triggerClassName="h-(--portal-field-height) w-full justify-start rounded-(--portal-field-radius)"
      />
      {name && <input type="hidden" name={name} value={value ?? ''} />}
    </div>
  )
}
