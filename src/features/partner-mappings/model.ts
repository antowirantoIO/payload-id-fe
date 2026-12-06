import { z } from 'zod'

const decimal = z
  .string()
  .max(64)
  .regex(/^\d+(?:\.\d+)?$/)
export const mappingSchema = z.object({
  id: z.string().min(1),
  provider_id: z.string().min(1),
  channel_id: z.string().min(1),
  code: z.string().trim().max(120),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  min_amount: decimal.optional(),
  max_amount: decimal.optional(),
  expiry: z.number().int().positive().max(2147483647).optional(),
  archived: z.boolean(),
  updated_at: z.iso.datetime(),
})
export type Mapping = z.infer<typeof mappingSchema>
export const parseMappings = (value: unknown) => mappingSchema.array().safeParse(value).data

export function exceedsMaximum(min?: string, max?: string) {
  if (!min || !max) return false
  const scale = Math.max(min.split('.')[1]?.length ?? 0, max.split('.')[1]?.length ?? 0)
  const units = (value: string) => {
    const [integer, fraction = ''] = value.split('.')
    return BigInt(integer + fraction.padEnd(scale, '0'))
  }
  return units(min) > units(max)
}

export function conflicts(rows: Mapping[], mapping: Mapping) {
  return rows.some(
    (row) =>
      row.id !== mapping.id &&
      !row.archived &&
      row.provider_id === mapping.provider_id &&
      row.channel_id === mapping.channel_id,
  )
}
