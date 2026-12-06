import { z } from 'zod'

export const entryTypes = ['DEBIT', 'CREDIT'] as const
export const referenceTypes = ['TRANSACTION', 'SETTLEMENT', 'WITHDRAWAL', 'ADJUSTMENT'] as const
export const accountTypes = ['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'] as const
export const ledgerAccountSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(accountTypes),
  parent_code: z.string().optional(),
  is_system: z.boolean(),
  is_header: z.boolean(),
})
export type LedgerAccount = z.infer<typeof ledgerAccountSchema>
const reference = z.object({ id: z.uuid(), code: z.string(), name: z.string() })
const date = z.iso.datetime({ offset: true })

export const ledgerEntrySchema = z.object({
  id: z.uuid(),
  journal_id: z.string(),
  tenant: reference.extend({ type: z.string(), status: z.string() }).nullable(),
  merchant: reference.nullish(),
  ledger_account_id: z.uuid(),
  account_code: z.string(),
  account_name: z.string(),
  entry_type: z.enum(entryTypes),
  amount: z.string().regex(/^\d+(\.\d+)?$/),
  currency: z.string().regex(/^[A-Z]{3}$/),
  reference_type: z.string(),
  reference_id: z.uuid(),
  description: z.string().nullish(),
  posted_at: date,
  created_at: date,
  source_href: z.string().optional(),
})

export type LedgerEntry = z.infer<typeof ledgerEntrySchema>
