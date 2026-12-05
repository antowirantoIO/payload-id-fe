'use client'

import { Download, Plus, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { Button } from '@/components/ui/button'

type Action = { onClick: () => void; disabled?: boolean }

export function WorkspaceListHeader({
  title,
  description,
  refresh,
  exportCsv,
  create,
}: {
  title: string
  description?: string
  refresh?: Action
  exportCsv: Action
  create?: Action & { label: string }
}) {
  const t = useTranslations('table')
  return (
    <WorkspaceHeader
      title={title}
      description={description}
      actions={
        <>
          {refresh && (
            <Button variant="outline" size="toolbar" shape="pill" {...refresh}>
              <RefreshCw aria-hidden="true" />
              {t('refreshData')}
            </Button>
          )}
          <Button variant="positive" size="toolbar" shape="pill" {...exportCsv}>
            <Download aria-hidden="true" />
            {t('exportCsv')}
          </Button>
          {create && (
            <Button size="toolbar" shape="pill" onClick={create.onClick} disabled={create.disabled}>
              <Plus aria-hidden="true" />
              {create.label}
            </Button>
          )}
        </>
      }
    />
  )
}
