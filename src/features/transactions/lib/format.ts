import { formatDecimalMoney } from '@/lib/decimal-money'

export function transactionFormatters(locale: string) {
  const money = (value: string, currency: string) => formatDecimalMoney(locale, currency, value)
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'UTC',
  })
  const date = (value: string) => formatter.format(new Date(value))
  return { money, date }
}

export type TransactionFormatters = ReturnType<typeof transactionFormatters>
