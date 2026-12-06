# Shared form controls

Use `InputField`, `TextareaField`, `SelectField`, and `CheckboxField` from `src/components/shared/form/fields.tsx` for standard labeled controls. They use the same `Input`, `Textarea`, `Select`, `Checkbox`, and `Label` primitives as existing forms. Use a primitive directly for custom compositions such as password visibility, inline table controls, and searchable pickers. Form layout and domain validation stay with each feature.

Use `DateField` for a single calendar date and `WorkspaceDatePicker` for ranges. Both use UTC calendar dates; a date-only field submits `YYYY-MM-DD` without a timezone or time conversion. File upload and time-only fields use the shared `Input` with `type="file"` or `type="time"` to preserve browser behavior. Hidden inputs used for form serialization are not visual controls.
