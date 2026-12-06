'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import type { Wallet, WalletMutation } from '../contracts'
import { walletListHref, walletMoney } from '../model'
import { WalletActions } from './wallet-actions'
import { walletDateFormatter, WalletStatus } from './wallet-display'
import { WalletHistoryTable } from './wallet-history-table'
import { useWallets } from './wallet-provider'

export function WalletDetailPage({
  wallet: baseWallet,
  history: baseHistory,
}: {
  wallet: Wallet
  history: WalletMutation[]
}) {
  const t = useTranslations('wallets')
  const table = useTranslations('table')
  const locale = useLocale()
  const { wallets, history: localHistory } = useWallets()
  const wallet = wallets.find(({ id }) => id === baseWallet.id) ?? baseWallet
  const localEntries = localHistory.get(wallet.id)
  const history = useMemo(
    () => (localEntries ? [...localEntries, ...baseHistory] : baseHistory),
    [localEntries, baseHistory],
  )
  const date = walletDateFormatter(locale)
  const money = (value: string) => walletMoney(locale, wallet.currency, value)
  const absent = t('absent')
  const identifier = (value: string) => <span className="font-mono text-xs">{value}</span>

  return (
    <div className="min-w-0 space-y-6">
      <RecordPageHeader
        title={t('detail')}
        reference={
          wallet.merchant ? `${wallet.merchant.code} · ${wallet.merchant.name}` : wallet.id
        }
        list={t('title')}
        href={walletListHref}
        back={table('backToList')}
        actions={<WalletActions wallet={wallet} />}
      />
      <RecordLayout
        summary={
          <RecordSummary title={table('recordSummary')}>
            <RecordSummaryHero
              label={t('available_balance')}
              value={money(wallet.available_balance)}
              status={<WalletStatus status={wallet.status} />}
            />
            <RecordFields
              summary
              fields={[
                [t('balance'), money(wallet.balance)],
                [t('hold_balance'), money(wallet.hold_balance)],
                [t('currency'), wallet.currency],
              ]}
            />
          </RecordSummary>
        }
      >
        <RecordCard
          title={t('identity')}
          fields={[
            [t('walletId'), identifier(wallet.id)],
            [
              t('merchant'),
              wallet.merchant ? `${wallet.merchant.name} (${wallet.merchant.code})` : absent,
            ],
            [t('merchantId'), wallet.merchant ? identifier(wallet.merchant.id) : absent],
            [t('tenant'), wallet.tenant ? `${wallet.tenant.name} (${wallet.tenant.code})` : absent],
            [t('tenantId'), wallet.tenant ? identifier(wallet.tenant.id) : absent],
          ]}
        />
        <RecordCard
          title={t('timestamps')}
          fields={[
            [t('createdAt'), date(wallet.created_at)],
            [t('updatedAt'), date(wallet.updated_at)],
            [t('lastMutation'), wallet.last_mutation_at ? date(wallet.last_mutation_at) : absent],
          ]}
        />
      </RecordLayout>
      <WalletHistoryTable key={wallet.id} wallet={wallet} history={history} />
    </div>
  )
}
