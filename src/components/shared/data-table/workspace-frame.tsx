import type { ReactNode } from 'react'

export function WorkspaceFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="min-w-0">
      {children}
    </section>
  )
}
