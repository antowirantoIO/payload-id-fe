import { z } from 'zod'
import { compareDecimals, sumDecimals } from '@/lib/decimal-money'

export const paths = {
  rule: '/pricing/rules',
  provider: '/pricing/provider-fees',
  markup: '/pricing/markups',
} as const
export const kinds = ['rule', 'provider', 'markup'] as const
export const feeTypes = ['FLAT', 'PERCENTAGE', 'COMBINATION'] as const
export const directions = ['PAYIN', 'PAYOUT'] as const
export const defaultMerchant = '00000000-0000-0000-0000-000000000000'
const decimalPattern = /^\d{1,18}(\.\d{1,10})?$/
export const decimal = z.string().refine((value) => decimalPattern.test(value), { abort: true })
const date = z.iso.date()
export const fee = z
  .object({
    fee_type: z.enum(feeTypes),
    flat_amount: decimal.optional(),
    percentage_amount: decimal.optional(),
    min_fee: decimal.optional(),
    max_fee: decimal.optional(),
  })
  .refine(
    (v) =>
      (v.fee_type === 'PERCENTAGE' || v.flat_amount !== undefined) &&
      (v.fee_type === 'FLAT' ||
        (v.percentage_amount !== undefined && compareDecimals(v.percentage_amount, '1') <= 0)) &&
      (!v.min_fee ||
        !v.max_fee ||
        compareDecimals(v.max_fee, '0') === 0 ||
        compareDecimals(v.min_fee, v.max_fee) <= 0),
  )
const fields = z.object({
  ...fee.shape,
  kind: z.enum(kinds),
  tenant_id: z.uuid().optional(),
  merchant_id: z.uuid().optional(),
  provider_id: z.uuid().optional(),
  channel_id: z.uuid(),
  direction: z.enum(directions).optional(),
  currency: z.literal('IDR'),
  effective_from: date,
  effective_to: date.optional(),
})
export const draftSchema = fields.refine(
  (v) => fee.safeParse(v).success && (!v.effective_to || v.effective_from <= v.effective_to),
)
export const tierSchema = z
  .object({
    ...fee.shape,
    tier_name: z.string().trim().min(1).max(80),
    min_volume: decimal,
    max_volume: decimal.optional(),
  })
  .refine(
    (v) =>
      fee.safeParse(v).success &&
      (!v.max_volume || compareDecimals(v.min_volume, v.max_volume) <= 0),
  )
export type Kind = (typeof kinds)[number]
export type Draft = z.infer<typeof draftSchema>
export type Tier = z.infer<typeof tierSchema>
export type Fee = z.infer<typeof fee>
export type Row = Draft & {
  id: string
  is_active: boolean
  created_at: string
  updated_at: string
  revision: string
  tiers: Tier[]
}
export type Party = { id: string; name: string }
export type Workspace = {
  scope: string
  tenant: Party
  merchants: Party[]
  providers: Party[]
  channels: Party[]
  base: Row[]
  permissions: Record<Kind, { read: boolean; create: boolean; update: boolean; remove: boolean }>
}
const meta = { id: z.uuid(), at: z.iso.datetime(), reason: z.string().trim().max(240).optional() }
export const eventSchema = z.discriminatedUnion('action', [
  z.object({ ...meta, action: z.literal('create'), draft: draftSchema }),
  z.object({
    ...meta,
    action: z.literal('update'),
    target: z.uuid(),
    revision: z.string(),
    draft: draftSchema,
  }),
  z.object({ ...meta, action: z.literal('remove'), target: z.uuid(), revision: z.string() }),
  z.object({
    ...meta,
    action: z.literal('tier'),
    target: z.uuid(),
    revision: z.string(),
    tier: tierSchema,
  }),
  z.object({
    ...meta,
    action: z.literal('clone'),
    target: z.uuid(),
    revision: z.string(),
    merchant_id: z.uuid(),
  }),
])
export type Event = z.infer<typeof eventSchema>
export const eventLog = z.array(eventSchema)
export const dayOf = (at: string) => at.slice(0, 10)
export const effective = (v: Row, day: string) =>
  v.is_active && v.effective_from <= day && (!v.effective_to || day <= v.effective_to)
const identity = (d: Draft) =>
  JSON.stringify([d.kind, d.tenant_id, d.merchant_id, d.provider_id, d.channel_id, d.direction])
const overlaps = (a: Draft, b: Draft) =>
  (!a.effective_to || b.effective_from <= a.effective_to) &&
  (!b.effective_to || a.effective_from <= b.effective_to)

function validScope(w: Workspace, d: Draft) {
  if (!w.channels.some(({ id }) => id === d.channel_id)) return false
  const provider = w.providers.some(({ id }) => id === d.provider_id)
  if (d.kind === 'provider') return provider && !d.merchant_id && !d.tenant_id && !d.direction
  if (d.tenant_id !== w.tenant.id || !d.direction) return false
  if (d.kind === 'markup') return !d.provider_id && !d.merchant_id && !d.min_fee && !d.max_fee
  return (
    provider &&
    (d.merchant_id === defaultMerchant || w.merchants.some(({ id }) => id === d.merchant_id))
  )
}

