import type { ReactNode } from 'react'

export type RecordField = [label: string, value: ReactNode]

export function RecordLayout({ children, summary }: { children: ReactNode; summary: ReactNode }) {
  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,0.97fr)]">
      <div className="min-w-0 space-y-4">{children}</div>
      <div className="min-w-0 space-y-4">{summary}</div>
    </div>
  )
}

export function RecordFields({
  fields,
  summary = false,
}: {
  fields: RecordField[]
  summary?: boolean
}) {
  return (
    <dl className={summary ? 'space-y-3' : 'divide-y divide-border/65'}>
      {fields.map(([label, value]) => (
        <div
          key={label}
          className={
            summary
              ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-baseline gap-3 text-xs'
              : 'grid gap-1 py-2.5 text-sm sm:min-h-10 sm:grid-cols-[minmax(0,29%)_minmax(0,1fr)] sm:items-baseline sm:gap-3'
          }
        >
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className={summary ? 'min-w-0 text-right wrap-anywhere' : 'min-w-0 wrap-anywhere'}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function RecordCard({
  title,
  description,
  actions,
  fields,
  children,
}: {
  title: string
  description?: string
  actions?: ReactNode
  fields?: RecordField[]
  children?: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="min-w-0 rounded-[20px] border bg-card text-card-foreground"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="px-5 py-4 sm:px-6">
        {fields && <RecordFields fields={fields} />}
        {children}
      </div>
    </section>
  )
}

export function RecordSummary({
  title,
  context,
  children,
}: {
  title: string
  context?: ReactNode
  children: ReactNode
}) {
  return (
    <aside aria-label={title} className="portal-band min-w-0 overflow-hidden rounded-[20px] border">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 text-xs font-medium">
        <h2>{title}</h2>
        {context && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            {context}
          </span>
        )}
      </div>
      <div className="space-y-4 rounded-t-[14px] bg-card p-5 text-card-foreground">{children}</div>
    </aside>
  )
}

export function RecordSummaryHero({
  label,
  value,
  status,
  description,
  valueAsHeading = false,
}: {
  label: string
  value: ReactNode
  status?: ReactNode
  description?: ReactNode
  valueAsHeading?: boolean
}) {
  const Value = valueAsHeading ? 'h3' : 'p'
  return (
    <div className="border-b pb-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <Value className="min-w-0 text-2xl font-semibold wrap-anywhere tabular-nums">{value}</Value>
        {status}
      </div>
      {description && <p className="text-xs text-muted-foreground wrap-anywhere">{description}</p>}
    </div>
  )
}
