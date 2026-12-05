'use client'

import { ArrowUpRightIcon, SearchIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Link } from '@/i18n/navigation'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { cn } from '@/lib/utils'
import { featureNavigation } from '@/lib/workspace/features'

export function WorkspaceSearch({
  profile,
  collapsed = false,
  onNavigate,
}: {
  profile?: WorkspaceProfile
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const t = useTranslations('dashboardChrome')
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const results = featureNavigation(profile)
    .flatMap(({ items }) => items.flatMap((item) => [item, ...item.children]))
    .map(({ href, label }) => ({ href, label: t(label) }))
    .filter(({ label }) => label.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    // Only the desktop instance owns the shortcut. The mobile drawer has its own trigger.
    if (onNavigate) return
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      if (window.innerWidth < 768 || document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onNavigate])

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (!value) setQuery('')
      }}
    >
      <DialogTrigger
        aria-label={t('quickSearch')}
        className={cn(
          'flex min-h-11 w-full items-center gap-2 rounded-sm border bg-card px-2.5 text-left text-sm text-muted-foreground hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring md:min-h-9',
          collapsed && 'justify-center px-0',
        )}
      >
        <SearchIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{t('quickSearch')}…</span>
            {!onNavigate && (
              <kbd className="rounded-[6px] border bg-surface px-1.5 text-[11px]">⌘K</kbd>
            )}
          </>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>{t('quickSearch')}</DialogTitle>
        <Input
          aria-label={t('quickSearch')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="max-h-[50dvh] space-y-1 overflow-y-auto">
          {results.length === 0 && <p className="p-2 text-muted-foreground">{t('noPages')}</p>}
          {results.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-10 items-center justify-between gap-2 rounded-sm px-2.5 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              onClick={() => {
                setOpen(false)
                setQuery('')
                onNavigate?.()
              }}
            >
              {label}
              <ArrowUpRightIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
