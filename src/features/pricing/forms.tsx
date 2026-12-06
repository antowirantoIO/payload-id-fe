'use client'

import { useLocale, useTranslations } from 'next-intl'
import { type ReactNode, useRef, useState } from 'react'
import { toast } from 'sonner'
import { DateField } from '@/components/shared/form/date-field'
import { InputField as Field, SelectField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Link } from '@/i18n/navigation'
import { compareDecimals, formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { columns, csv, importCsv } from './csv'
import {
  dayOf,
  defaultMerchant,
  directions,
  draftSchema,
  feeTypes,
  type Kind,
  paths,
  type Row,
  simulate,
  simulationSchema,
  tierSchema,
} from './model'
import { usePricing } from './provider'

const optional = (data: FormData, name: string) => String(data.get(name) ?? '').trim() || undefined
const feeFields = ['flat_amount', 'percentage_amount', 'min_fee', 'max_fee'] as const
const today = () => dayOf(new Date().toISOString())
const choices = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const optionsFor = (options: { id: string; name: string }[]) =>
  options.map(({ id, name }) => ({ value: id, label: name }))

function FeeFields({ row, markup }: { row?: Row; markup?: boolean }) {
  const t = useTranslations('pricing')
  const [type, setType] = useState<string>(row?.fee_type ?? 'FLAT')
  return (
    <>
      <SelectField
        name="fee_type"
        required
        label={t('fields.fee_type')}
        options={choices(feeTypes)}
        value={type}
        onChange={setType}
      />
      {feeFields
        .filter((name) =>
          name === 'flat_amount'
            ? type !== 'PERCENTAGE'
            : name === 'percentage_amount'
              ? type !== 'FLAT'
              : !markup,
        )
        .map((name) => (
          <Field
            key={name}
            name={name}
            label={t(`fields.${name}`)}
            defaultValue={row?.[name]}
            required={name === 'flat_amount' || name === 'percentage_amount'}
            maxLength={29}
          />
        ))}
      <p className="text-xs text-muted-foreground sm:col-span-2">{t('rateHint')}</p>
    </>
  )
}

function Modal({
  title,
  description,
  onClose,
  children,
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

type ErrorKey = 'invalid' | 'conflict' | 'stale' | 'forbidden'
export function EditDialog({
  kind,
  row,
  action,
  onClose,
  onSaved,
}: {
  kind: Kind
  row?: Row
  action: 'create' | 'update' | 'remove' | 'clone' | 'tier'
  onClose: () => void
  onSaved?: (id: string) => void
}) {
  const t = useTranslations('pricing')
  const { workspace, submit } = usePricing()
  const [revision] = useState(row?.revision)
  const [error, setError] = useState<ErrorKey>()
  const [effectiveFrom, setEffectiveFrom] = useState(() => row?.effective_from ?? today())
  const [effectiveTo, setEffectiveTo] = useState(row?.effective_to ?? '')
  const catalog = [{ id: defaultMerchant, name: t('defaultMerchant') }, ...workspace.merchants]
  const feeForm = action === 'create' || action === 'update' || action === 'tier'
  const create = action === 'create'
  const title = t(action === 'remove' && kind === 'rule' ? 'deactivate' : action)
  return (
    <Modal
      title={title}
      description={action === 'remove' ? t('noticeRemove') : undefined}
      onClose={onClose}
    >
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const get = (name: string) => optional(data, name)
          const reason = get('reason')
          const fee = {
            fee_type: get('fee_type'),
            ...Object.fromEntries(feeFields.map((name) => [name, get(name)])),
          }
          const target = row?.id ?? ''
          const ref = { target, revision: revision ?? '', reason }
          const result = (() => {
            if (action === 'remove') return submit({ action, ...ref })
            if (action === 'clone')
              return submit({ action, ...ref, merchant_id: get('merchant_id') ?? '' })
            if (action === 'tier') {
              const parsed = tierSchema.safeParse({
                ...fee,
                tier_name: get('tier_name'),
                min_volume: get('min_volume'),
                max_volume: get('max_volume'),
              })
              return parsed.success
                ? submit({ action, ...ref, tier: parsed.data })
                : { error: 'invalid' as const }
            }
            const parsed = draftSchema.safeParse({
              ...fee,
              kind,
              currency: 'IDR',
              tenant_id: kind !== 'provider' ? workspace.tenant.id : undefined,
              merchant_id: row?.merchant_id ?? get('merchant_id'),
              provider_id: row?.provider_id ?? get('provider_id'),
              channel_id: row?.channel_id ?? get('channel_id'),
              direction: row?.direction ?? get('direction'),
              effective_from: get('effective_from'),
              effective_to: get('effective_to'),
            })
            if (!parsed.success) return { error: 'invalid' as const }
            return action === 'create'
              ? submit({ action, draft: parsed.data, reason })
              : submit({ action, ...ref, draft: parsed.data })
          })()
          if (result.error) {
            setError(result.error)
            return
          }
          toast.success(t('saved'))
          onClose()
          if (action === 'create' || action === 'clone') onSaved?.(result.id)
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {((kind === 'rule' && create) || action === 'clone') && (
            <SelectField
              name="merchant_id"
              required
              placeholder="—"
              label={t('fields.merchant_id')}
              options={optionsFor(
                action === 'clone'
                  ? workspace.merchants.filter(({ id }) => id !== row?.merchant_id)
                  : catalog,
              )}
            />
          )}
          {create && kind !== 'markup' && (
            <SelectField
              name="provider_id"
              required
              placeholder="—"
              label={t('fields.provider_id')}
              options={optionsFor(workspace.providers)}
            />
          )}
          {create && (
            <SelectField
              name="channel_id"
              required
              placeholder="—"
              label={t('fields.channel_id')}
              options={optionsFor(workspace.channels)}
            />
          )}
          {create && kind !== 'provider' && (
            <SelectField
              name="direction"
              label={t('fields.direction')}
              options={choices(directions)}
              defaultValue="PAYIN"
            />
          )}
          {feeForm && (
            <FeeFields row={action === 'update' ? row : undefined} markup={kind === 'markup'} />
          )}
          {(create || action === 'update') && (
            <>
              <DateField
                name="effective_from"
                label={t('fields.effective_from')}
                value={effectiveFrom}
                onChange={setEffectiveFrom}
              />
              <DateField
                name="effective_to"
                label={t('fields.effective_to')}
                value={effectiveTo}
                onChange={setEffectiveTo}
              />
            </>
          )}
          {action === 'tier' && (
            <>
              <Field name="tier_name" label={t('fields.tier_name')} required maxLength={80} />
              <Field name="min_volume" label={t('fields.min_volume')} required />
              <Field name="max_volume" label={t('fields.max_volume')} />
            </>
          )}
        </div>
        {(kind === 'rule' || action === 'remove') && (
          <Field name="reason" label={t('reason')} required={action === 'remove'} maxLength={240} />
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t(error)}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('close')}
          </Button>
          <Button
            type="submit"
            disabled={(create || action === 'update') && !effectiveFrom}
            variant={action === 'remove' ? 'destructive' : 'default'}
          >
            {title}
          </Button>
        </DialogFooter>
      </form>
    </Modal>
  )
}

const resultFields = [
  'platform_fee',
  'provider_fee',
  'reseller_markup',
  'total_fee',
  'net_amount',
  'platform_revenue',
  'reseller_revenue',
] as const
export function Simulator({ onClose }: { onClose: () => void }) {
  const t = useTranslations('pricing')
  const locale = useLocale()
  const { workspace, rows } = usePricing()
  const [result, setResult] = useState<ReturnType<typeof simulate>>()
  const [error, setError] = useState(false)
  function clearResult() {
    setResult(undefined)
    setError(false)
  }
  return (
    <Modal title={t('simulate')} description={t('simulationHelp')} onClose={onClose}>
      <form
        className="grid gap-3"
        onChange={clearResult}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const parsed = simulationSchema.safeParse({
            ...Object.fromEntries(data),
            tenant_id: workspace.tenant.id,
            amount: optional(data, 'amount'),
            provider_fee: optional(data, 'provider_fee'),
          })
          setError(!parsed.success)
          setResult(parsed.success ? simulate(rows.values(), parsed.data, today()) : undefined)
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            name="merchant_id"
            label={t('fields.merchant_id')}
            options={optionsFor(workspace.merchants)}
            defaultValue={workspace.merchants[0]?.id}
            required
            onChange={clearResult}
          />
          <SelectField
            name="provider_id"
            label={t('fields.provider_id')}
            options={optionsFor(workspace.providers)}
            defaultValue={workspace.providers[0]?.id}
            required
            onChange={clearResult}
          />
          <SelectField
            name="channel_id"
            label={t('fields.channel_id')}
            options={optionsFor(workspace.channels)}
            defaultValue={workspace.channels[0]?.id}
            required
            onChange={clearResult}
          />
          <SelectField
            name="direction"
            label={t('fields.direction')}
            options={choices(directions)}
            defaultValue="PAYIN"
            onChange={clearResult}
          />
          <Field name="amount" label={t('fields.amount')} required />
          <Field name="provider_fee" label={t('fields.provider_fee')} />
        </div>
        {error && <p role="alert">{t('invalid')}</p>}
        {result === null && <p role="status">{t('noRule')}</p>}
        {result && (
          <div role="status" className="grid gap-2 rounded-md border p-3 text-sm">
            <Link
              className="underline"
              href={`${paths.rule}/${result.fee_rule_id}`}
              onClick={onClose}
            >
              {t(result.is_default ? 'fallback' : 'matched')}
            </Link>
            <dl>
              {resultFields.map((key) => (
                <div key={key} className="flex justify-between gap-2">
                  <dt>{t(`fields.${key}`)}</dt>
                  <dd>{formatDecimalMoney(locale, 'IDR', result[key])}</dd>
                </div>
              ))}
            </dl>
            {compareDecimals(result.net_amount, '0') < 0 && (
              <p className="text-destructive">{t('negative')}</p>
            )}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('close')}
          </Button>
          <Button type="submit">{t('simulate')}</Button>
        </DialogFooter>
      </form>
    </Modal>
  )
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('pricing')
  const { workspace, importRules } = usePricing()
  const [drafts, setDrafts] = useState<unknown[] | null>()
  const [errors, setErrors] = useState<ReturnType<typeof importRules>>([])
  const [done, setDone] = useState(false)
  const fileVersion = useRef(0)
  const valid = errors.filter((error) => !error).length
  return (
    <Modal title={t('import')} description={t('uploadHelp')} onClose={onClose}>
      <Button
        variant="outline"
        onClick={() =>
          downloadFile(
            csv([
              [...columns],
              [
                workspace.tenant.id,
                workspace.merchants[0]?.id,
                workspace.providers[0]?.id,
                workspace.channels[1]?.id,
                'PAYIN',
                'FLAT',
                today(),
                '1000',
                '',
                '',
                '',
                'IDR',
              ],
            ]),
            'fee-rules-template-demo.csv',
          )
        }
      >
        {t('template')}
      </Button>
      <Input
        type="file"
        accept=".csv,text/csv"
        aria-label={t('csvFile')}
        onChange={async (e) => {
          const file = e.target.files?.[0]
          const version = ++fileVersion.current
          setDone(false)
          setDrafts(undefined)
          setErrors([])
          let rows = null
          try {
            if (file && file.size <= 256_000) rows = importCsv(await file.text())
          } catch {
            /* Show invalid file. */
          }
          if (version !== fileVersion.current) return
          setDrafts(rows)
          setErrors(rows ? importRules(rows, false) : [])
        }}
      />
      {drafts === null && <p role="alert">{t('badCsv')}</p>}
      {!!errors.length && (
        <div role="status" className="text-sm">
          <p>{t('csvSummary', { valid, total: errors.length })}</p>
          <ul className="max-h-40 overflow-auto">
            {errors.map(
              (error, index) =>
                error && (
                  // biome-ignore lint/suspicious/noArrayIndexKey: CSV line number is the stable identity within this preview.
                  <li key={`row-${index + 2}`}>
                    {t('csvError', { row: index + 2, error: t(error) })}
                  </li>
                ),
            )}
          </ul>
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('close')}
        </Button>
        <Button
          disabled={!drafts || !valid || done}
          onClick={() => {
            if (!drafts) return
            const result = importRules(drafts, true)
            setErrors(result)
            setDone(true)
            if (result.some((error) => !error)) toast.success(t('saved'))
          }}
        >
          {t('import')}
        </Button>
      </DialogFooter>
    </Modal>
  )
}
