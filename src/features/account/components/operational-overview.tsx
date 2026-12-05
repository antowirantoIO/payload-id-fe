'use client'
import { useQuery } from '@tanstack/react-query'
import {
  ActivityIcon,
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ChartNoAxesCombinedIcon,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { z } from 'zod'
import { WorkspacePanel } from '@/components/shared/dashboard/workspace-panel'
import { Button, buttonVariants } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { apiGet } from '@/lib/api/client'
import { type WorkspaceProfile, workspaceFor } from '@/lib/auth/workspace'
import { canViewFeature, features } from '@/lib/workspace/features'
import { alertsSchema, summarySchema } from '../schemas/dashboard-contracts'

const resultSchema = z.discriminatedUnion('workspace', [
  z.object({ workspace: z.literal('platform'), data: alertsSchema }),
  z.object({ workspace: z.enum(['merchant', 'reseller']), data: summarySchema }),
])

const summaryIcons = {
  today_transactions: ActivityIcon,
  today_payin_volume: ArrowDownLeftIcon,
  today_payout_volume: ArrowUpRightIcon,
  month_transactions: ChartNoAxesCombinedIcon,
}
export function OperationalOverview({ profile }: { profile: WorkspaceProfile }) {
  const t = useTranslations('operationalDashboard')
  const labels = useTranslations('dashboardChrome')
  const locale = useLocale()
  const workspace = workspaceFor(profile)
  const permitted =
    Boolean(workspace) &&
    profile.permissions.includes(workspace === 'merchant' ? 'transaction.read' : 'report.read')
  const query = useQuery({
    queryKey: ['dashboard', workspace, profile.id],
    enabled: permitted,
    queryFn: async ({ signal }) => resultSchema.parse(await apiGet('/api/dashboard', signal)),
  })
  const summary = query.data && query.data.workspace !== 'platform' ? query.data.data : undefined
  const links = features.filter(
    (feature) =>
      [
        'payments',
        'payouts',
        'approvals',
        'settlements',
        'reconciliation',
        'merchants',
        'balances',
      ].includes(feature.slug) && canViewFeature(profile, feature),
  )
  return (
    <section className="mt-5 space-y-4" aria-label={t('overview')}>
      <div>
        <h2 className="text-base font-semibold tracking-tight">{t(workspace ?? 'unknown')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('scope')}</p>
      </div>
      {!permitted ? (
        <p>{t('restricted')}</p>
      ) : query.isPending ? (
        <p role="status">{t('loading')}</p>
      ) : query.isError ? (
        <WorkspacePanel>
          <p role="alert">{t('error')}</p>
          <Button
            variant="outline"
            size="toolbar"
            shape="pill"
            className="mt-3"
            onClick={() => query.refetch()}
          >
            {t('retry')}
          </Button>
        </WorkspacePanel>
      ) : query.data?.workspace === 'platform' ? (
        <WorkspacePanel className="overflow-hidden p-0 sm:p-0">
          <div className="border-b px-5 py-3.5">
            <h3 className="font-semibold">{t('alerts')}</h3>
          </div>
          {query.data.data.alerts.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">{t('noAlerts')}</p>
          ) : (
            <ul className="divide-y px-5">
              {query.data.data.alerts.map((alert) => (
                <li key={`${alert.title}-${alert.created_at}-${alert.message}`} className="py-3">
                  <p className="font-medium">{alert.title}</p>
                  <p className="text-sm text-muted-foreground">{alert.message}</p>
                </li>
              ))}
            </ul>
          )}
        </WorkspacePanel>
      ) : summary ? (
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              'today_transactions',
              'today_payin_volume',
              'today_payout_volume',
              'month_transactions',
            ] as const
          ).map((key) => {
            const Icon = summaryIcons[key]
            return (
              <div
                key={key}
                className="min-w-0 rounded-[20px] border border-t-primary/30 bg-card p-4"
              >
                <dt className="flex min-h-8 items-center justify-between gap-2 text-sm text-muted-foreground">
                  {t(key)}
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-secondary text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </dt>
                <dd className="mt-2 break-words text-[26px] leading-tight font-semibold tabular-nums">
                  {new Intl.NumberFormat(
                    locale,
                    key.includes('volume')
                      ? { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }
                      : {},
                  ).format(summary[key])}
                </dd>
              </div>
            )
          })}
        </dl>
      ) : null}
      <WorkspacePanel>
        <h3 className="font-semibold">{t('shortcuts')}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {links.map(({ slug, label }) => (
            <Link
              key={slug}
              href={`/${slug}`}
              className={buttonVariants({ variant: 'outline', size: 'toolbar', shape: 'pill' })}
            >
              {labels(label)}
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t('pending')}</p>
      </WorkspacePanel>
    </section>
  )
}
