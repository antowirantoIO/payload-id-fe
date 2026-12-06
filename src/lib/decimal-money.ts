const scaleOf = (value: string) => value.split('.')[1]?.length ?? 0
const zero = BigInt(0)

function scaled(value: string, scale: number) {
  return BigInt(value.replace('.', '') + '0'.repeat(scale - scaleOf(value)))
}

export function compareDecimals(left: string, right: string) {
  const scale = Math.max(scaleOf(left), scaleOf(right))
  const difference = scaled(left, scale) - scaled(right, scale)
  return difference < zero ? -1 : difference > zero ? 1 : 0
}

export function sumDecimals(values: string[]) {
  const scale = values.reduce((max, value) => Math.max(max, scaleOf(value)), 0)
  const total = values.reduce((sum, value) => sum + scaled(value, scale), zero)
  if (!scale) return String(total)
  const digits = String(total < zero ? -total : total).padStart(scale + 1, '0')
  return `${total < zero ? '-' : ''}${digits.slice(0, -scale)}.${digits.slice(-scale)}`
}

/** Keep Accounting's exact decimal string, including trailing fractional digits. */
export function formatDecimalMoney(locale: string, currency: string, value: string) {
  const [whole, fraction] = value.replace(/^-/, '').split('.')
  const formatter = new Intl.NumberFormat(locale)
  const integer = formatter.format(BigInt(whole))
  const separator =
    formatter.formatToParts(1.1).find((part) => part.type === 'decimal')?.value ?? '.'
  return `${currency} ${value.startsWith('-') ? '−' : ''}${integer}${fraction === undefined ? '' : separator + fraction}`
}
