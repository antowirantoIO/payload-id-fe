'use client'

import { type ComponentProps, useId } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export function InputField({
  label,
  id,
  ...props
}: ComponentProps<typeof Input> & { label: string }) {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input id={fieldId} {...props} />
    </div>
  )
}

export function TextareaField({
  label,
  id,
  ...props
}: ComponentProps<typeof Textarea> & { label: string }) {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Textarea id={fieldId} {...props} />
    </div>
  )
}

export function CheckboxField({
  label,
  ...props
}: ComponentProps<typeof Checkbox> & { label: string }) {
  const id = useId()
  return (
    <Label>
      <Checkbox id={id} aria-labelledby={`${id}-label`} {...props} />
      <span id={`${id}-label`}>{label}</span>
    </Label>
  )
}

type Option<T extends string> = { value: T; label: string; disabled?: boolean }

export function SelectField<T extends string>({
  label,
  options,
  placeholder,
  onChange,
  id,
  ...props
}: {
  label: string
  options: readonly Option<T>[]
  placeholder?: string
  id?: string
  name?: string
  value?: T | null
  defaultValue?: T | null
  disabled?: boolean
  required?: boolean
  onChange?: (value: T) => void
}) {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={fieldId} id={`${fieldId}-label`}>
        {label}
      </Label>
      <Select<T>
        items={options}
        onValueChange={(next) => {
          if (next !== null) onChange?.(next)
        }}
        {...props}
      >
        <SelectTrigger id={fieldId} aria-labelledby={`${fieldId}-label`} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(({ value, label, disabled }) => (
            <SelectItem key={value} value={value} disabled={disabled}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
