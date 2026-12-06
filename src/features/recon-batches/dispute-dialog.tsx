'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { SelectField, TextareaField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { compareDecimals } from '@/lib/decimal-money'
import {
  type Command,
  canAdjustInternal,
  type Dispute,
  operators,
  resolutions,
} from './dispute-model'
import type { Item } from './model'
import { useBatches } from './provider'

export function DisputeDialog({
  dispute,
  item,
  action,
  onClose,
}: {
  dispute: Dispute
  item: Item
  action: Command['action']
  onClose: () => void
}) {
  const t = useTranslations('reconDisputes')
  const { act } = useBatches()
  const [revision] = useState(dispute.revision)
  const [target, setTarget] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState<ReturnType<typeof act>>(null)
  const needText = action === 'notes' || action === 'escalate' || action === 'resolve'
  const needTarget = action !== 'investigate' && action !== 'notes'
  const targetLabel = t(
    action === 'resolve' ? 'resolution' : action === 'escalate' ? 'escalatedTo' : 'owner',
  )
  const noteLabel = t(
    action === 'resolve' ? 'resolutionNotes' : action === 'escalate' ? 'reason' : 'note',
  )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(`actions.${action}`)}</DialogTitle>
          <DialogDescription>{t('noImpact')}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            const command: Command =
              action === 'assign'
                ? { action, assigned_to: target }
                : action === 'escalate'
                  ? { action, escalated_to: target, reason: text }
                  : action === 'resolve'
                    ? {
                        action,
                        resolution_type: target as (typeof resolutions)[number],
                        resolution_notes: text,
                      }
                    : action === 'notes'
                      ? { action, notes: text }
                      : { action }
            const result = act(dispute.id, revision, command)
            if (result) {
              setError(result)
              return
            }
            toast.success(t('saved'))
            onClose()
          }}
        >
          {needTarget && (
            <div className="grid gap-1 text-sm">
              <SelectField
                label={targetLabel}
                required
                placeholder={t('choose')}
                value={target || null}
                onChange={setTarget}
                options={
                  action === 'resolve'
                    ? resolutions.map((value) => ({
                        value,
                        label: t(`resolutions.${value}`),
                        disabled:
                          (value === 'ADJUSTED_INTERNAL' && !canAdjustInternal(item)) ||
                          (value === 'WRITE_OFF' &&
                            compareDecimals(dispute.amount_at_stake, '0') <= 0),
                      }))
                    : operators.map(({ id, name }) => ({
                        value: id,
                        label: name,
                        disabled: dispute.assigned_to?.id === id,
                      }))
                }
              />
              {action === 'resolve' && (
                <p className="text-xs text-muted-foreground">{t('evidenceHint')}</p>
              )}
            </div>
          )}
          {needText && (
            <TextareaField
              label={noteLabel}
              required
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${error}`)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={(needTarget && !target) || (needText && !text.trim())}>
              {t('confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
