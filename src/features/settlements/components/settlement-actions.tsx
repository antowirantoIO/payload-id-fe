'use client'

import { EllipsisIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { TextareaField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useRouter } from '@/i18n/navigation'
import { formatDecimalMoney } from '@/lib/decimal-money'
import {
  type DemoAction,
  type Settlement,
  type SettlementMode,
  settlementModes,
} from '../contracts'
import { availableActions, reasonRequired, settlementHref, statusAfter } from '../model'
import { useSettlements } from './settlement-provider'

export function SettlementActions({
  row,
  compact = false,
}: {
  row: Settlement
  compact?: boolean
}) {
  const t = useTranslations('settlements')
  const { history, permissions, ready } = useSettlements()
  const [selected, setSelected] = useState<{ action: DemoAction; revision: string | null } | null>(
    null,
  )
  const pending = useRef<typeof selected>(null)
  const actions = availableActions(row, permissions)
  if (!actions.length && !selected) return null
  return (
    <>
      {!!actions.length && (
        <DropdownMenu
          onOpenChangeComplete={(open) => {
            if (!open && pending.current) {
              setSelected(pending.current)
              pending.current = null
            }
          }}
        >
          <DropdownMenuTrigger
            disabled={!ready}
            aria-label={t('actionFor', { reference: row.settlement_reference })}
            render={
              <Button
                variant={compact ? 'ghost' : 'outline'}
                size={compact ? 'icon-sm' : 'toolbar'}
              />
            }
          >
            <EllipsisIcon aria-hidden="true" />
            {!compact && t('actions')}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {actions.map((action) => (
              <DropdownMenuItem
                key={action}
                variant={reasonRequired(action) ? 'destructive' : 'default'}
                onClick={() => {
                  pending.current = {
                    action,
                    revision: history.get(row.id)?.at(-1)?.event.id ?? null,
                  }
                }}
              >
                {t(`actionNames.${action}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {selected && <ActionDialog {...selected} row={row} onClose={() => setSelected(null)} />}
    </>
  )
}

function ActionDialog({
  row,
  action,
  revision,
  onClose,
}: {
  row: Settlement
  action: DemoAction
  revision: string | null
  onClose: () => void
}) {
  const t = useTranslations('settlements')
  const locale = useLocale()
  const { act } = useSettlements()
  const reasonId = useId()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<ReturnType<typeof act>>(null)
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent data-row-stop>
        <DialogHeader>
          <DialogTitle>{t(`actionNames.${action}`)}</DialogTitle>
          <DialogDescription>{t('demo')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const result = act(row.id, action, reason, revision)
            if (result) {
              setError(result)
              return
            }
            toast.success(t('saved'))
            onClose()
          }}
        >
          <p className="text-sm wrap-anywhere">
            {row.settlement_reference} · {row.merchant?.name} ·{' '}
            <strong>{formatDecimalMoney(locale, row.currency, row.final_amount)}</strong>
          </p>
          <p className="text-sm text-muted-foreground">
            {t('nextStatus', { status: t(`statuses.${statusAfter(action)}`) })}
          </p>
          {reasonRequired(action) && (
            <TextareaField
              label={t('reason')}
              id={reasonId}
              required
              maxLength={240}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={onClose}>
              {t('close')}
            </Button>
            <Button
              type="submit"
              variant={reasonRequired(action) ? 'destructive' : 'default'}
              disabled={error === 'stale' || (reasonRequired(action) && !reason.trim())}
            >
              {t(`actionNames.${action}`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function TriggerDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('settlements')
  const locale = useLocale()
  const { merchants, preview, trigger } = useSettlements()
  const router = useRouter()
  const [merchantId, setMerchantId] = useState<string | null>(null)
  const [mode, setMode] = useState<SettlementMode>('BANK')
  const [error, setError] = useState(false)
  const estimate = merchantId ? preview(merchantId, mode) : null
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('trigger')}</DialogTitle>
          <DialogDescription>{t('triggerHelp')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const id = merchantId && trigger(merchantId, mode)
            if (!id) {
              setError(true)
              return
            }
            toast.success(t('saved'))
            onClose()
            router.push(settlementHref(id))
          }}
        >
          <Select
            value={merchantId}
            onValueChange={setMerchantId}
            items={merchants.map((item) => ({
              value: item.id,
              label: `${item.code} · ${item.name}`,
            }))}
          >
            <SelectTrigger aria-label={t('merchant')} className="w-full">
              <SelectValue placeholder={t('selectMerchant')} />
            </SelectTrigger>
            <SelectContent>
              {merchants.map((item) => (
                <SelectItem value={item.id} key={item.id}>
                  {item.code} · {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {estimate && (
            <section className="grid gap-1 rounded-md border p-3 text-sm" aria-label={t('preview')}>
              <p className="font-medium">{t('preview')}</p>
              <p>
                {t('total_transactions')}: {estimate.total_transactions}
              </p>
              <p>
                {t('settlement_fee')}:{' '}
                {formatDecimalMoney(locale, estimate.currency, estimate.settlement_fee)}
              </p>
              <p>
                {t('final_amount')}:{' '}
                {formatDecimalMoney(locale, estimate.currency, estimate.final_amount)}
              </p>
              <p>{t('nextStatus', { status: t(`statuses.${estimate.status}`) })}</p>
            </section>
          )}
          <Select
            value={mode}
            onValueChange={(value) => {
              if (value) setMode(value)
            }}
            items={settlementModes.map((value) => ({ value, label: t(`modes.${value}`) }))}
          >
            <SelectTrigger aria-label={t('mode')} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {settlementModes.map((value) => (
                <SelectItem value={value} key={value}>
                  {t(`modes.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t('actionError')}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" type="button" onClick={onClose}>
              {t('close')}
            </Button>
            <Button type="submit" disabled={!estimate}>
              {t('trigger')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
