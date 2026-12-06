import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const tones = {
  primary: '[--metric-tone:var(--primary)]',
  warning: '[--metric-tone:var(--warning)]',
  info: '[--metric-tone:var(--info)]',
  success: '[--metric-tone:var(--success)]',
}

export const workspaceMetricGrid =
  'grid min-w-0 gap-3 @min-[32rem]:grid-cols-2 @min-[46rem]:grid-cols-3'

/** A metric term and value, intended for use inside a definition list. */
export function WorkspaceMetric({
  label,
  value,
  description,
  icon,
  tone,
}: {
  label: string
  value: string
  description: string
  icon: ReactNode
  tone: keyof typeof tones
}) {
  return (
    <div
      className={cn(
        tones[tone],
        'relative min-w-0 overflow-hidden rounded-[18px] border border-(--metric-tone)/15 bg-card px-[18px] pt-4 pb-[18px] text-card-foreground',
        'bg-[radial-gradient(90%_120%_at_100%_0%,color-mix(in_oklab,var(--metric-tone)_10%,transparent),transparent_60%)]',
        'before:pointer-events-none before:absolute before:inset-x-[18%] before:top-0 before:h-0.5 before:bg-linear-to-r before:from-transparent before:via-(--metric-tone)/65 before:to-transparent',
      )}
    >
      <dt className="flex items-center justify-between gap-3 text-[13px] font-medium text-muted-foreground">
        {label}
        <span
          aria-hidden="true"
          className="grid size-[34px] shrink-0 place-items-center rounded-[11px] border border-(--metric-tone)/20 bg-linear-to-br from-(--metric-tone)/18 to-(--metric-tone)/5 text-(--metric-tone) [&_svg]:size-[18px]"
        >
          {icon}
        </span>
      </dt>
      <dd className="mt-1">
        <p
          className={cn(
            'text-2xl leading-tight font-bold tracking-tight wrap-anywhere tabular-nums sm:text-[28px]',
            tone === 'primary' && 'text-primary',
          )}
        >
          {value}
        </p>
        <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{description}</p>
      </dd>
    </div>
  )
}
