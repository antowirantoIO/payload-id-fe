'use client'

import { useTranslations } from 'next-intl'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { WorkspacePanel } from '@/components/shared/dashboard/workspace-panel'
import { buttonVariants } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'

export function MerchantNotFound() {
  const t = useTranslations('merchants')
  return (
    <div className="space-y-4">
      <WorkspaceHeader title={t('notFound')} />
      <WorkspacePanel className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('notFoundDescription')}</p>
        <Link
          href="/merchants"
          className={buttonVariants({ variant: 'secondary', size: 'toolbar' })}
        >
          {t('backToMerchants')}
        </Link>
      </WorkspacePanel>
    </div>
  )
}
