// Backend capability keys are retained for authorization, not exposed as page hierarchy.
export const productPaths = {
  'payment/transactions': '/payments/transactions',
  'payment/refunds': '/payments/refunds',
  'open/payments': '/payments/api',
  'payment/payouts': '/payouts/transactions',
  'payment/batches': '/payouts/batches',
  'open/disbursements': '/payouts/api',
  'payment/links': '/payment-links/manage',
  'open/links': '/payment-links/api',
  'iam/workflows': '/approvals/requests',
  'iam/merchants': '/merchants/manage',
  'payment/dashboards': '/merchants/performance',
  'iam/tenants': '/resellers/manage',
  'provider/providers': '/partners/providers',
  'provider/channels': '/partners/channels',
  'provider/mappings': '/partners/channel-mappings',
  'provider/routing': '/partners/routing',
  'provider/credentials': '/partners/credentials',
  'accounting/wallets': '/balances/wallets',
  'accounting/balances': '/balances/summary',
  'accounting/ledger': '/balances/ledger',
  'accounting/withdrawals': '/balances/withdrawals',
  'accounting/settlements': '/settlements/manage',
  'accounting/schedules': '/settlements/schedules',
  'accounting/reseller': '/settlements/resellers',
  'accounting/reconciliation': '/reconciliation/batches',
  'accounting/disputes': '/reconciliation/disputes',
  'accounting/fees': '/pricing/rules',
  'provider/fees': '/pricing/provider-fees',
  'accounting/reports': '/reports/custom',
  'accounting/financial': '/reports/financial',
  'accounting/exports': '/reports/exports',
  'iam/credentials': '/integrations/api-credentials',
  'iam/keys': '/integrations/keys',
  'open/webhooks': '/integrations/webhooks',
  'open/callbacks': '/integrations/callbacks',
  'open/logs': '/integrations/api-logs',
  'open/utilities': '/integrations/utilities',
  'payment/sandbox': '/integrations/sandbox',
  'iam/users': '/access/users',
  'iam/roles': '/access/roles',
  'iam/security': '/access/security',
  'iam/audit': '/audit/logs',
  'iam/system': '/platform-settings/system',
  'iam/notifications': '/platform-settings/notifications',
  'provider/monitoring': '/platform-settings/provider-monitoring',
  'vault/keys': '/internal/vault/keys',
  'vault/crypto': '/internal/vault/crypto',
  'vault/seal': '/internal/vault/seal',
} as const

export type Capability = keyof typeof productPaths

export function productPath(capability: string) {
  const path = productPaths[capability as Capability]
  if (!path) throw new Error(`Missing product route for ${capability}`)
  return path
}
