'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Building2, MapPin, Wallet } from 'lucide-react'
import { WorkspacePanel } from '@/components/shared/dashboard/workspace-panel'
import { FormSection } from '@/components/shared/form-section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { businessTypes, type Merchant, tiers } from '../lib/model'
import { validateMerchant } from '../lib/validate-merchant'

const steps = [
  { id: 'business', icon: Building2 },
  { id: 'addressRegistration', icon: MapPin },
  { id: 'settlementIntegration', icon: Wallet },
] as const

export function MerchantForm({
  initial,
  existing,
  tenants,
  isSaving = false,
  onSave,
  onClose,
}: {
  initial: Merchant
  existing: Merchant[]
  tenants: { id: string; name: string }[]
  isSaving?: boolean
  onSave: (merchant: Merchant) => void
  onClose: () => void
}) {
  const t = useTranslations('merchants')
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState('')
  const [step, setStep] = useState(0)
  const update = (key: keyof Merchant, value: string | boolean) =>
    setDraft((previous) => ({ ...previous, [key]: value }))
  const text = (key: keyof Merchant, label: string, required = false, type = 'text') => (
    <div className="grid gap-2 text-sm" key={key}>
      <Label htmlFor={`merchant-${key}`}>
        {label}
        {required ? ' *' : ''}
      </Label>
      <Input
        id={`merchant-${key}`}
        name={key}
        value={String(draft[key])}
        required={required}
        type={type}
        maxLength={key === 'code' ? 50 : 500}
        disabled={key === 'code' && !!initial.id}
        onChange={(event) => update(key, event.target.value)}
      />
    </div>
  )
  const select = (key: keyof Merchant, label: string, options: readonly string[]) => (
    <div className="grid gap-2 text-sm" key={key}>
      <Label htmlFor={`merchant-${key}`}>{label}</Label>
      <Select
        value={String(draft[key])}
        disabled={key === 'tenant' && !!initial.id}
        onValueChange={(value) => {
          if (value !== null) update(key, value)
        }}
      >
        <SelectTrigger id={`merchant-${key}`} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
  // Tenants come from IAM: keep both the display name and the UUID used by the API.
  const tenantSelect = (
    <div className="grid gap-2 text-sm">
      <Label htmlFor="merchant-tenant">{t('fields.tenant')}</Label>
      <Select
        value={draft.tenant_id}
        disabled={!!initial.id || tenants.length === 0}
        onValueChange={(value) => {
          if (value === null) return
          const tenant = tenants.find((item) => item.id === value)
          setDraft((previous) => ({
            ...previous,
            tenant_id: value,
            tenant: tenant?.name ?? previous.tenant,
          }))
        }}
      >
        <SelectTrigger id="merchant-tenant" className="w-full">
          <SelectValue placeholder={t('fields.tenant')}>
            {draft.tenant_id ? draft.tenant || draft.tenant_id : undefined}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {tenants.map((tenant) => (
            <SelectItem key={tenant.id} value={tenant.id}>
              {tenant.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <WorkspacePanel>
        <div className="mb-4 border-b pb-4 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-lg border bg-secondary text-primary">
            <Building2 aria-hidden="true" className="size-7" />
          </span>
          <p className="mt-3 font-semibold wrap-anywhere">{initial.name || t('addMerchant')}</p>
          {initial.code && (
            <p className="mt-1 font-mono text-xs text-muted-foreground wrap-anywhere">
              {initial.code}
            </p>
          )}
        </div>
        <nav aria-label={t('editorSections')} className="grid gap-1">
          {steps.map(({ id, icon: Icon }, index) => (
            <Button
              key={id}
              type="button"
              variant={step === index ? 'secondary' : 'ghost'}
              size="toolbar"
              aria-current={step === index ? 'step' : undefined}
              className="h-auto min-h-[38px] justify-start whitespace-normal text-left"
              onClick={() => setStep(index)}
            >
              <Icon aria-hidden="true" />
              {t(id)}
            </Button>
          ))}
        </nav>
      </WorkspacePanel>
      <WorkspacePanel>
        <div className="mb-5 border-b pb-3">
          <h2 className="text-lg font-semibold">{t(steps[step].id)}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('editorDescription')}</p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const result = validateMerchant(draft, initial, existing)
            if (result.error) {
              setError(
                result.error.key === 'https'
                  ? t('validationHttps', { field: t(`urlFields.${result.error.field}`) })
                  : t(
                      result.error.key === 'required'
                        ? 'validationRequired'
                        : 'validationDuplicate',
                    ),
              )
              setStep(result.error.step)
              return
            }
            onSave(result.merchant)
          }}
          className="space-y-5"
        >
          {step === 0 && (
            <FormSection number={1} title={t('detail.businessIdentity')}>
              {tenantSelect}
              {text('code', t('fields.code'))}
              {text('name', t('fields.name'))}
              {text('legal_name', t('fields.legal_name'))}
              {select('business_type', t('fields.business_type'), businessTypes)}
              {text('business_category', t('fields.formCategory'))}
              {select('tier', t('fields.tier'), tiers)}
            </FormSection>
          )}
          {step === 1 && (
            <>
              <FormSection number={1} title={t('detail.businessAddress')}>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="merchant-address">{t('fields.address')}</Label>
                  <Textarea
                    id="merchant-address"
                    name="address"
                    value={draft.address}
                    maxLength={500}
                    onChange={(event) => update('address', event.target.value)}
                  />
                </div>
                {text('city', t('fields.city'))}
                {text('province', t('fields.province'))}
                {text('postal_code', t('fields.postal_code'))}
              </FormSection>
              <FormSection number={2} title={t('detail.registration')}>
                {text('npwp', t('fields.npwp'))}
                {text('nib', t('fields.nib'))}
                {text('website', t('fields.website'))}
              </FormSection>
            </>
          )}
          {step === 2 && (
            <>
              <FormSection number={1} title={t('detail.settlementSettings')}>
                {select('settlement_mode', t('fields.settlement_mode'), ['BANK', 'WALLET'])}
                {select('settlement_schedule', t('fields.formSchedule'), [
                  'H+1',
                  'H+2',
                  'H+3',
                  'MANUAL',
                ])}
              </FormSection>
              <FormSection number={2} title={t('detail.integrationSettings')}>
                {text('callback_url', t('fields.callback_url'))}
                {text('callback_url_sandbox', t('fields.callback_url_sandbox'))}
                {text('ip_whitelist', t('fields.formIp'))}
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.is_sandbox}
                    onChange={(event) => update('is_sandbox', event.target.checked)}
                  />
                  {t('sandboxEnvironment')}
                </label>
              </FormSection>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">{t('requiredHint')}</p>
          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            <Button size="toolbar" type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            {step > 0 && (
              <Button
                size="toolbar"
                type="button"
                variant="outline"
                onClick={() => setStep((value) => value - 1)}
              >
                {t('back')}
              </Button>
            )}
            {step < 2 ? (
              <Button
                size="toolbar"
                key="continue"
                type="button"
                onClick={() => setStep((value) => value + 1)}
              >
                {t('continue')}
              </Button>
            ) : (
              <Button size="toolbar" key="save" type="submit" disabled={isSaving}>
                {t('saveMerchant')}
              </Button>
            )}
          </div>
        </form>
      </WorkspacePanel>
    </div>
  )
}
