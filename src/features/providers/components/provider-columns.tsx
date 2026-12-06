'use client'

import type { ColumnDef } from '@tanstack/react-table'
import type { useTranslations } from 'next-intl'
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header'
import { selectColumn } from '@/components/shared/data-table/select-column'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { healthTone, type Provider, providerHost, statusTone } from '../lib/model'

export function buildProviderColumns(
  t: ReturnType<typeof useTranslations<'providers'>>,
): ColumnDef<Provider>[] {
  const fields = ['code', 'name', 'base_url', 'status', 'health_status', 'updated_at'] as const
  const labels = {
    code: t('code'),
    name: t('name'),
    base_url: t('baseUrl'),
    status: t('status'),
    health_status: t('health'),
    updated_at: t('updatedAt'),
  }
  return [
    selectColumn<Provider>({
      pageLabel: t('selectPage'),
      rowLabel: (row) => t('selectRow', { code: row.code }),
    }),
    ...fields.map((key): ColumnDef<Provider> => ({
      accessorKey: key,
      size: key === 'base_url' ? 250 : 180,
      meta: { label: labels[key] },
      header: ({ column }) => <DataTableColumnHeader column={column} title={labels[key]} />,
      cell: ({ row }) =>
        key === 'code' ? (
          <RecordDetailLink href={`/partners/providers/${encodeURIComponent(row.original.id)}`}>
            {row.original.code}
          </RecordDetailLink>
        ) : key === 'status' ? (
          <SemanticStatus
            label={t(
              row.original.status === 'ACTIVE'
                ? 'active'
                : row.original.status === 'MAINTENANCE'
                  ? 'maintenance'
                  : 'inactive',
            )}
            tone={statusTone(row.original.status)}
          />
        ) : key === 'health_status' ? (
          <SemanticStatus
            label={t(
              row.original.health_status === 'HEALTHY'
                ? 'healthy'
                : row.original.health_status === 'DEGRADED'
                  ? 'degraded'
                  : row.original.health_status === 'DOWN'
                    ? 'unavailable'
                    : 'untested',
            )}
            tone={healthTone(row.original.health_status)}
          />
        ) : (
          <span className="whitespace-nowrap text-sm">
            {key === 'base_url' ? providerHost(row.original.base_url) : row.original[key]}
          </span>
        ),
    })),
  ]
}
