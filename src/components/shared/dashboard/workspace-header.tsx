import type { ReactNode } from 'react'
import { WorkspaceBreadcrumb } from './workspace-breadcrumb'

export function WorkspaceHeader({
  title,
  description,
  actions,
  breadcrumb,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  breadcrumb?: { href?: string; label: string }[]
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pb-1">
      <div className="min-w-0">
        <WorkspaceBreadcrumb trail={breadcrumb} />
        <h1 className="mt-1.5 font-heading text-[19px] leading-[25px] font-semibold tracking-normal wrap-anywhere">
          {title}
        </h1>
        {description && <div className="mt-0.5 text-sm text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
