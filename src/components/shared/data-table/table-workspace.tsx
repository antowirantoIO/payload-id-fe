'use client'

import { useTranslations } from 'next-intl'
import type { ComponentProps, ReactNode } from 'react'
import { DataTable } from './index'
import { WorkspaceError } from './workspace-error'
import { WorkspaceFrame } from './workspace-frame'
import { WorkspaceToolbar } from './workspace-toolbar'

export type TableWorkspaceProps<TData, TValue = unknown> = Omit<
  ComponentProps<typeof DataTable<TData, TValue>>,
  | 'toolbar'
  | 'errorContent'
  | 'stickyHeader'
  | 'enableColumnPinning'
  | 'enableColumnResize'
  | 'appearance'
  | 'paginationLabel'
> &
  (
    | {
        toolbar: Omit<
          ComponentProps<typeof WorkspaceToolbar<TData>>,
          'table' | 'density' | 'onDensityChange'
        >
        onDensityChange: ComponentProps<typeof WorkspaceToolbar<TData>>['onDensityChange']
      }
    | {
        toolbar?: never
        onDensityChange?: never
      }
  ) & {
    label: string
    embedded?: boolean
    error?: Omit<ComponentProps<typeof WorkspaceError>, 'pending'>
    loadingLabel?: string
    notice?: ReactNode
    selectionLabel?: string
    bulkBarVariant?: 'default' | 'soft'
  }

/** Controlled composition: domain pages retain data fetching, authorization and mutation rules. */
export function TableWorkspace<TData, TValue = unknown>({
  label,
  embedded,
  toolbar,
  error,
  loadingLabel,
  notice,
  selectionLabel,
  bulkBarVariant,
  onDensityChange,
  density = 'normal',
  summaryBand,
  footerSummary,
  ...tableProps
}: TableWorkspaceProps<TData, TValue>) {
  const t = useTranslations('table')
  const content = (
    <>
      {tableProps.isLoading && loadingLabel && (
        <p role="status" className="border-b px-3 py-2 text-xs text-muted-foreground sm:px-4">
          {loadingLabel}
        </p>
      )}
      <DataTable
        {...tableProps}
        appearance="workspace"
        density={density}
        summaryBand={summaryBand ?? t('recordsCount', { count: tableProps.data.length })}
        footerSummary={
          footerSummary ??
          ((table) => {
            const { pageIndex, pageSize } = table.getState().pagination
            const total = table.getPrePaginationRowModel().rows.length
            return t('recordsRange', {
              start: total ? pageIndex * pageSize + 1 : 0,
              end: Math.min(total, (pageIndex + 1) * pageSize),
              total,
            })
          })
        }
        stickyHeader
        enableColumnPinning
        enableColumnResize
        selectionLabel={selectionLabel}
        bulkBarVariant={bulkBarVariant}
        errorContent={
          error ? <WorkspaceError {...error} pending={tableProps.isFetching} /> : undefined
        }
        toolbar={
          toolbar && onDensityChange
            ? (table) => (
                <WorkspaceToolbar
                  {...toolbar}
                  table={table}
                  density={density}
                  onDensityChange={onDensityChange}
                />
              )
            : undefined
        }
      />
    </>
  )
  return (
    <>
      {notice && (
        <div role="status" aria-live="polite" className="mb-4 text-sm text-muted-foreground">
          {notice}
        </div>
      )}
      {embedded ? content : <WorkspaceFrame label={label}>{content}</WorkspaceFrame>}
    </>
  )
}
