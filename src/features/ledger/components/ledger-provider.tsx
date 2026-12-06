'use client'

import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { z } from 'zod'
import {
  type LedgerAccount,
  type LedgerEntry,
  ledgerAccountSchema,
  ledgerEntrySchema,
} from '../contracts'
import {
  type AccountDraft,
  accountError,
  canDeleteAccount,
  type JournalLine,
  validateJournal,
} from '../operations'

const storageSchema = z.object({
  accounts: z.array(ledgerAccountSchema),
  entries: z.array(ledgerEntrySchema),
})
type Changes = z.infer<typeof storageSchema>

function useLedgerState({
  baseAccounts,
  baseEntries,
  canWrite,
  scope,
  tenant,
}: {
  baseAccounts: LedgerAccount[]
  baseEntries: LedgerEntry[]
  canWrite: boolean
  scope: string
  tenant: NonNullable<LedgerEntry['tenant']>
}) {
  const key = `ledger-local-v1:${scope}`
  const [changes, setChanges] = useState<Changes | null>(null)
  useEffect(() => {
    let data: Changes = { accounts: [], entries: [] }
    if (canWrite) {
      try {
        const saved = storageSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'))
        if (saved.success)
          data = {
            accounts: saved.data.accounts.filter((account) => !account.is_system),
            entries: saved.data.entries
              .filter(
                (entry) => entry.tenant?.id === tenant.id && entry.journal_id.startsWith('MAN-'),
              )
              .map((entry) => ({ ...entry, source_href: undefined })),
          }
      } catch {
        /* Storage is optional. */
      }
    }
    setChanges(data)
  }, [key, canWrite, tenant.id])

  const accounts = [...baseAccounts, ...(changes?.accounts ?? [])]
  const entries = [...(changes?.entries ?? []), ...baseEntries]
  function commit(next: Changes) {
    setChanges(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Keep changes in memory. */
    }
  }

  return {
    accounts,
    entries,
    canWrite,
    ready: changes !== null,
    saveAccount(draft: AccountDraft, id?: string) {
      if (!canWrite || !changes) return 'forbidden' as const
      const existing = changes.accounts.find((account) => account.id === id)
      if (id && !existing) return 'forbidden' as const
      const error = accountError(draft, accounts, existing)
      if (error) return error
      const account = {
        ...draft,
        name: draft.name.trim(),
        id: existing?.id ?? crypto.randomUUID(),
        is_system: false,
      }
      commit({
        ...changes,
        accounts: [...changes.accounts.filter((item) => item.id !== account.id), account],
      })
      return null
    },
    deleteAccount(account: LedgerAccount) {
      if (!canWrite || !changes || !canDeleteAccount(account, accounts, entries)) return false
      commit({ ...changes, accounts: changes.accounts.filter((item) => item.id !== account.id) })
      return true
    },
    postJournal(description: string, lines: JournalLine[]) {
      if (!canWrite || !changes) return { error: 'forbidden' } as const
      if (!description.trim() || description.length > 240) return { error: 'invalidMemo' } as const
      const error = validateJournal(lines, accounts)
      if (error) return { error } as const
      const referenceId = crypto.randomUUID()
      const journalId = `MAN-${referenceId.toUpperCase()}`
      const now = new Date().toISOString()
      const postings = lines.map((line): LedgerEntry => {
        const account = accounts.find((item) => item.id === line.accountId)!
        return {
          id: crypto.randomUUID(),
          journal_id: journalId,
          tenant,
          ledger_account_id: account.id,
          account_code: account.code,
          account_name: account.name,
          entry_type: line.type,
          amount: line.amount,
          currency: 'IDR',
          reference_type: 'ADJUSTMENT',
          reference_id: referenceId,
          description: description.trim(),
          posted_at: now,
          created_at: now,
        }
      })
      commit({ ...changes, entries: [...postings, ...changes.entries] })
      return { journalId } as const
    },
  }
}

const Context = createContext<ReturnType<typeof useLedgerState> | null>(null)

export function LedgerProvider({
  children,
  ...props
}: Parameters<typeof useLedgerState>[0] & { children: ReactNode }) {
  const value = useLedgerState(props)
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useLedger() {
  const value = useContext(Context)
  if (!value) throw new Error('LedgerProvider is required')
  return value
}
