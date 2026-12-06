import { useTranslations } from 'next-intl'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { type LedgerEntry, referenceTypes } from '../contracts'

export function ledgerDateFormatter(locale: string) {
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  return (value: string) => formatter.format(new Date(value))
}

export function LedgerEntryType({ type }: { type: LedgerEntry['entry_type'] }) {
  const t = useTranslations('ledger')
  return (
    <SemanticStatus tone={type === 'DEBIT' ? 'info' : 'success'} label={t(`entryTypes.${type}`)} />
  )
}

export function referenceTypeLabel(t: ReturnType<typeof useTranslations<'ledger'>>, type: string) {
  const known = referenceTypes.find((value) => value === type)
  return known ? t(`referenceTypes.${known}`) : type
}
