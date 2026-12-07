'use client'

import { Plus, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { Button } from '@/components/ui/button'
import { ExportCsvButton } from './export-csv-button'

type Action = { onClick: () => void; disabled?: boolean }

export function WorkspaceListHeader({
  title,
  description,
  refresh,
  exportCsv,
  create,
  extraActions,
  breadcrumb,
}: {
  title: string
  description?: string
  refresh?: Action
  exportCsv?: Action & { label?: string }
  create?: Action & { label: string }
  extraActions?: ReactNode
  breadcrumb?: { href?: string; label: string }[]
}) {
  const t = useTranslations('table')
  return (
    <WorkspaceHeader
      title={title}
      description={description}
      breadcrumb={breadcrumb}
      actions={
        <>
          {extraActions}
          {refresh && (
            <Button variant="outline" size="toolbar" shape="pill" {...refresh}>
              <RefreshCw aria-hidden="true" />
              {t('refreshData')}
            </Button>
          )}
          {exportCsv && <ExportCsvButton {...exportCsv} />}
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
