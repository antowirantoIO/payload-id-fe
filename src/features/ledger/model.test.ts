import { describe, expect, it } from 'vitest'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { ledgerEntrySchema } from './contracts'
import { demoLedgerAccounts, demoLedgerEntries, findDemoJournal } from './fixtures'
import { groupJournals, journalIsBalanced, ledgerCsv, ledgerTotals, searchLedger } from './model'
import { accountError, canDeleteAccount, validateJournal } from './operations'

const profile: WorkspaceProfile = {
  id: 'test-user',
  email: 'test@example.com',
  name: 'Test',
  tenant_id: '00000000-0000-4000-8000-000000000100',
  tenant_type: 'PLATFORM',
  roles: [{ code: 'SUPER_ADMIN' }],
  permissions: ['report.read'],
  merchant_id: undefined,
}

describe('Ledger fixtures and filters', () => {
  it('includes counterpart lines for matching journals without counting them as matches', () => {
    const entries = demoLedgerEntries(profile)
    const [journal] = groupJournals(entries, [entries[0]])
    expect(journal.matched).toBe(1)
    expect(journal.lines).toHaveLength(3)
    expect(journal.debit).toBe(journal.credit)
  })

  it('guards account creation, deletion and exact journal posting', () => {
    const accounts = demoLedgerAccounts()
    const header = accounts.find((account) => account.code === '1100')!
    const debit = accounts.find((account) => account.code === '1101')!
    const credit = accounts.find((account) => account.code === '2101')!
    const custom = { ...debit, id: 'custom-account', code: '1198', is_system: false }
    expect(accountError(custom, accounts)).toBeNull()
    expect(accountError({ ...custom, parent_code: '2100' }, accounts)).toBe('invalidParent')
    expect(accountError({ ...custom, code: '1101' }, accounts)).toBe('duplicateCode')
    expect(canDeleteAccount(header, accounts, [])).toBe(false)
    expect(canDeleteAccount(custom, [...accounts, custom], [])).toBe(true)
    expect(
      canDeleteAccount(
        custom,
        [...accounts, custom],
        [{ ...demoLedgerEntries(profile)[0], ledger_account_id: custom.id }],
      ),
    ).toBe(false)
    const lines = [
      { accountId: debit.id, type: 'DEBIT' as const, amount: '9007199254740993.02' },
      { accountId: credit.id, type: 'CREDIT' as const, amount: '9007199254740993.01' },
    ]
    expect(validateJournal(lines, accounts)).toBe('notBalanced')
    expect(
      validateJournal([lines[0], { ...lines[1], amount: lines[0].amount }], accounts),
    ).toBeNull()
    expect(validateJournal([{ ...lines[0], accountId: header.id }, lines[1]], accounts)).toBe(
      'invalidLines',
    )
  })
  it('matches the Accounting entry DTO and posts balanced double-entry journals', () => {
    const entries = demoLedgerEntries(profile)
    expect(entries).toHaveLength(42)
    expect(new Set(entries.map(({ id }) => id)).size).toBe(42)
    expect(entries.every((entry) => ledgerEntrySchema.safeParse(entry).success)).toBe(true)
    const journalIds = new Set(entries.map((entry) => entry.journal_id))
    expect(journalIds.size).toBe(18)
    for (const id of journalIds) expect(journalIsBalanced(findDemoJournal(profile, id))).toBe(true)
  })

  it('does not resolve another workspace’s journal URL', () => {
    const tenant = { ...profile, roles: [] }
    const entry = demoLedgerEntries(tenant)[0]
    const otherTenant = { ...tenant, tenant_id: '00000000-0000-4000-8000-000000000200' }
    expect(entry.tenant?.id).toBe(tenant.tenant_id)
    expect(findDemoJournal(otherTenant, entry.journal_id)).toEqual([])
    expect(findDemoJournal(tenant, demoLedgerEntries(profile)[0].journal_id)).toEqual([])
    expect(findDemoJournal(tenant, entry.journal_id)).toHaveLength(3)
  })

  it('combines quick date and entry filters, then exports only the matching rows', () => {
    const entries = demoLedgerEntries(profile)
    const rows = applyTableFilter(searchLedger(entries, '1202'), {
      combinator: 'and',
      conditions: [
        {
          id: 'quick-period-posted_at',
          field: 'posted_at',
          operator: 'between',
          value: ['2026-11-28', '2026-11-28'],
        },
        { id: 'quick-entry_type', field: 'entry_type', operator: 'in', value: ['DEBIT'] },
      ],
    })
    expect(rows).toEqual([entries[0]])
    expect(ledgerCsv(rows).split('\r\n')).toHaveLength(2)
    expect(ledgerCsv(rows)).toContain('"250000.00","IDR"')
    expect(ledgerCsv(rows)).not.toContain(entries[1].id)
    expect(ledgerCsv([{ ...entries[0], description: '=1+1' }])).toContain('"\'=1+1"')
  })

  it('checks balance per currency without floating-point rounding', () => {
    const [base] = demoLedgerEntries(profile)
    const debit = { ...base, entry_type: 'DEBIT' as const, amount: '9007199254740993.0100' }
    const credit = { ...base, entry_type: 'CREDIT' as const, amount: '9007199254740993.01' }
    expect(ledgerTotals([debit, credit])).toEqual([
      { currency: 'IDR', debit: debit.amount, credit: credit.amount },
    ])
    expect(journalIsBalanced([debit, credit])).toBe(true)
    expect(journalIsBalanced([debit, { ...credit, currency: 'USD' }])).toBe(false)
    expect(journalIsBalanced([debit, { ...credit, amount: '9007199254740993.02' }])).toBe(false)
  })
})
