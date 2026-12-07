import { z } from 'zod'
import { compareDecimals } from '@/lib/decimal-money'

export const transactionStatuses = [
  'CREATED',
  'PENDING',
  'PAID',
  'EXPIRED',
  'FAILED',
  'SETTLED',
  'REFUND_PENDING',
  'REFUNDED',
  'PARTIAL_REFUNDED',
  'REFUND_FAILED',
  'PROCESSING',
  'SUCCESS',
  'PENDING_APPROVAL',
] as const
const reference = z.object({ id: z.string(), code: z.string(), name: z.string() })
const decimal = z
  .string()
  .max(64)
  .regex(/^-?\d+(\.\d+)?$/)
const timestamp = z.iso.datetime({ offset: true })
export const transactionEnvironments = ['SANDBOX', 'PRODUCTION'] as const
// Matches Payment's TransactionResponse DTO. Decimal amounts stay strings at the boundary.
export const transactionSchema = z.object({
  id: z.uuid(),
  tenant: reference.extend({ type: z.string(), status: z.string() }).nullable(),
  merchant: reference.nullable(),
  provider: reference.nullish(),
  channel: reference.extend({ category: z.string() }).nullish(),
  transaction_type: z.enum(['PAYIN', 'PAYOUT']),
  status: z.enum(transactionStatuses),
  external_id: z.string(),
  platform_reference_id: z.string(),
  channel_code: z.string().nullish(),
  amount: decimal,
  currency: z.string(),
  fee_amount: decimal,
  net_amount: decimal.nullish(),
  description: z.string().nullish(),
  customer_name: z.string().nullish(),
  customer_email: z.string().nullish(),
  payment_code: z.string().nullish(),
  payment_url: z.string().nullish(),
  settlement_status: z.enum(['UNSETTLED', 'SETTLED', 'PARTIAL_SETTLED']),
  expired_at: timestamp.nullish(),
  paid_at: timestamp.nullish(),
  failed_at: timestamp.nullish(),
  failure_code: z.string().nullish(),
  failure_message: z.string().nullish(),
  environment: z.enum(transactionEnvironments),
  created_at: timestamp,
  updated_at: timestamp,
})
export type Transaction = z.infer<typeof transactionSchema>

export const transactionSortFields = [
  'platform_reference_id',
  'external_id',
  'customer_name',
  'customer_email',
  'channel_code',
  'transaction_type',
  'status',
  'settlement_status',
  'environment',
  'amount',
  'fee_amount',
  'net_amount',
  'created_at',
  'paid_at',
  'expired_at',
] as const

const transactionCondition = z.object({
  field: z.enum([
    'platform_reference_id',
    'external_id',
    'customer_name',
    'customer_email',
    'channel_code',
    'transaction_type',
    'status',
    'settlement_status',
    'environment',
    'amount',
    'created_at',
    'paid_at',
    'expired_at',
  ]),
  operator: z.enum([
    'eq',
    'neq',
    'contains',
    'not_contains',
    'starts_with',
    'ends_with',
    'gt',
    'gte',
    'lt',
    'lte',
    'between',
    'before',
    'after',
    'last_n_days',
    'in',
    'not_in',
    'is_known',
    'is_unknown',
  ]),
  values: z.array(z.string().trim().min(1).max(200)).max(30),
})
export const transactionQuerySchema = z.object({
  quick: z.array(transactionCondition).max(10),
  filter: z.object({
    combinator: z.enum(['and', 'or']),
    conditions: z.array(transactionCondition).max(20),
  }),
  sort: z.array(z.object({ field: z.enum(transactionSortFields), desc: z.boolean() })).max(5),
  search_terms: z.array(z.string().trim().min(1).max(200)).max(20),
})

export const structuredTransactionListInput = z
  .object({
    page: z.int().min(1).max(1_000_000),
    per_page: z.int().min(1).max(100),
    channel_code: z.string().trim().min(1).max(100).optional(),
    amount_min: decimal.optional(),
    amount_max: decimal.optional(),
    query: transactionQuerySchema,
  })
  .refine(
    ({ amount_min, amount_max }) =>
      !amount_min || !amount_max || compareDecimals(amount_min, amount_max) <= 0,
  )

export const transactionListInput = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(200).optional(),
    status: z.enum(transactionStatuses).optional(),
    transaction_type: z.enum(['PAYIN', 'PAYOUT']).optional(),
    environment: z.enum(transactionEnvironments).optional(),
    channel_code: z.string().trim().min(1).max(100).optional(),
    start_date: z.iso.datetime().optional(),
    end_date: z.iso.datetime().optional(),
    amount_min: decimal.optional(),
    amount_max: decimal.optional(),
  })
  .refine(
    ({ start_date, end_date }) =>
      !start_date || !end_date || Date.parse(start_date) <= Date.parse(end_date),
  )
  .refine(
    ({ amount_min, amount_max }) =>
      !amount_min || !amount_max || compareDecimals(amount_min, amount_max) <= 0,
  )

export const transactionListSchema = z.object({
  data: z.array(transactionSchema),
  pagination: z.object({
    current_page: z.int().positive(),
    per_page: z.int().positive(),
    total_items: z.int().nonnegative(),
    total_pages: z.int().nonnegative(),
  }),
})

export const transactionDetailSchema = z.object({ data: transactionSchema })
export const transactionHistorySchema = z.object({
  data: z.array(
    z.object({
      id: z.uuid(),
      from_status: z.enum(transactionStatuses).nullable(),
      to_status: z.enum(transactionStatuses),
      trigger: z.string(),
      created_at: timestamp,
    }),
  ),
})
