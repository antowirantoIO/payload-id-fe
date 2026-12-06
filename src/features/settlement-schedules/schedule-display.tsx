'use client'

import { useTranslations } from 'next-intl'
import { StatusBadge } from '@/components/ui/status-badge'

export function ScheduleStatus({ active }: { active: boolean }) {
  const t = useTranslations('settlementSchedules')
  const code = active ? 'active' : 'inactive'
  return (
    <StatusBadge
      code={code}
      label={t(code)}
      color={active ? 'var(--chart-2)' : 'var(--muted-foreground)'}
    />
  )
}

export function dateFormatter(locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  })
}
