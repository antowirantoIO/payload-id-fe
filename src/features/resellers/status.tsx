'use client'

import { useTranslations } from 'next-intl'
import { SemanticStatus } from '@/components/shared/semantic-status'
import type { Status } from './contracts'

export function ResellerStatus({ status }: { status: Status }) {
  const t = useTranslations('resellers')
  return (
    <SemanticStatus
      label={t(`statuses.${status}`)}
      tone={status === 'ACTIVE' ? 'success' : status === 'PENDING' ? 'warning' : 'danger'}
    />
  )
}
