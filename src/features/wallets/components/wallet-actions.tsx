'use client'

import { EllipsisIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { CheckboxField, InputField } from '@/components/shared/form/fields'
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
import type { Wallet } from '../contracts'
import { walletMoney } from '../model'
import { availableWalletActions, sandboxBalance, type WalletAction } from '../operations'
import { useWallets } from './wallet-provider'

export function WalletActions({ wallet, compact = false }: { wallet: Wallet; compact?: boolean }) {
  const t = useTranslations('wallets')
  const { canManage, ready } = useWallets()
  const [selected, setSelected] = useState<WalletAction | null>(null)
  const pending = useRef<WalletAction | null>(null)
  const actions = availableWalletActions(wallet.status)
  if (!canManage) return null
  if (!actions.length) return compact ? t('absent') : null

  return (
    <>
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
          aria-label={t('actionsFor', { wallet: wallet.merchant?.code ?? wallet.id })}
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
        <DropdownMenuContent align="end" className="min-w-48">
          {actions.map((action) => (
            <DropdownMenuItem
              key={action}
              variant={action === 'reset' ? 'destructive' : 'default'}
              onClick={() => {
                pending.current = action
              }}
            >
              {t(`actionNames.${action}`)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {selected && (
        <WalletActionDialog action={selected} wallet={wallet} onClose={() => setSelected(null)} />
      )}
    </>
  )
}

function WalletActionDialog({
  action,
  wallet,
  onClose,
}: {
  action: WalletAction
  wallet: Wallet
  onClose: () => void
}) {
  const t = useTranslations('wallets')
  const locale = useLocale()
  const { runAction } = useWallets()
  const [reason, setReason] = useState('')
  const [amount, setAmount] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<ReturnType<typeof runAction>>(null)
  const adjustment = action === 'credit' || action === 'debit'
  const money = (value: string) => walletMoney(locale, wallet.currency, value)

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
          <DialogDescription>
            {t(`actionHelp.${action}`, { amount: money(sandboxBalance) })}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (action === 'reset' && !confirmed) return
            const result = runAction(
              wallet.id,
              action,
              reason,
              adjustment ? amount.trim().replace(',', '.') : undefined,
            )
            if (result) {
              setError(result)
              return
            }
            toast.success(t('actionSaved'))
            onClose()
          }}
        >
          <p className="text-sm wrap-anywhere">
            {wallet.merchant?.name ?? wallet.id} · {t('available_balance')}:{' '}
            <strong>{money(wallet.available_balance)}</strong>
          </p>
          {adjustment && (
            <InputField
              label={t('amount', { currency: wallet.currency })}
              required
              inputMode="decimal"
              maxLength={21}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          )}
          <InputField
            label={t('reason')}
            required
            maxLength={240}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          {action === 'reset' && (
            <CheckboxField
              label={t('confirmReset')}
              required
              checked={confirmed}
              onCheckedChange={setConfirmed}
            />
          )}
          <p className="text-xs text-muted-foreground">{t('localOnly')}</p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`actionErrors.${error}`)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              variant={action === 'reset' ? 'destructive' : 'default'}
              disabled={action === 'reset' && !confirmed}
            >
              {t(`actionNames.${action}`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