export type History = { event: Event; before?: Row; after?: Row }
export function project(w: Workspace, events: Event[]) {
  const rows = new Map(w.base.map((r) => [r.id, r]))
  const history = new Map<string, History[]>()
  const seen = new Set<string>()
  function apply(event: Event) {
    if (seen.has(event.id)) return 'stale' as const
    const before = event.action === 'create' ? undefined : rows.get(event.target)
    if (event.action !== 'create' && (!before?.is_active || before.revision !== event.revision))
      return 'stale' as const
    const kind = event.action === 'create' ? event.draft.kind : before!.kind
    const permission = w.permissions[kind]
    const capability =
      event.action === 'clone' ? 'create' : event.action === 'tier' ? 'update' : event.action
    if (!permission.read || !permission[capability]) return 'forbidden' as const
    let after: Row | undefined
    if (event.action === 'remove') {
      if (kind === 'markup' || !event.reason) return 'invalid' as const
      if (kind === 'rule')
        after = { ...before!, is_active: false, updated_at: event.at, revision: event.id }
    } else if (event.action === 'tier') {
      if (kind !== 'rule') return 'invalid' as const
      const v = event.tier
      if (
        before!.tiers.some(
          (t) =>
            (!t.max_volume || compareDecimals(v.min_volume, t.max_volume) <= 0) &&
            (!v.max_volume || compareDecimals(t.min_volume, v.max_volume) <= 0),
        )
      )
        return 'conflict' as const
      after = { ...before!, tiers: [...before!.tiers, v], updated_at: event.at, revision: event.id }
    } else {
      if (
        event.action === 'clone' &&
        (kind !== 'rule' ||
          event.merchant_id === defaultMerchant ||
          event.merchant_id === before!.merchant_id)
      )
        return 'invalid' as const
      const day = dayOf(event.at)
      const draft =
        event.action === 'clone'
          ? {
              ...before!,
              merchant_id: event.merchant_id,
            }
          : event.draft
      const parsed = draftSchema.safeParse(draft)
      if (
        !parsed.success ||
        !validScope(w, parsed.data) ||
        (event.action === 'update' &&
          (kind === 'markup' || identity(draft) !== identity(before!))) ||
        (kind === 'rule' &&
          event.action !== 'clone' &&
          draft.effective_from < day &&
          (event.action !== 'update' || draft.effective_from !== before!.effective_from))
      )
        return 'invalid' as const
      const id = event.action === 'update' ? event.target : event.id
      if (rows.has(id) && event.action !== 'update') return 'conflict' as const
      if (
        [...rows.values()].some(
          (r) =>
            r.id !== id && r.is_active && identity(r) === identity(draft) && overlaps(r, draft),
        )
      )
        return 'conflict' as const
      after = {
        ...parsed.data,
        id,
        is_active: true,
        created_at: event.action === 'update' ? before!.created_at : event.at,
        updated_at: event.at,
        revision: event.id,
        tiers: event.action === 'update' ? before!.tiers : [],
      }
    }
    const id = after?.id ?? before!.id
    if (after) rows.set(id, after)
    else rows.delete(id)
    seen.add(event.id)
    history.set(id, [...(history.get(id) ?? []), { event, before, after }])
    return null
  }
  for (const event of events) apply(event)
  return { rows, history, apply }
}

function product(a: string, b: string) {
  const scale = (a.split('.')[1]?.length ?? 0) + (b.split('.')[1]?.length ?? 0)
  const digits = String(BigInt(a.replace('.', '')) * BigInt(b.replace('.', ''))).padStart(
    scale + 1,
    '0',
  )
  return scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits
}

export function calculate(v: Fee, amount: string) {
  const result = sumDecimals([
    v.fee_type === 'PERCENTAGE' ? '0' : (v.flat_amount ?? '0'),
    v.fee_type === 'FLAT' ? '0' : product(amount, v.percentage_amount ?? '0'),
  ])
  if (v.min_fee && compareDecimals(result, v.min_fee) < 0) return v.min_fee
  if (v.max_fee && compareDecimals(v.max_fee, '0') > 0 && compareDecimals(result, v.max_fee) > 0)
    return v.max_fee
  return result
}

export const simulationSchema = z.object({
  tenant_id: z.uuid(),
  merchant_id: z.uuid(),
  provider_id: z.uuid(),
  channel_id: z.uuid(),
  direction: z.enum(directions),
  amount: decimal.refine((v) => compareDecimals(v, '0') > 0),
  provider_fee: decimal.optional(),
})
export function simulate(
  rows: Iterable<Row>,
  input: z.infer<typeof simulationSchema>,
  day: string,
) {
  const active = [...rows].filter(
    (r) =>
      effective(r, day) &&
      r.channel_id === input.channel_id &&
      r.tenant_id === input.tenant_id &&
      r.direction === input.direction,
  )
  const rules = active.filter((r) => r.kind === 'rule' && r.provider_id === input.provider_id)
  const rule =
    rules.find((r) => r.merchant_id === input.merchant_id) ??
    rules.find((r) => r.merchant_id === defaultMerchant)
  if (!rule) return null
  const tier = rule.tiers.find((t) => compareDecimals(t.min_volume, '0') === 0)
  const markup = active.find((r) => r.kind === 'markup')
  const platform_fee = calculate(tier ?? rule, input.amount)
  const provider_fee = input.provider_fee ?? '0'
  const reseller_markup = markup ? calculate(markup, input.amount) : '0'
  const total_fee = sumDecimals([platform_fee, provider_fee, reseller_markup])
  return {
    platform_fee,
    provider_fee,
    reseller_markup,
    total_fee,
    net_amount: sumDecimals([input.amount, `-${total_fee}`]),
    platform_revenue: platform_fee,
    reseller_revenue: reseller_markup,
    fee_rule_id: rule.id,
    is_default: rule.merchant_id === defaultMerchant,
  }
}
