import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function WorkspacePanel({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-(--portal-panel-radius) border bg-card p-5 text-card-foreground sm:p-6',
        className,
      )}
      {...props}
    />
  )
}
