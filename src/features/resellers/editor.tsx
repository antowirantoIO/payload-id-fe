'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { InputField, SelectField, TextareaField } from '@/components/shared/form/fields'
import { RecordCard } from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { Button, buttonVariants } from '@/components/ui/button'
import { Link, useRouter } from '@/i18n/navigation'
import { request, resellerKeys, useReseller } from './api'
import {
  canEditProfile,
  createInput,
  profileInput,
  type Reseller,
  resellerHref,
  resellerSchema,
  tiers,
} from './contracts'
import { LoadState, WriteError } from './feedback'

export function ResellerEditor({ id }: { id?: string }) {
  return id ? <EditReseller key={id} id={id} /> : <ResellerForm />
}

function EditReseller({ id }: { id: string }) {
  const t = useTranslations('resellers')
  const query = useReseller(id)
  if (query.data && canEditProfile(query.data.status)) return <ResellerForm reseller={query.data} />
  return (
    <div className="space-y-4">
      <RecordPageHeader
        title={t('edit')}
        list={t('title')}
        href={resellerHref(id)}
        back={t('backDetail')}
      />
      {query.data ? (
        <p role="status" className="text-sm">
          {t('editLocked')}
        </p>
      ) : (
        <LoadState error={query.error} onRetry={() => void query.refetch()} />
      )}
    </div>
  )
}

const optionalFields = { domain: 253, contact_phone: 50, npwp: 50, nib: 50 } as const

function ResellerForm({ reseller }: { reseller?: Reseller }) {
  const t = useTranslations('resellers')
  const router = useRouter()
  const client = useQueryClient()
  const [invalid, setInvalid] = useState<string[]>([])
  const href = reseller ? resellerHref(reseller.id) : '/resellers'
  const mutation = useMutation({
    mutationFn: async (payload: unknown) => {
      if (!reseller) return resellerSchema.parse(await request('', 'POST', payload)).id
      await request(`/${reseller.id}`, 'PUT', payload)
      return reseller.id
    },
    onSuccess: (id) => {
      void client.invalidateQueries({ queryKey: resellerKeys.list })
      void client.invalidateQueries({ queryKey: resellerKeys.detail(id) })
      toast.success(t(reseller ? 'saved' : 'created'))
      router.push(resellerHref(id))
    },
  })
  return (
    <div className="space-y-4">
      <RecordPageHeader
        title={t(reseller ? 'edit' : 'add')}
        reference={reseller?.name}
        description={t('createHint')}
        list={t('title')}
        href={href}
        back={t(reseller ? 'backDetail' : 'back')}
      />
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (mutation.isPending) return
          const values = Object.fromEntries(new FormData(event.currentTarget))
          for (const key of [...Object.keys(optionalFields), 'address']) {
            if (typeof values[key] === 'string' && !values[key].trim()) delete values[key]
          }
          const parsed = (reseller ? profileInput : createInput).safeParse(values)
          setInvalid(
            parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])),
          )
          if (parsed.success) mutation.mutate(parsed.data)
        }}
      >
        <RecordCard title={t('profile')} description={t('profileHint')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              label={t('fields.code')}
              name="code"
              maxLength={50}
              required
              defaultValue={reseller?.code}
              readOnly={Boolean(reseller)}
              aria-invalid={invalid.includes('code')}
            />
            <InputField
              label={t('fields.name')}
              name="name"
              maxLength={255}
              required
              defaultValue={reseller?.name}
              aria-invalid={invalid.includes('name')}
            />
            <SelectField
              label={t('fields.tier')}
              name="tier"
              required
              defaultValue={reseller?.tier ?? 'BRONZE'}
              options={tiers.map((value) => ({ value, label: value }))}
            />
            <InputField
              label={t('fields.domain')}
              name="domain"
              maxLength={253}
              defaultValue={reseller?.domain ?? ''}
            />
          </div>
        </RecordCard>
        <RecordCard title={t('contact')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              label={t('fields.contact_email')}
              type="email"
              name="contact_email"
              required
              maxLength={254}
              defaultValue={reseller?.contact_email}
              aria-invalid={invalid.includes('contact_email')}
            />
            <InputField
              label={t('fields.contact_phone')}
              type="tel"
              name="contact_phone"
              maxLength={50}
              defaultValue={reseller?.contact_phone ?? ''}
            />
            <div className="sm:col-span-2">
              <TextareaField
                label={t('fields.address')}
                name="address"
                maxLength={2000}
                defaultValue={reseller?.address ?? ''}
              />
            </div>
            <InputField
              label={t('fields.npwp')}
              name="npwp"
              maxLength={50}
              defaultValue={reseller?.npwp ?? ''}
            />
            <InputField
              label={t('fields.nib')}
              name="nib"
              maxLength={50}
              defaultValue={reseller?.nib ?? ''}
            />
          </div>
        </RecordCard>
        {invalid.length > 0 ? (
          <p role="alert" className="text-sm text-destructive">
            {t('invalidForm')}
          </p>
        ) : mutation.error ? (
          <WriteError error={mutation.error} />
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Link href={href} className={buttonVariants({ variant: 'outline' })}>
            {t('cancel')}
          </Link>
          <Button type="submit" disabled={mutation.isPending}>
            {t(mutation.isPending ? 'saving' : reseller ? 'save' : 'add')}
          </Button>
        </div>
      </form>
    </div>
  )
}
