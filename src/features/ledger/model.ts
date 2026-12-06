import { compareDecimals, sumDecimals } from '@/lib/decimal-money'
import type { LedgerEntry } from './contracts'

export const ledgerHref = '/balances/ledger'
export const journalHref = (id: string) => `${ledgerHref}/${encodeURIComponent(id)}`

export type LedgerJournal = {
  id: string
  entry: LedgerEntry
  lines: LedgerEntry[]
  matched: number
  debit: string
  credit: string
}

export function groupJournals(entries: LedgerEntry[], matches: LedgerEntry[]): LedgerJournal[] {
  const groups = new Map<string, LedgerEntry[]>()
  const counts = new Map<string, number>()
  for (const row of matches) counts.set(row.journal_id, (counts.get(row.journal_id) ?? 0) + 1)
  for (const row of entries) {
    if (!counts.has(row.journal_id)) continue
    const lines = groups.get(row.journal_id)
    if (lines) lines.push(row)
    else groups.set(row.journal_id, [row])
  }
  return Array.from(groups, ([id, lines]) => ({
    id,
    entry: lines[0],
    lines,
    matched: counts.get(id) ?? 0,
    ...ledgerTotals(lines)[0],
  }))
}

export function searchLedger(entries: LedgerEntry[], query: string) {
  const terms = query
    .toLowerCase()
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean)
  if (!terms.length) return entries
  return entries.filter((entry) => {
    const fields = [
      entry.journal_id,
      entry.id,
      entry.account_code,
      entry.account_name,
      entry.reference_id,
      entry.merchant?.code,
      entry.merchant?.name,
      entry.tenant?.name,
    ]
    return terms.some((term) => fields.some((field) => field?.toLowerCase().includes(term)))
  })
}

export function ledgerTotals(entries: LedgerEntry[]) {
  const amounts = new Map<string, { DEBIT: string[]; CREDIT: string[] }>()
  for (const entry of entries) {
    const group = amounts.get(entry.currency) ?? { DEBIT: [], CREDIT: [] }
    group[entry.entry_type].push(entry.amount)
    amounts.set(entry.currency, group)
  }
  return Array.from(amounts, ([currency, sides]) => ({
    currency,
    debit: sumDecimals(sides.DEBIT),
    credit: sumDecimals(sides.CREDIT),
  }))
}

export function journalIsBalanced(entries: LedgerEntry[]) {
  return (
    entries.length > 0 &&
    ledgerTotals(entries).every(({ debit, credit }) => compareDecimals(debit, credit) === 0)
  )
}

export function ledgerCsv(entries: LedgerEntry[]) {
  const headers = [
    'entry_id',
    'journal_id',
    'posted_at',
    'tenant_code',
    'merchant_code',
    'account_code',
    'account_name',
    'entry_type',
    'amount',
    'currency',
    'reference_type',
    'reference_id',
    'description',
    'data_source',
  ]
  const rows = entries.map((row) => [
    row.id,
    row.journal_id,
    row.posted_at,
    row.tenant?.code ?? '',
    row.merchant?.code ?? '',
    row.account_code,
    row.account_name,
    row.entry_type,
    row.amount,
    row.currency,
    row.reference_type,
    row.reference_id,
    row.description ?? '',
    'MOCK',
  ])
  return [headers, ...rows]
    .map((row) =>
      row
        .map((value) => {
          const safe =
            /^[\s\uFEFF]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value
          return `"${safe.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
}
