'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowRight } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import type { z } from 'zod'
import { RecordTable } from '@/components/shared/data-table/record-table'
import { TextareaField } from '@/components/shared/form/fields'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordDetailLink, RecordPageHeader } from '@/components/shared/record-page-header'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Link } from '@/i18n/navigation'
import { request, resellerKeys, useReseller, useResellerMerchants } from './api'
import {
  canEditProfile,
  channelAccess,
  channelInput,
  type merchantList,
  type Reseller,
  resellerHref,
  type Target,
  transitions,
} from './contracts'
import { LoadState, WriteError } from './feedback'
import { detailTabs, resellerTab } from './model'
import { ResellerStatus } from './status'

export function ResellerDetail({
  id,
  canUpdate,
  canViewMerchants,
}: {
  id: string
  canUpdate: boolean
  canViewMerchants: boolean
}) {
  const t = useTranslations('resellers')
  const locale = useLocale()
  const router = useRouter()
  const params = useSearchParams()
  const tab = resellerTab(params.get('tab'), canViewMerchants)
  const query = useReseller(id)
  const [target, setTarget] = useState<Target | null>(null)
  const row = query.data
  const editable = canUpdate && row && canEditProfile(row.status)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  const actions = row && canUpdate ? transitions[row.status] : []

  return (
    <div className="min-w-0 space-y-4">
      <RecordPageHeader
        title={t('detail')}
        description={t('detailHint')}
        list={t('title')}
        href="/resellers"
        back={t('back')}
        actions={
          editable ? (
            <Link href={`${resellerHref(id)}/edit`} className={buttonVariants({ size: 'toolbar' })}>
              {t('edit')}
            </Link>
          ) : undefined
        }
      />
      {!row ? (
        <LoadState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.error && <LoadState error={query.error} onRetry={() => void query.refetch()} />}
          <Tabs
            value={tab}
            onValueChange={(value) => {
              const next = resellerTab(value, canViewMerchants)
              if (next === tab) return
              const search = new URLSearchParams(params.toString())
              if (next === 'overview') search.delete('tab')
              else search.set('tab', next)
              router.push(`${window.location.pathname}${search.size ? `?${search}` : ''}`, {
                scroll: false,
              })
            }}
          >
            <div className="min-w-0 overflow-x-auto border-b">
              <TabsList aria-label={t('detail')} variant="line" className="min-w-max border-b-0">
                {detailTabs
                  .filter((value) => value !== 'merchants' || canViewMerchants)
                  .map((value) => (
                    <TabsTrigger key={value} value={value}>
                      {t(`tabs.${value}`)}
                    </TabsTrigger>
                  ))}
              </TabsList>
            </div>
            <div className="pt-2">
              <RecordLayout
                summary={
                  <>
                    <RecordSummary title={t('summary')} context={row.tier}>
                      <RecordSummaryHero
                        label={row.code}
                        value={row.name}
                        valueAsHeading
                        status={<ResellerStatus status={row.status} />}
                      />
                      <RecordFields
                        summary
                        fields={[
                          [t('fields.created_at'), date.format(new Date(row.created_at))],
                          [t('fields.updated_at'), date.format(new Date(row.updated_at))],
                        ]}
                      />
                    </RecordSummary>
                    {canUpdate && (
                      <RecordCard title={t('lifecycle')} description={t('lifecycleHint')}>
                        {actions.length ? (
                          <div className="grid gap-2">
                            {actions.map((action) => (
                              <Button
                                key={action}
                                type="button"
                                variant={action === 'ACTIVE' ? 'outline' : 'destructive'}
                                className="w-full justify-between"
                                onClick={() => setTarget(action)}
                              >
                                {t(
                                  action === 'ACTIVE' && row.status === 'SUSPENDED'
                                    ? 'reactivate'
                                    : `actions.${action}`,
                                )}
                                <ArrowRight aria-hidden="true" />
                              </Button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">{t('noActions')}</p>
                        )}
                      </RecordCard>
                    )}
                  </>
                }
              >
                <TabsContent value="overview">
                  <RecordCard
                    title={t('profile')}
                    fields={[
                      [t('fields.parent'), row.parent_tenant?.name || '—'],
                      ...(
                        [
                          'contact_email',
                          'contact_phone',
                          'domain',
                          'address',
                          'npwp',
                          'nib',
                        ] as const
                      ).map((key) => [t(`fields.${key}`), row[key] || '—'] as [string, string]),
                    ]}
                  />
                </TabsContent>
                {canViewMerchants && (
                  <TabsContent value="merchants">
                    {tab === 'merchants' && <MerchantPanel id={id} />}
                  </TabsContent>
                )}
                <TabsContent value="channels">
                  {tab === 'channels' && <ChannelPanel id={id} canEdit={Boolean(editable)} />}
                </TabsContent>
              </RecordLayout>
            </div>
          </Tabs>
          {target && <StatusDialog row={row} target={target} close={() => setTarget(null)} />}
        </>
      )}
    </div>
  )
}

type Merchant = z.infer<typeof merchantList>['items'][number]
function MerchantPanel({ id }: { id: string }) {
  const t = useTranslations('resellers')
  const query = useResellerMerchants(id)
  const columns: ColumnDef<Merchant>[] = [
    {
      accessorKey: 'code',
      header: t('fields.code'),
      cell: ({ row }) => (
        <RecordDetailLink href={`/merchants/${row.original.id}`}>
          {row.original.code}
        </RecordDetailLink>
      ),
    },
    { accessorKey: 'name', header: t('fields.name') },
    { accessorKey: 'status', header: t('fields.status') },
  ]
  if (query.error)
    return (
      <RecordCard title={t('tabs.merchants')}>
        <LoadState error={query.error} onRetry={() => void query.refetch()} />
      </RecordCard>
    )
  return (
    <RecordTable
      title={t('tabs.merchants')}
      description={t('merchantsHint')}
      columns={columns}
      data={query.data ?? []}
      getRowId={(row) => row.id}
      emptyMessage={t('noMerchants')}
      isLoading={query.isPending}
    />
  )
}

function ChannelPanel({ id, canEdit }: { id: string; canEdit: boolean }) {
  const t = useTranslations('resellers')
  const key = [...resellerKeys.detail(id), 'channel-access'] as const
  const query = useQuery({
    queryKey: key,
    retry: false,
    queryFn: async ({ signal }) =>
      channelAccess.parse(await request(`/${id}/channel-access`, 'GET', undefined, signal)),
  })
  const client = useQueryClient()
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const mutation = useMutation({
    mutationFn: async (payload: z.output<typeof channelInput>) =>
      channelAccess.parse(await request(`/${id}/channel-access`, 'PUT', payload)),
    onSuccess: (saved) => {
      client.setQueryData(key, saved)
      setDraft(null)
      toast.success(t('saved'))
    },
  })
  return (
    <RecordCard title={t('tabs.channels')} description={t('channelHint')}>
      {!query.data || query.error ? (
        <LoadState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="space-y-4">
          {query.data.channel_codes.length ? (
            <ul className="flex flex-wrap gap-2">
              {query.data.channel_codes.map((code) => (
                <li key={code}>
                  <Badge variant="outline">{code}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">{t('allChannels')}</p>
          )}
          {canEdit &&
            (draft === null ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  mutation.reset()
                  setInvalid(false)
                  setDraft(query.data.channel_codes.join('\n'))
                }}
              >
                {t('editChannels')}
              </Button>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (mutation.isPending) return
                  const parsed = channelInput.safeParse({
                    channel_codes: draft.split(/[\s,]+/).filter(Boolean),
                  })
                  setInvalid(!parsed.success)
                  if (parsed.success) mutation.mutate(parsed.data)
                }}
              >
                <TextareaField
                  label={t('channelCodes')}
                  aria-describedby="channel-hint"
                  required
                  value={draft}
                  maxLength={20200}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <p id="channel-hint" className="text-xs text-muted-foreground">
                  {t('channelFormat')}
                </p>
                {invalid ? (
                  <p role="alert" className="text-sm text-destructive">
                    {t('invalidChannels')}
                  </p>
                ) : mutation.error ? (
                  <WriteError error={mutation.error} />
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={mutation.isPending}>
                    {t(mutation.isPending ? 'saving' : 'saveChannels')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={() => setDraft(null)}
                  >
                    {t('cancel')}
                  </Button>
                </div>
              </form>
            ))}
        </div>
      )}
    </RecordCard>
  )
}

function StatusDialog({
  row,
  target,
  close,
}: {
  row: Reseller
  target: Target
  close: () => void
}) {
  const t = useTranslations('resellers')
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => request(`/${row.id}/status`, 'PATCH', { status: target }),
    onSuccess: () => {
      client.setQueryData<Reseller>(resellerKeys.detail(row.id), (current) =>
        current ? { ...current, status: target } : current,
      )
      void client.invalidateQueries({ queryKey: resellerKeys.detail(row.id) })
      void client.invalidateQueries({ queryKey: resellerKeys.list })
      toast.success(t('statusSaved'))
      close()
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: resellerKeys.detail(row.id) })
    },
  })
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) close()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('confirmStatus')}</DialogTitle>
          <DialogDescription>
            {t('statusConfirmation', { name: row.name, status: t(`statuses.${target}`) })}{' '}
            {target === 'TERMINATED' ? t('irreversible') : ''}
          </DialogDescription>
        </DialogHeader>
        {mutation.error && <WriteError error={mutation.error} />}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={close}>
            {t('cancel')}
          </Button>
          <Button
            type="button"
            variant={target === 'ACTIVE' ? 'default' : 'destructive'}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {t(mutation.isPending ? 'saving' : 'confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
