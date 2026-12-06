'use client'

import { useTranslations } from 'next-intl'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { Button } from '@/components/ui/button'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import type { Payout } from '../contracts'
import { usePayoutDetail } from '../hooks/use-payout-workspace'
import { payoutAccess } from '../lib/access'
import { canTakeAction, maskAccountNumber } from '../lib/model'
import { payoutStatusTone } from './payout-status'

export function PayoutDetailPage({
  profile,
  payout,
}: {
  profile: WorkspaceProfile
  payout: Payout
}) {
  const t = useTranslations('payouts')
  const table = useTranslations('table')
  const access = payoutAccess(profile)
  const { row, update } = usePayoutDetail(profile.id, payout, access)
  const detail = row.payout_detail
  const status = <SemanticStatus label={t(row.status)} tone={payoutStatusTone[row.status]} />
  const amount = `${row.currency} ${row.amount}`
  const actions = (['approve', 'reject', 'retry', 'cancel'] as const).filter((action) =>
    canTakeAction(row, action, access),
  )

  return (
    <div className="space-y-6">
      <RecordPageHeader
        title={t('details')}
        reference={row.platform_reference_id}
        list={t('title')}
        href="/payouts/transactions"
        back={table('backToList')}
      />
      <RecordLayout
        summary={
          <RecordSummary title={table('recordSummary')}>
            <RecordSummaryHero label={t('amount')} value={amount} status={status} />
            <RecordFields
              summary
              fields={[
                [t('merchant'), row.merchant?.name ?? t('masked')],
                [t('reference'), row.platform_reference_id],
                [t('environment'), t(row.environment)],
              ]}
            />
            {actions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {actions.map((action) => (
                  <Button
                    key={action}
                    variant={action === 'reject' || action === 'cancel' ? 'destructive' : 'outline'}
                    onClick={() => update(action)}
                  >
                    {t(
                      action === 'retry'
                        ? 'retryAction'
                        : action === 'cancel'
                          ? 'cancelAction'
                          : action,
                    )}
                  </Button>
                ))}
              </div>
            )}
          </RecordSummary>
        }
      >
        <RecordCard
          title={t('identity')}
          fields={[
            [t('reference'), row.platform_reference_id],
            [t('externalId'), row.external_id],
          ]}
        />
        <RecordCard
          title={t('providerDetails')}
          fields={[
            [t('provider'), row.provider?.name ?? t('notProvided')],
            [t('channel'), row.channel?.name ?? t('notProvided')],
            [t('channelCode'), row.channel_code ?? t('notProvided')],
          ]}
        />
        <RecordCard
          title={t('recipientDetails')}
          fields={[
            [t('recipient'), detail.destination_account_name],
            [t('account'), maskAccountNumber(detail.destination_account_number)],
            [
              t('bank'),
              detail.destination_bank_name ?? detail.destination_bank_code ?? t('masked'),
            ],
          ]}
        />
        <RecordCard
          title={t('delivery')}
          fields={[
            [t('method'), detail.payout_method],
            [t('transferChannel'), detail.transfer_channel ?? t('notProvided')],
            [t('source'), detail.source],
            [
              t('verified'),
              t(detail.destination_account_verified ? 'fixtureVerified' : 'fixtureUnverified'),
            ],
          ]}
        />
        <RecordCard
          title={t('financial')}
          fields={[
            [t('amount'), amount],
            [t('fee'), `${row.currency} ${row.fee_amount}`],
            [t('status'), status],
          ]}
        />
      </RecordLayout>
    </div>
  )
}
