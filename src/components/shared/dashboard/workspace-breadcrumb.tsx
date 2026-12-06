'use client'

import { useTranslations } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import { workspacePageTitle } from '@/lib/workspace/page-title'

export function WorkspaceBreadcrumb({
  trail,
}: { trail?: { href?: string; label: string }[] } = {}) {
  const t = useTranslations('dashboardChrome')
  const pathname = usePathname()
  if (pathname === '/dashboard') return null

  const parentPath = `/${pathname.split('/')[1]}`
  const parent = workspacePageTitle(parentPath)
  const current = workspacePageTitle(pathname)
  const items = trail ?? [
    ...(parent && parent !== current ? [{ href: parentPath, label: t(parent) }] : []),
    ...(current ? [{ label: t(current) }] : []),
  ]
  return (
    <nav
      aria-label={t('breadcrumb')}
      className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
    >
      <Link href="/dashboard" className="hover:text-primary hover:underline">
        {t('home')}
      </Link>
      {items.map(({ href, label }) => (
        <span key={href ?? label} className="contents">
          <span aria-hidden="true">•</span>
          {href ? (
            <Link href={href} className="hover:text-primary hover:underline">
              {label}
            </Link>
          ) : (
            <span aria-current="page" className="min-w-0 wrap-anywhere">
              {label}
            </span>
          )}
        </span>
      ))}
    </nav>
  )
}
