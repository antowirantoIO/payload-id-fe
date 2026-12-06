import { z } from 'zod'
import { compareDecimals, sumDecimals } from '@/lib/decimal-money'

export const batchStatuses = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] as const
export const matchStatuses = [
  'PENDING',
  'MATCHED',
  'UNMATCHED',
  'AMOUNT_MISMATCH',
  'STATUS_MISMATCH',
  'INTERNAL_ONLY',
  'PROVIDER_ONLY',
  'FEE_MISMATCH',
  'DATE_MISMATCH',
] as const
export const sources = ['API', 'FILE_IMPORT', 'MANUAL'] as const
export const counts = [
  'total_internal',
  'total_provider',
  'total_matched',
  'total_unmatched',
  'total_disputed',
] as const
export const amounts = ['amount_internal', 'amount_provider', 'amount_difference'] as const
export const batchesHref = '/reconciliation/batches'
export const batchHref = (id: string) => `${batchesHref}/${encodeURIComponent(id)}`
export type Party = { id: string; code: string; name: string }
export type Tenant = Party & { type: string; status: string }
export type Batch = {
  id: string
  tenant: Tenant | null
  provider: Party | null
  recon_date: string
  recon_type: 'DAILY_AUTO' | 'MANUAL' | 'SETTLEMENT'
  status: (typeof batchStatuses)[number]
  data_source: (typeof sources)[number]
  file_name?: string
  started_at?: string
  completed_at?: string
  created_at: string
  updated_at: string
} & Record<(typeof counts)[number], number> &
  Record<(typeof amounts)[number], string>
export type Item = {
  id: string
  recon_batch_id: string
  transaction_id?: string
  recon_provider_data_id?: string
  match_status: (typeof matchStatuses)[number]
  internal_amount?: string
  provider_amount?: string
  amount_difference?: string
  internal_status?: string
  provider_status?: string
  resolved_status?: string
  notes?: string
  created_at: string
  updated_at: string
}
export type BatchRecord = { batch: Batch; items: Item[] }
export type Permissions = { trigger: boolean; import: boolean }

export const fileLimit = 128 * 1024
const rowLimit = 50
export const providerRow = z.object({
  provider_reference_id: z.string().trim().min(1).max(100),
  amount: z.string().regex(/^\d{1,16}(?:\.\d{1,4})?$/),
  status: z.string().trim().min(1).max(40),
  transaction_date: z.iso.date(),
})
export type ProviderRow = z.infer<typeof providerRow>
const fields = ['provider_reference_id', 'amount', 'status', 'transaction_date'] as const
const aliases = {
  provider_reference_id: ['reference_id', 'ref_id', 'transaction_id'],
  amount: ['total_amount', 'transaction_amount', 'nominal'],
  status: ['transaction_status', 'payment_status'],
  transaction_date: ['date', 'trx_date', 'payment_date'],
}

function parseCsv(text: string) {
  const rows: string[][] = []
  let row: string[] = [],
    cell = '',
    state: 'plain' | 'quoted' | 'closed' = 'plain'
  const push = () => {
    row.push(cell)
    cell = ''
    state = 'plain'
  }
  const end = () => {
    push()
    if (row.length > 1 || row[0].trim()) rows.push(row)
    row = []
  }
  const source = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (state === 'quoted') {
      if (c === '"' && source[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') state = 'closed'
      else cell += c
    } else if (c === ',') push()
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && source[i + 1] === '\n') i++
      end()
    } else if (c === '"' && !cell && state === 'plain') state = 'quoted'
    else if (state === 'closed' || c === '"') return null
    else cell += c
  }
  if (state === 'quoted') return null
  if (row.length || cell || state === 'closed') end()
  return rows
}

export function previewImport(text: string) {
  const parsed = parseCsv(text)
  if (!parsed || parsed.length < 2) return { error: 'invalidFile' } as const
  const [headers, ...records] = parsed
  const keys = headers.map((header) => header.trim().toLowerCase())
  const indexes = fields.map(
    (field) =>
      [field, ...aliases[field]].map((alias) => keys.indexOf(alias)).find((index) => index >= 0) ??
      -1,
  )
  if (indexes.includes(-1)) return { error: 'missingColumns' } as const
  if (records.length > rowLimit) return { error: 'tooManyRows' } as const
  const currencyIndex = keys.indexOf('currency')
  const rows = records.map((row) =>
    row.length === headers.length &&
    (currencyIndex < 0 || ['', 'IDR'].includes(row[currencyIndex].trim().toUpperCase()))
      ? providerRow.safeParse(
          Object.fromEntries(fields.map((field, i) => [field, row[indexes[i]].trim()])),
        ).data
      : undefined,
  )
  if (
    rows.some((row) => !row) ||
    new Set(rows.map((row) => row?.provider_reference_id)).size !== rows.length
  )
    return { error: 'invalidRows' } as const
  return {
    rows: rows as ProviderRow[],
    mapping: Object.fromEntries(fields.map((field, i) => [field, headers[indexes[i]]])),
  } as const
}

export function sampleRows(date: string): ProviderRow[] {
  return Array.from({ length: 11 }, (_, i) => ({
    provider_reference_id: `DEMO-${i + 1}`,
    amount: String(50000 + i * 7500 + (i === 3 ? 500 : 0)),
    status: i === 4 ? 'FAILED' : 'SUCCESS',
    transaction_date: date,
  })).filter((row) => row.provider_reference_id !== 'DEMO-9')
}
export const sampleCsv = (date: string) =>
  [
    fields.join(','),
    ...sampleRows(date).map((row) => fields.map((field) => row[field]).join(',')),
  ].join('\r\n')

