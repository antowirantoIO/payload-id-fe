import { createHash } from 'node:crypto'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import type { LedgerAccount, LedgerEntry } from './contracts'

const accounts = {
  '1202': 'Piutang Provider Doku',
  '2101': 'Hutang Merchant Belum Settle',
  '2103': 'Hutang Merchant Wallet',
  '1101': 'Kas Bank Utama',
  '4102': 'Fee QRIS',
  '4101': 'Fee VA',
  '1102': 'Kas Bank Operasional',
  '1103': 'Kas Bank Escrow',
  '2102': 'Hutang Merchant Proses Settlement',
  '2202': 'Hutang Fee Provider Doku',
  '2401': 'Refund Payable',
  '5111': 'Biaya Provider Doku VA',
  '5112': 'Biaya Provider Doku QRIS',
  '5204': 'Biaya Administrasi Bank',
} as const
type Posting = [account: keyof typeof accounts, type: LedgerEntry['entry_type'], amount: string]

const headers = [
  ['1100', 'Kas & Bank', 'ASSET'],
  ['1200', 'Piutang', 'ASSET'],
  ['2100', 'Kewajiban ke Merchant', 'LIABILITY'],
  ['4100', 'Pendapatan Fee Transaksi', 'REVENUE'],
  ['2200', 'Kewajiban ke Provider', 'LIABILITY'],
  ['2400', 'Kewajiban Refund', 'LIABILITY'],
  ['5100', 'Biaya Provider', 'EXPENSE'],
  ['5200', 'Biaya Transfer & Bank', 'EXPENSE'],
] as const

export function demoLedgerAccounts(): LedgerAccount[] {
  return [
    ...headers.flatMap(([code, name, type]): LedgerAccount[] => [
      { id: fixtureId('ledger-account', code), code, name, type, is_system: true, is_header: true },
      ...Object.entries(accounts)
        .filter(([child]) => child.startsWith(code.slice(0, 2)))
        .map(([child, childName]) => ({
          id: fixtureId('ledger-account', child),
          code: child,
          name: childName,
          type,
          parent_code: code,
          is_system: true,
          is_header: false,
        })),
    ]),
    ...(
      [
        ['3101', 'Modal Disetor'],
        ['3201', 'Laba Ditahan'],
        ['3301', 'Laba Periode Berjalan'],
      ] as const
    ).map(([code, name]): LedgerAccount => ({
      id: fixtureId('ledger-account', code),
      code,
      name,
      type: 'EQUITY',
      is_system: true,
      is_header: false,
    })),
  ]
}

function fixtureId(...parts: string[]) {
  const hex = createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

type SourcePayment = {
  id: string
  amount: string
  net_amount?: string | null
  fee_amount: string
  channel_code?: string | null
  merchant?: { id: string; code: string; name: string } | null
}

export function demoLedgerEntries(
  profile: WorkspaceProfile,
  sourcePayments: SourcePayment[] = [],
): LedgerEntry[] {
  const allTenants =
    !profile.merchant_id &&
    profile.tenant_type === 'PLATFORM' &&
    profile.roles.some(({ code }) => code === 'SUPER_ADMIN')
  const payments = allTenants ? sourcePayments : []
  return Array.from({ length: 18 }, (_, index) => {
    const ref = (['TRANSACTION', 'SETTLEMENT', 'WITHDRAWAL'] as const)[index % 3]
    const payment = ref === 'TRANSACTION' ? payments[index / 3] : undefined
    const group = allTenants ? index % 2 : 0
    const tenantId = allTenants ? fixtureId('ledger-tenant', String(group)) : profile.tenant_id
    const tenant = {
      id: tenantId,
      code: group ? 'RS-002' : 'PL-001',
      name: allTenants ? (group ? 'Nusantara Reseller' : 'Payload Platform') : 'Workspace',
      type: group ? 'RESELLER' : profile.tenant_type,
      status: 'ACTIVE',
    }
    const merchantIndex = profile.merchant_id ? 0 : index % 3
    const merchant = payment?.merchant
      ? { ...payment.merchant, id: fixtureId(tenantId, payment.merchant.id) }
      : {
          id: profile.merchant_id ?? fixtureId(tenantId, 'ledger-merchant', String(merchantIndex)),
          code: `MRC-00${merchantIndex + 1}`,
          name: ['Nusantara Retail', 'Kopi Kota', 'Sagara Digital'][merchantIndex],
        }
    const number = String(index + 1).padStart(4, '0')
    const namespace = fixtureId(tenant.id, merchant.id, 'ledger').slice(0, 8).toUpperCase()
    const prefix = { TRANSACTION: 'PAY', SETTLEMENT: 'STL', WITHDRAWAL: 'WDR' }[ref]
    const journalId = `${prefix}-${namespace}-${number}`
    const referenceId = payment?.id ?? fixtureId(journalId, 'reference')
    const postedAt = new Date(
      Date.UTC(2026, 10, 28 - Math.floor(index / 2), 9, 45 - index),
    ).toISOString()
    const amount = (250_000 + index * 37_500).toFixed(2)
    const lines: Posting[] =
      ref === 'TRANSACTION'
        ? [
            ['1202', 'DEBIT', payment?.amount ?? amount],
            ['2101', 'CREDIT', payment?.net_amount ?? (Number(amount) - 2500).toFixed(2)],
            [
              payment?.channel_code === 'BCA_VA' ? '4101' : '4102',
              'CREDIT',
              payment?.fee_amount ?? '2500.00',
            ],
          ]
        : ref === 'SETTLEMENT'
          ? [
              ['2101', 'DEBIT', amount],
              ['2103', 'CREDIT', amount],
            ]
          : [
              ['2103', 'DEBIT', amount],
              ['1101', 'CREDIT', amount],
            ]

    return lines.map(([code, type, value], lineIndex): LedgerEntry => ({
      id: fixtureId(journalId, 'line', String(lineIndex)),
      journal_id: journalId,
      tenant,
      merchant,
      ledger_account_id: fixtureId('ledger-account', code),
      account_code: code,
      account_name: accounts[code],
      entry_type: type,
      amount: value,
      currency: 'IDR',
      reference_type: ref,
      reference_id: referenceId,
      posted_at: postedAt,
      created_at: postedAt,
      source_href: payment ? `/payments/transactions/${encodeURIComponent(payment.id)}` : undefined,
    }))
  }).flat()
}

export function findDemoJournal(profile: WorkspaceProfile, journalId: string) {
  return demoLedgerEntries(profile).filter((entry) => entry.journal_id === journalId)
}
