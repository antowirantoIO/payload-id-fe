import { compareDecimals, sumDecimals } from '@/lib/decimal-money'
import type { LedgerAccount, LedgerEntry } from './contracts'

export type AccountDraft = Pick<
  LedgerAccount,
  'code' | 'name' | 'type' | 'parent_code' | 'is_header'
>
export type JournalLine = { accountId: string; type: LedgerEntry['entry_type']; amount: string }

export function accountError(
  draft: AccountDraft,
  accounts: LedgerAccount[],
  existing?: LedgerAccount,
) {
  if (!/^[A-Z0-9-]{2,20}$/.test(draft.code) || !draft.name.trim() || draft.name.length > 100)
    return 'invalidAccount'
  if (accounts.some((account) => account.code === draft.code && account.id !== existing?.id))
    return 'duplicateCode'
  if (draft.parent_code) {
    const parent = accounts.find((account) => account.code === draft.parent_code)
    if (!parent?.is_header || parent.parent_code || parent.type !== draft.type || draft.is_header)
      return 'invalidParent'
  }
  if (
    existing &&
    (existing.code !== draft.code ||
      existing.type !== draft.type ||
      existing.is_header !== draft.is_header ||
      existing.parent_code !== draft.parent_code)
  )
    return 'invalidAccount'
  return null
}

export function canDeleteAccount(
  account: LedgerAccount,
  accounts: LedgerAccount[],
  entries: LedgerEntry[],
) {
  return (
    !account.is_system &&
    !accounts.some((item) => item.parent_code === account.code) &&
    !entries.some((entry) => entry.ledger_account_id === account.id)
  )
}

export function validateJournal(lines: JournalLine[], accounts: LedgerAccount[]) {
  if (
    lines.length < 2 ||
    lines.length > 20 ||
    new Set(lines.map((line) => line.accountId)).size < 2 ||
    lines.some(
      ({ accountId, amount }) =>
        !accounts.some((account) => account.id === accountId && !account.is_header) ||
        !/^\d{1,18}(\.\d{1,2})?$/.test(amount) ||
        compareDecimals(amount, '0') <= 0,
    )
  )
    return 'invalidLines'
  const debit = sumDecimals(
    lines.filter((line) => line.type === 'DEBIT').map((line) => line.amount),
  )
  const credit = sumDecimals(
    lines.filter((line) => line.type === 'CREDIT').map((line) => line.amount),
  )
  return compareDecimals(debit, credit) === 0 ? null : 'notBalanced'
}