export function makeBatch(
  id: string,
  tenant: Tenant,
  provider: Party,
  date: string,
  at: string,
  source: Batch['data_source'],
  status: Batch['status'],
  external: ProviderRow[],
  fileName?: string,
): BatchRecord {
  const internal = new Map<string, { amount: string; date: string }>(
    Array.from(
      { length: 10 },
      (_, i) => [`DEMO-${i + 1}`, { amount: String(50000 + i * 7500), date }] as const,
    ).filter(([ref]) => ref !== 'DEMO-10'),
  )
  const providers = new Map(external.map((row) => [row.provider_reference_id, row]))
  const difference = (a: string, b: string) => sumDecimals([a, `-${b}`]).replace(/^-/, '')
  const itemId = (index: number, kind: number) =>
    `${id.slice(0, -4)}${(index * 4 + kind).toString(16).padStart(4, '0')}`
  const items: Item[] =
    status === 'COMPLETED'
      ? [...new Set([...internal.keys(), ...providers.keys()])].map((ref, index) => {
          const left = internal.get(ref),
            right = providers.get(ref)
          const diff = left && right ? difference(left.amount, right.amount) : undefined
          const match_status = !left
            ? 'PROVIDER_ONLY'
            : !right
              ? 'INTERNAL_ONLY'
              : diff && compareDecimals(diff, '0') !== 0
                ? 'AMOUNT_MISMATCH'
                : right.status !== 'SUCCESS'
                  ? 'STATUS_MISMATCH'
                  : left.date !== right.transaction_date
                    ? 'DATE_MISMATCH'
                    : 'MATCHED'
          return {
            id: itemId(index, 0),
            recon_batch_id: id,
            transaction_id: left ? itemId(index, 1) : undefined,
            recon_provider_data_id: right ? itemId(index, 2) : undefined,
            match_status,
            internal_amount: left?.amount,
            provider_amount: right?.amount,
            amount_difference: diff,
            internal_status: left ? 'SUCCESS' : undefined,
            provider_status: right?.status,
            created_at: at,
            updated_at: at,
          }
        })
      : []
  const total_matched = items.filter((row) => row.match_status === 'MATCHED').length
  const total_unmatched = items.length - total_matched
  const amount_internal = sumDecimals(items.flatMap((row) => row.internal_amount ?? []))
  const amount_provider = sumDecimals(items.flatMap((row) => row.provider_amount ?? []))
  return {
    batch: {
      id,
      tenant,
      provider,
      recon_date: `${date}T00:00:00Z`,
      recon_type: 'DAILY_AUTO',
      status,
      data_source: source,
      file_name: fileName,
      total_internal: items.filter((row) => row.transaction_id).length,
      total_provider: items.filter((row) => row.recon_provider_data_id).length,
      total_matched,
      total_unmatched,
      total_disputed: total_unmatched,
      amount_internal,
      amount_provider,
      amount_difference: difference(amount_internal, amount_provider),
      started_at: status === 'PENDING' ? undefined : at,
      completed_at: status === 'COMPLETED' ? at : undefined,
      created_at: at,
      updated_at: at,
    },
    items,
  }
}

const runFields = {
  id: z.uuid(),
  at: z.iso.datetime(),
  provider_id: z.uuid(),
  recon_date: z.iso.date(),
}
export const eventSchema = z.discriminatedUnion('kind', [
  z.object({ ...runFields, kind: z.literal('trigger') }),
  z.object({
    ...runFields,
    kind: z.literal('import'),
    file: z.string().min(1).max(255),
    rows: z.array(providerRow).min(1).max(rowLimit),
  }),
])
export const eventLog = z.array(eventSchema)
export type ReconEvent = z.infer<typeof eventSchema>

export function project(
  base: BatchRecord[],
  events: ReconEvent[],
  tenant: Tenant,
  providers: Party[],
  permissions: Permissions,
) {
  const batches = new Map(base.map((record) => [record.batch.id, record]))
  const imports = new Map<string, ProviderRow[]>()
  for (const event of events) {
    if (!permissions[event.kind] || batches.has(event.id)) continue
    const provider = providers.find(({ id }) => id === event.provider_id)
    if (!provider) continue
    const key = `${provider.id}:${event.recon_date}`
    if (event.kind === 'import') {
      if (new Set(event.rows.map((row) => row.provider_reference_id)).size !== event.rows.length)
        continue
      imports.set(key, event.rows)
    }
    const rows = imports.get(key) ?? sampleRows(event.recon_date)
    batches.set(
      event.id,
      makeBatch(
        event.id,
        tenant,
        provider,
        event.recon_date,
        event.at,
        event.kind === 'import' ? 'FILE_IMPORT' : 'MANUAL',
        'COMPLETED',
        rows,
        event.kind === 'import' ? event.file : undefined,
      ),
    )
  }
  return batches
}

export function csv(headers: readonly string[], rows: (string | number | undefined)[][]) {
  return [[...headers, 'demo'], ...rows.map((row) => [...row, 'DEMO'])]
    .map((row) =>
      row
        .map((entry) => {
          const value = String(entry ?? '')
          const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value
          return `"${safe.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
}
