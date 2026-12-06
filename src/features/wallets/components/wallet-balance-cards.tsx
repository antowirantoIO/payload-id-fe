import { BanknoteIcon, LockKeyholeIcon, WalletIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import {
  WorkspaceMetric,
  workspaceMetricGrid,
} from '@/components/shared/dashboard/workspace-metric'
import type { Wallet } from '../contracts'
import { sumWalletBalances, walletMoney } from '../model'

const cards = [
  { field: 'available_balance', icon: WalletIcon, tone: 'primary' },
  { field: 'hold_balance', icon: LockKeyholeIcon, tone: 'warning' },
  { field: 'balance', icon: BanknoteIcon, tone: 'info' },
] as const

export function WalletBalanceCards({ rows }: { rows: Wallet[] }) {
  const t = useTranslations('wallets')
  const locale = useLocale()
  const byCurrency = new Map<string, Wallet[]>()
  for (const row of rows) {
    const wallets = byCurrency.get(row.currency)
    if (wallets) wallets.push(row)
    else byCurrency.set(row.currency, [row])
  }
  if (!byCurrency.size) return null

  return (
    <section aria-label={t('totals')} className="@container min-w-0 space-y-3">
      {Array.from(byCurrency, ([currency, wallets]) => (
        <dl key={currency} className={workspaceMetricGrid}>
          {cards.map(({ field, icon: Icon, tone }) => (
            <WorkspaceMetric
              key={field}
              label={t(field)}
              icon={<Icon />}
              tone={tone}
              description={t(`balanceHelp.${field}`)}
              value={walletMoney(
                locale,
                currency,
                sumWalletBalances(wallets.map((wallet) => wallet[field])),
              )}
            />
          ))}
        </dl>
      ))}
    </section>
  )
}
