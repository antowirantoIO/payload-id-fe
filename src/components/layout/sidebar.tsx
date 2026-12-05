'use client'

import { ChevronDownIcon, ChevronsLeftIcon, LogOutIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useLogout } from '@/features/auth/client'
import { Link, usePathname } from '@/i18n/navigation'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { cn } from '@/lib/utils'
import { featureNavigation } from '@/lib/workspace/features'
import { useUIStore } from '@/stores/ui-store'
import { accountInitials } from './account-initials'
import { workspaceIcon } from './workspace-icons'
import { WorkspaceSearch } from './workspace-search'

interface SidebarProps {
  email: string
  name?: string | null
  profile?: WorkspaceProfile
}

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const t = useTranslations('dashboardChrome')
  return (
    <Link
      href="/dashboard"
      aria-label="Payloads"
      className="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-secondary text-base font-bold text-primary">
        P
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[15px] font-semibold text-foreground">Payloads</span>
          <span className="block truncate text-xs text-muted-foreground">{t('portal')}</span>
        </span>
      )}
    </Link>
  )
}

function Navigation({
  collapsed = false,
  onNavigate,
  profile,
}: {
  collapsed?: boolean
  onNavigate?: () => void
  profile?: WorkspaceProfile
}) {
  const t = useTranslations('dashboardChrome')
  const pathname = usePathname()
  const groups = featureNavigation(profile)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const navigationId = useId()
  return (
    <nav
      aria-label={t('featureNavigation')}
      className="flex-1 space-y-4 overflow-y-auto px-3 pt-3 pb-4 [scrollbar-width:thin]"
    >
      {groups.map((group) => (
        <div key={group.label} className="space-y-0.5">
          {!collapsed && group.label !== 'overview' && (
            <div className="mb-2 flex items-center gap-2.5 px-3 text-[11px] leading-4 font-semibold tracking-[0.08em] text-muted-foreground uppercase after:h-px after:flex-1 after:bg-sidebar-border">
              <span>{t(group.label)}</span>
            </div>
          )}
          {group.items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = workspaceIcon(item.key)
            const open = expanded[item.href] ?? Boolean(active)
            const panelId = `${navigationId}-${item.href.replaceAll('/', '-')}`
            if (!collapsed && item.children.length > 0) {
              return (
                <div key={item.href}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setExpanded((previous) => ({ ...previous, [item.href]: !open }))}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2.5 rounded-sm px-3 text-left text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:min-h-[35px]',
                      active
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                        : 'text-sidebar-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1">{t(item.label)}</span>
                    <ChevronDownIcon
                      aria-hidden="true"
                      className={cn('size-3.5 shrink-0 transition-transform', open && 'rotate-180')}
                    />
                  </button>
                  <div id={panelId} hidden={!open} className="ml-4 border-l border-border pl-3">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={onNavigate}
                        aria-current={pathname === child.href ? 'page' : undefined}
                        className={cn(
                          'flex min-h-11 items-center rounded-sm px-2 text-sm leading-5 focus-visible:outline-2 focus-visible:outline-ring md:min-h-9',
                          pathname === child.href
                            ? 'font-semibold text-primary'
                            : 'text-sidebar-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        {t(child.label)}
                      </Link>
                    ))}
                  </div>
                </div>
              )
            }
            const link = (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-label={collapsed ? t(item.label) : undefined}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-2.5 rounded-sm text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:min-h-[35px]',
                  collapsed ? 'justify-center' : 'px-3',
                  active
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                    : 'text-sidebar-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span>{t(item.label)}</span>}
              </Link>
            )
            return collapsed ? (
              <Tooltip key={item.href}>
                <TooltipTrigger render={<span />}>{link}</TooltipTrigger>
                <TooltipContent side="right">{t(item.label)}</TooltipContent>
              </Tooltip>
            ) : (
              <div key={item.href}>{link}</div>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

function Account({ email, name, collapsed = false }: SidebarProps & { collapsed?: boolean }) {
  const t = useTranslations('dashboardChrome')
  const { logout, isPending } = useLogout()
  const initials = accountInitials(name, email)
  return (
    <div className="shrink-0 border-t border-border p-2">
      {!collapsed && (
        <div className="mb-2 flex min-w-0 items-center gap-2 px-2 py-2">
          <Avatar className="size-8">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{name || email}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </div>
      )}
      <Button
        variant="ghost"
        onClick={logout}
        disabled={isPending}
        aria-label={t('logout')}
        className={cn('min-h-11 w-full', collapsed ? 'px-0' : 'justify-start')}
      >
        <LogOutIcon className="size-4" />
        {!collapsed && t('logout')}
      </Button>
    </div>
  )
}

export function Sidebar(props: SidebarProps) {
  const t = useTranslations('dashboardChrome')
  const open = useUIStore((state) => state.sidebar.isOpen)
  const toggle = useUIStore((state) => state.toggleSidebar)
  return (
    <TooltipProvider>
      <aside
        className={cn(
          'sticky top-0 z-20 hidden h-svh shrink-0 flex-col rounded-r-[28px] border border-sidebar-border bg-sidebar/85 text-sidebar-foreground transition-[width] md:flex',
          open ? 'w-[260px]' : 'w-[68px]',
        )}
      >
        <div
          className={cn(
            'mx-3 flex h-[58px] shrink-0 items-center border-b',
            open ? 'px-2' : 'justify-center',
          )}
        >
          <Brand collapsed={!open} />
        </div>
        <div className="px-3 pt-3">
          <WorkspaceSearch profile={props.profile} collapsed={!open} />
        </div>
        <Navigation profile={props.profile} collapsed={!open} />
        <div className="mx-3 shrink-0 border-t px-0 pt-2 pb-3">
          <Button
            variant="ghost"
            onClick={toggle}
            aria-label={t(open ? 'collapseSidebar' : 'expandSidebar')}
            className={cn('h-9 w-full text-muted-foreground', open ? 'justify-start px-3' : 'px-0')}
          >
            <ChevronsLeftIcon className={cn('size-4', !open && 'rotate-180')} />
            {open && t('collapseSidebar')}
          </Button>
        </div>
      </aside>
    </TooltipProvider>
  )
}

interface MobileSidebarProps extends SidebarProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MobileSidebar({ open, onOpenChange, ...props }: MobileSidebarProps) {
  const t = useTranslations('dashboardChrome')
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="flex w-[260px] flex-col gap-0 rounded-r-[28px] bg-sidebar p-0"
        aria-label={t('featureNavigation')}
      >
        <SheetTitle className="sr-only">{t('featureNavigation')}</SheetTitle>
        <div className="mx-3 flex h-[58px] shrink-0 items-center border-b px-2">
          <Brand />
        </div>
        <div className="px-3 pt-3">
          <WorkspaceSearch profile={props.profile} onNavigate={() => onOpenChange(false)} />
        </div>
        <Navigation profile={props.profile} onNavigate={() => onOpenChange(false)} />
        <Account {...props} />
      </SheetContent>
    </Sheet>
  )
}
