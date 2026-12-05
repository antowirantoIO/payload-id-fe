'use client'

import { MenuIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { LocaleSwitcher } from '@/components/shared/locale-switcher'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { Button } from '@/components/ui/button'
import { usePathname } from '@/i18n/navigation'
import { type WorkspaceProfile, workspaceFor } from '@/lib/auth/workspace'
import { workspacePageTitle } from '@/lib/workspace/page-title'
import { MobileSidebar } from './sidebar'
import { UserMenu } from './user-menu'

type TopbarProps = { email: string; name?: string | null; profile?: WorkspaceProfile }

function MobileNavigation(props: TopbarProps) {
  const t = useTranslations('dashboardChrome')
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-11 md:hidden"
        onClick={() => setOpen(true)}
        aria-label={t('openMenu')}
      >
        <MenuIcon className="size-4" />
      </Button>
      <MobileSidebar {...props} open={open} onOpenChange={setOpen} />
    </>
  )
}

export function Topbar({ email, name, profile }: TopbarProps) {
  const t = useTranslations('dashboardChrome')
  const workspaceLabels = useTranslations('operationalDashboard')
  const pathname = usePathname()
  const title = workspacePageTitle(pathname)
  const workspace = profile ? workspaceFor(profile) : undefined
  return (
    <header className="sticky top-0 z-30 px-4 pt-3 lg:px-[23px]">
      <div className="flex h-[65px] items-center justify-between gap-2 rounded-lg bg-card px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          <MobileNavigation key={pathname} email={email} name={name} profile={profile} />
          <div className="truncate text-sm font-semibold md:hidden">{title ? t(title) : ''}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <LocaleSwitcher />
          <div className="mx-0.5 hidden sm:block">
            <ThemeToggle />
          </div>
          <UserMenu
            email={email}
            name={name}
            workspaceLabel={workspace ? workspaceLabels(`workspace_${workspace}`) : undefined}
          />
        </div>
      </div>
    </header>
  )
}
