'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { CalendarPlus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { ExportCsvButton } from '@/components/shared/data-table/export-csv-button'
import { RecordTable } from '@/components/shared/data-table/record-table'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/lib/download'
import { channelCodes, type ScheduleConfig, scheduleCsv, scheduleHref } from './model'
import { useSchedules } from './provider'
import { dateFormatter, ScheduleStatus } from './schedule-display'
import { ScheduleForm } from './schedule-form'

export function MerchantSchedules() {
  const t = useTranslations('settlementSchedules')
  const date = dateFormatter(useLocale())
  const { records, merchant, canWrite, ready } = useSchedules()
  const [creating, setCreating] = useState(false)
  const section = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (window.location.hash === '#settlement-schedules') section.current?.scrollIntoView()
  }, [])

  const rows = Array.from(records.values(), ({ config }) => config)
  const columns: ColumnDef<ScheduleConfig>[] = [
    {
      accessorKey: 'channel_code',
      header: t('channel'),
      cell: ({ row: { original } }) => (
        <RecordDetailLink href={scheduleHref(merchant.id, original.id)}>
          {original.channel_code}
        </RecordDetailLink>
      ),
    },
    { accessorKey: 'settlement_type', header: t('type') },
    {
      accessorKey: 'settlement_mode',
      header: t('mode'),
      cell: ({ row }) => t(`modes.${row.original.settlement_mode}`),
    },
    {
      id: 'status',
      accessorFn: (row) => row.is_active,
      header: t('status'),
      cell: ({ row }) => <ScheduleStatus active={row.original.is_active} />,
    },
    {
      accessorKey: 'updated_at',
      header: t('updated'),
      cell: ({ row }) => date.format(new Date(row.original.updated_at)),
    },
  ]

  return (
    <div id="settlement-schedules" ref={section} className="min-w-0 scroll-mt-20">
      <RecordTable
        title={t('title')}
        description={t('description')}
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        sortBy="updated_at"
        isLoading={!ready}
        emptyMessage={t('empty')}
        actions={
          <div className="flex flex-wrap gap-2">
            {canWrite && (
              <Button
                size="toolbar"
                disabled={!ready || rows.length >= channelCodes.length}
                onClick={() => setCreating(true)}
              >
                <CalendarPlus aria-hidden="true" />
                {t('create')}
              </Button>
            )}
            <ExportCsvButton
              disabled={!ready || !rows.length}
              onClick={() => downloadFile(scheduleCsv(rows), 'settlement-schedules-demo.csv')}
            />
          </div>
        }
      />
      {creating && <ScheduleForm onClose={() => setCreating(false)} />}
    </div>
  )
}
