'use client'

import { useTranslations } from 'next-intl'
import { StatusBadge } from '@/components/ui/status-badge'
import type { Batch } from './model'

export function BatchStatus({ status }: { status: Batch['status'] }) {
  const t = useTranslations('reconBatches.statuses')
  const colors = {
    PENDING: 'var(--chart-4)',
    PROCESSING: 'var(--primary)',
    COMPLETED: 'var(--chart-2)',
    FAILED: 'var(--destructive)',
  }
  return <StatusBadge code={status} label={t(status)} color={colors[status]} />
}

export function reconDateFormat(locale: string, time = false) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(time ? { timeStyle: 'short' } : {}),
    timeZone: 'UTC',
  })
}
