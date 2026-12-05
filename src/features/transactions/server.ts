import 'server-only'
import { mockTransactions } from './lib/mock'

export function findDemoTransaction(id: string) {
  return mockTransactions.find((transaction) => transaction.id === id)
}
