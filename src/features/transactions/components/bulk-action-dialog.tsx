'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Transaction } from '../contracts'

export type BulkAction = 'callback' | 'resync' | 'copy'
export interface BulkRequest {
  action: BulkAction
  rows: Transaction[]
}

export function BulkActionDialog({
  request,
  onClose,
}: {
  request: BulkRequest
  onClose: () => void
}) {
  const t = useTranslations('transactions')
  const [complete, setComplete] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const title = t(
    request.action === 'callback'
      ? 'bulkCallback'
      : request.action === 'resync'
        ? 'bulkResync'
        : 'bulkCopy',
  )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t(request.action === 'copy' ? 'bulkCopyDescription' : 'bulkUnavailableDescription')}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm font-medium">{t('bulkSelected', { count: request.rows.length })}</p>
        <TableWorkspace
          label={title}
          summaryBand={false}
          showPagination={false}
          data={request.rows}
          getRowId={(row) => row.id}
          columns={[
            {
              accessorKey: 'platform_reference_id',
              header: t('reference'),
              size: 240,
              enableSorting: false,
              cell: ({ row }) => (
                <span className="font-mono">{row.original.platform_reference_id}</span>
              ),
            },
            {
              accessorKey: 'status',
              header: t('status'),
              enableSorting: false,
              cell: ({ row }) => t(row.original.status),
            },
          ]}
        />
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {copyError
            ? t('copyFailed')
            : complete
              ? t('bulkCopied')
              : t(request.action === 'copy' ? 'bulkCopyHint' : 'bulkEligibilityHint')}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t(complete ? 'bulkClose' : 'cancel')}
          </Button>
          {!complete && request.action === 'copy' && (
            <Button
              onClick={async () => {
                if (request.action === 'copy') {
                  try {
                    await navigator.clipboard.writeText(
                      request.rows.map((row) => row.platform_reference_id).join('\n'),
                    )
                    setCopyError(false)
                    setComplete(true)
                  } catch {
                    setCopyError(true)
                  }
                }
              }}
            >
              {t('bulkCopy')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
