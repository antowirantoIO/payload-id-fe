import type { ReactNode } from 'react'
import { WorkspacePanel } from './dashboard/workspace-panel'

export function FormSection({
  title,
  number,
  children,
}: {
  title: string
  number?: number
  children: ReactNode
}) {
  return (
    <WorkspacePanel>
      <h2 className="mb-5 flex items-center gap-3 text-sm font-semibold">
        {number !== undefined && (
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-xs text-secondary-foreground"
          >
            {number}
          </span>
        )}
        {title}
      </h2>
      <div className="grid min-w-0 gap-x-6 gap-y-5 sm:grid-cols-2">{children}</div>
    </WorkspacePanel>
  )
}
