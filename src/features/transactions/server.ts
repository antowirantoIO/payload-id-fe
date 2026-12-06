import 'server-only'
import { mockTransactions } from './lib/mock'

export function findDemoTransaction(id: string) {
  return mockTransactions.find((transaction) => transaction.id === id)
}

export function demoPostedPayments() {
  return mockTransactions.filter(
    (row) =>
      row.transaction_type === 'PAYIN' && row.paid_at && ['PAID', 'SETTLED'].includes(row.status),
  )
}
