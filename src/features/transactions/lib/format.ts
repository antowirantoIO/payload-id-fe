export function transactionFormatters(locale: string) {
  const money = (value: string, currency: string) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      // ICU versions disagree on the default for IDR. Keep server and browser output consistent.
      minimumFractionDigits: currency.toUpperCase() === 'IDR' ? 0 : undefined,
      maximumFractionDigits: 2,
    }).format(Number(value))
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(value))
  return { money, date }
}

export type TransactionFormatters = ReturnType<typeof transactionFormatters>
