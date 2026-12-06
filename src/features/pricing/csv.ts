const required = [
  'tenant_id',
  'merchant_id',
  'provider_id',
  'channel_id',
  'direction',
  'fee_type',
  'effective_from',
] as const
export const columns = [
  ...required,
  'flat_amount',
  'percentage_amount',
  'min_fee',
  'max_fee',
  'currency',
] as const

export function importCsv(text: string) {
  const records: string[][] = []
  let row: string[] = []
  let cell = ''
  let state: 'plain' | 'quoted' | 'closed' = 'plain'
  const push = () => {
    row.push(cell.trim())
    cell = ''
    state = 'plain' as const
  }
  const end = () => {
    push()
    if (row.length > 1 || row[0]) records.push(row)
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
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++
      end()
    } else if (c === '"' && !cell && state === 'plain') state = 'quoted'
    else if (c === '"' || state === 'closed') return null
    else cell += c
  }
  if (state === 'quoted') return null
  end()
  const [header, ...rows] = records
  const keys = header?.map((v) => v.toLowerCase()) ?? []
  if (
    !rows.length ||
    rows.length > 100 ||
    new Set(keys).size !== keys.length ||
    !required.every((key) => keys.includes(key))
  )
    return null
  return rows.map((values) =>
    values.length !== keys.length
      ? null
      : {
          ...Object.fromEntries(
            columns.map((key) => [key, values[keys.indexOf(key)] || undefined]),
          ),
          kind: 'rule',
          currency: values[keys.indexOf('currency')] || 'IDR',
        },
  )
}

export function csv(rows: (string | undefined)[][]) {
  return rows
    .map((row) =>
      row
        .map(
          (v = '') =>
            `"${(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`,
        )
        .join(','),
    )
    .join('\r\n')
}
