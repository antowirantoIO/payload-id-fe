import { z } from 'zod'

export const statuses = ['PENDING', 'ACTIVE', 'SUSPENDED', 'TERMINATED', 'REJECTED'] as const
export const tiers = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'] as const
export const statusSchema = z.enum(statuses)
export const targetSchema = z.enum(['ACTIVE', 'SUSPENDED', 'TERMINATED'])
export type Target = z.infer<typeof targetSchema>
export type Status = z.infer<typeof statusSchema>
export const transitions: Record<Status, readonly Target[]> = {
  PENDING: ['ACTIVE'],
  ACTIVE: ['SUSPENDED', 'TERMINATED'],
  SUSPENDED: ['ACTIVE', 'TERMINATED'],
  TERMINATED: [],
  REJECTED: [],
}

export function canEditProfile(status: Status) {
  return status !== 'SUSPENDED' && status !== 'TERMINATED'
}

const optional = (max: number) => z.string().trim().max(max).nullable().optional()
export const profileInput = z.object({
  name: z.string().trim().min(1).max(255),
  tier: z.enum(tiers),
  contact_email: z.string().trim().max(254).pipe(z.email()),
  domain: optional(253),
  contact_phone: optional(50),
  address: optional(2000),
  npwp: optional(50),
  nib: optional(50),
})
export const createInput = profileInput.extend({ code: z.string().trim().min(1).max(50) })
export const resellerSchema = z.object({
  id: z.uuid(),
  type: z.literal('RESELLER'),
  code: z.string(),
  name: z.string(),
  tier: z.enum(tiers),
  status: statusSchema,
  contact_email: z.string(),
  contact_phone: z.string().nullish(),
  domain: z.string().nullish(),
  address: z.string().nullish(),
  npwp: z.string().nullish(),
  nib: z.string().nullish(),
  parent_tenant: z.object({ name: z.string() }).nullish(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
})
export type Reseller = z.infer<typeof resellerSchema>
export const paging = z.object({ current_page: z.number().int(), has_next: z.boolean() })
export const resellerList = z.object({ items: z.array(resellerSchema), pagination: paging })
export const merchantList = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      code: z.string(),
      name: z.string(),
      status: z.string(),
      tenant: z.object({ id: z.uuid() }).nullish(),
    }),
  ),
  pagination: paging,
})
export const channelAccess = z.object({ channel_codes: z.array(z.string()) })
export const channelInput = z.object({
  channel_codes: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(100)
        .regex(/^[\w-]+$/),
    )
    .min(1)
    .max(200)
    .transform((codes) => [...new Set(codes)]),
})
export function resellerHref(id: string) {
  return `/resellers/${encodeURIComponent(id)}`
}
