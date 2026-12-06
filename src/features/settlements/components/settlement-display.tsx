'use client'

import { useTranslations } from 'next-intl'
import { StatusBadge } from '@/components/ui/status-badge'
import type { SettlementStatus } from '../contracts'

const colors = {
  PENDING: 'var(--chart-4)',
  PENDING_APPROVAL: 'var(--chart-4)',
  APPROVED: 'var(--primary)',
  PROCESSING: 'var(--primary)',
  COMPLETED: 'var(--chart-2)',
  FAILED: 'var(--destructive)',
  CANCELLED: 'var(--muted-foreground)',
} satisfies Record<SettlementStatus, string>

export function SettlementStatusBadge({ status }: { status: SettlementStatus }) {
  const t = useTranslations('settlements')
  return <StatusBadge code={status} label={t(`statuses.${status}`)} color={colors[status]} />
}

export function settlementDate(locale: string, dateOnly = false) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(dateOnly ? {} : { timeStyle: 'short' }),
    timeZone: 'UTC',
  }).format
}
