'use client'

import { useLocale, useTranslations } from 'next-intl'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { Link } from '@/i18n/navigation'
import { formatDecimalMoney } from '@/lib/decimal-money'
import type { LedgerEntry } from '../contracts'
import { journalIsBalanced, ledgerHref, ledgerTotals } from '../model'
import { ledgerDateFormatter, LedgerEntryType, referenceTypeLabel } from './ledger-display'
import { useLedger } from './ledger-provider'

export function JournalPage({ journalId }: { journalId: string }) {
  const t = useTranslations('ledger')
  const table = useTranslations('table')
  const locale = useLocale()
  const { entries, ready } = useLedger()
  const lines = entries.filter((line) => line.journal_id === journalId)
  const entry = lines[0]
  if (!entry)
    return (
      <RecordPageHeader
        title={t(!ready && journalId.startsWith('MAN-') ? 'loading' : 'missing')}
        list={t('title')}
        href={ledgerHref}
        back={table('backToList')}
      />
    )
  const date = ledgerDateFormatter(locale)
  const balanced = journalIsBalanced(lines)
  const totals = ledgerTotals(lines)
  const id = (value: string) => <span className="font-mono text-xs">{value}</span>

  return (
    <div className="min-w-0 space-y-6">
      <RecordPageHeader
        title={t('journalDetail')}
        reference={entry.journal_id}
        list={t('title')}
        href={ledgerHref}
        back={table('backToList')}
      />
      <RecordLayout
        summary={
          <RecordSummary title={t('journalSummary')}>
            <RecordSummaryHero
              label={t('journal')}
              value={entry.journal_id}
              status={
                <SemanticStatus
                  tone={balanced ? 'success' : 'danger'}
                  label={t(balanced ? 'balanced' : 'unbalanced')}
                />
              }
            />
            {totals.map(({ currency, debit, credit }) => (
              <RecordFields
                key={currency}
                summary
                fields={[
                  [t('debitTotal'), formatDecimalMoney(locale, currency, debit)],
                  [t('creditTotal'), formatDecimalMoney(locale, currency, credit)],
                ]}
              />
            ))}
          </RecordSummary>
        }
      >
        <RecordCard
          title={t('journalInfo')}
          fields={[
            [t('journal'), id(entry.journal_id)],
            [
              t('tenant'),
              entry.tenant ? `${entry.tenant.name} (${entry.tenant.code})` : t('absent'),
            ],
            [
              t('merchant'),
              entry.merchant ? `${entry.merchant.name} (${entry.merchant.code})` : t('absent'),
            ],
            [t('referenceType'), referenceTypeLabel(t, entry.reference_type)],
            [
              t('referenceId'),
              entry.source_href ? (
                <Link href={entry.source_href} className="font-medium text-primary hover:underline">
                  {t('openTransaction')} · {id(entry.reference_id)}
                </Link>
              ) : (
                id(entry.reference_id)
              ),
            ],
            [t('postedAt'), <time dateTime={entry.posted_at}>{date(entry.posted_at)}</time>],
          ]}
        />
      </RecordLayout>
      <RecordCard title={t('journalEntries')}>
        <ol className="space-y-2.5">
          {lines.map((line) => (
            <li key={line.id}>
              <details className="rounded-xl border bg-muted/25">
                <summary className="cursor-pointer rounded-xl p-3 text-sm focus-visible:outline-2 focus-visible:outline-ring sm:p-4">
                  <span className="ml-1 font-semibold wrap-anywhere">
                    {line.account_code} · {line.account_name}
                  </span>
                  <span className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <LedgerEntryType type={line.entry_type} />
                    <span className="font-medium wrap-anywhere tabular-nums">
                      {formatDecimalMoney(locale, line.currency, line.amount)}
                    </span>
                  </span>
                </summary>
                <div className="border-t px-3 py-1 sm:px-4">
                  {line.description && (
                    <p className="pt-2 text-sm wrap-anywhere">{line.description}</p>
                  )}
                  <RecordFields
                    fields={[
                      [t('entryId'), id(line.id)],
                      [t('accountId'), id(line.ledger_account_id)],
                      [
                        t('createdAt'),
                        <time dateTime={line.created_at}>{date(line.created_at)}</time>,
                      ],
                    ]}
                  />
                </div>
              </details>
            </li>
          ))}
        </ol>
      </RecordCard>
    </div>
  )
}
