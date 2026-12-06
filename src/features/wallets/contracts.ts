import { z } from 'zod'

const reference = z.object({ id: z.uuid(), code: z.string(), name: z.string() })
const decimal = z.string().regex(/^-?\d+(\.\d+)?$/)
const timestamp = z.iso.datetime({ offset: true })
export const walletStatuses = ['ACTIVE', 'FROZEN', 'CLOSED'] as const
export const walletSchema = z.object({
  id: z.uuid(),
  merchant: reference.nullable(),
  tenant: reference.nullable(),
  balance: decimal,
  hold_balance: decimal,
  available_balance: decimal,
  currency: z.string().regex(/^[A-Z]{3}$/),
  status: z.enum(walletStatuses),
  last_mutation_at: timestamp.nullish(),
  created_at: timestamp,
  updated_at: timestamp,
})

export const mutationSchema = z.object({
  id: z.uuid(),
  wallet_id: z.uuid(),
  merchant: reference.nullable(),
  mutation_type: z.string(),
  direction: z.string(),
  amount: decimal,
  balance_before: decimal,
  balance_after: decimal,
  hold_before: decimal,
  hold_after: decimal,
  status_before: z.enum(walletStatuses).optional(),
  status_after: z.enum(walletStatuses).optional(),
  reference_type: z.string(),
  reference_id: z.string(),
  description: z.string().nullish(),
  created_at: timestamp,
})

export type Wallet = z.infer<typeof walletSchema>
export type WalletMutation = z.infer<typeof mutationSchema>
