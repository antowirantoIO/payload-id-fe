import { ArrowLeftIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { buttonVariants } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'

export function RecordDetailLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-7 items-center font-mono text-xs text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {children}
    </Link>
  )
}

export function RecordPageHeader({
  title,
  reference,
  description,
  breadcrumbLabel,
  list,
  href,
  back,
  actions,
}: {
  title: string
  reference?: string
  description?: string
  breadcrumbLabel?: string
  list: string
  href: string
  back: string
  actions?: ReactNode
}) {
  return (
    <WorkspaceHeader
      title={title}
      description={reference ? <span className="wrap-anywhere">{reference}</span> : description}
      breadcrumb={[{ href, label: list }, { label: breadcrumbLabel ?? title }]}
      actions={
        <>
          {actions}
          <Link href={href} className={buttonVariants({ variant: 'secondary', size: 'toolbar' })}>
            <ArrowLeftIcon aria-hidden="true" />
            {back}
          </Link>
        </>
      }
    />
  )
}
