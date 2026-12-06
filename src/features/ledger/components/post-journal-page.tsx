'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { InputField, SelectField } from '@/components/shared/form/fields'
import { RecordCard } from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/i18n/navigation'
import { formatDecimalMoney, sumDecimals } from '@/lib/decimal-money'
import { journalHref, ledgerHref } from '../model'
import type { JournalLine } from '../operations'
import { useLedger } from './ledger-provider'

type FormLine = JournalLine & { key: string }
const validAmount = /^\d{1,18}(\.\d{1,2})?$/

export function PostJournalPage() {
  const t = useTranslations('ledger')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const { accounts, canWrite, ready, postJournal } = useLedger()
  const [memo, setMemo] = useState('')
  const [lines, setLines] = useState<FormLine[]>([
    { key: 'debit', accountId: '', type: 'DEBIT', amount: '' },
    { key: 'credit', accountId: '', type: 'CREDIT', amount: '' },
  ])
  const [error, setError] = useState<string | null>(null)
  const postingAccounts = accounts
    .filter((account) => !account.is_header)
    .sort((a, b) => a.code.localeCompare(b.code))
  const total = (side: JournalLine['type']) =>
    formatDecimalMoney(
      locale,
      'IDR',
      sumDecimals(
        lines
          .filter((line) => line.type === side && validAmount.test(line.amount))
          .map((line) => line.amount),
      ),
    )
  const updateLine = (key: string, patch: Partial<JournalLine>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  return (
    <div className="space-y-4">
      <RecordPageHeader
        title={t('postJournal')}
        list={t('title')}
        href={ledgerHref}
        back={table('backToList')}
      />
      {canWrite ? (
        <RecordCard title={t('manualPosting')} description={t('postingRules')}>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const result = postJournal(memo, lines)
              if (result.error) setError(t(result.error))
              else router.push(journalHref(result.journalId))
            }}
          >
            <InputField
              label={t('memo')}
              required
              maxLength={240}
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
            />
            <ol className="space-y-2">
              {lines.map((line, index) => (
                <li
                  key={line.key}
                  className="grid min-w-0 gap-3 rounded-xl border bg-muted/25 p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"
                >
                  <SelectField
                    label={t('lineAccount', { number: index + 1 })}
                    required
                    placeholder={t('chooseAccount')}
                    value={line.accountId || null}
                    onChange={(accountId) => updateLine(line.key, { accountId })}
                    options={postingAccounts.map(({ id, code, name }) => ({
                      value: id,
                      label: `${code} · ${name}`,
                    }))}
                  />
                  <SelectField<JournalLine['type']>
                    label={t('entryType')}
                    value={line.type}
                    onChange={(type) => updateLine(line.key, { type })}
                    options={(['DEBIT', 'CREDIT'] as const).map((value) => ({
                      value,
                      label: t(`entryTypes.${value}`),
                    }))}
                  />
                  <InputField
                    label={`${t('amount')} (IDR)`}
                    required
                    inputMode="decimal"
                    maxLength={21}
                    value={line.amount}
                    onChange={(event) =>
                      updateLine(line.key, { amount: event.target.value.replace(',', '.') })
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={lines.length <= 2}
                    onClick={() =>
                      setLines((current) => current.filter((item) => item.key !== line.key))
                    }
                  >
                    {t('removeLine')}
                  </Button>
                </li>
              ))}
            </ol>
            <Button
              type="button"
              variant="outline"
              disabled={lines.length >= 20}
              onClick={() =>
                setLines((current) => [
                  ...current,
                  { key: crypto.randomUUID(), accountId: '', type: 'DEBIT', amount: '' },
                ])
              }
            >
              {t('addLine')}
            </Button>
            <dl className="grid gap-2 rounded-xl border p-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">{t('debitTotal')}</dt>
                <dd className="font-semibold wrap-anywhere tabular-nums">{total('DEBIT')}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('creditTotal')}</dt>
                <dd className="font-semibold wrap-anywhere tabular-nums">{total('CREDIT')}</dd>
              </div>
            </dl>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={!ready || lines.some(({ accountId }) => !accountId)}>
              {t('postJournal')}
            </Button>
          </form>
        </RecordCard>
      ) : null}
    </div>
  )
}
