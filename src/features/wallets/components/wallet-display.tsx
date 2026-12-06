import { useTranslations } from 'next-intl'
import { SemanticStatus, type StatusTone } from '@/components/shared/semantic-status'
import type { Wallet } from '../contracts'

const tones: Record<Wallet['status'], StatusTone> = {
  ACTIVE: 'success',
  FROZEN: 'warning',
  CLOSED: 'neutral',
}

export function WalletStatus({ status }: { status: Wallet['status'] }) {
  const t = useTranslations('wallets')
  return <SemanticStatus label={t(`statuses.${status}`)} tone={tones[status]} />
}

export function walletDateFormatter(locale: string) {
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  return (value: string) => formatter.format(new Date(value))
}
