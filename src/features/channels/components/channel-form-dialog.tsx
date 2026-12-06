'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  type Channel,
  type ChannelDraft,
  channelCategories,
  channelDirections,
  channelStatuses,
} from '../lib/model'

export function ChannelFormDialog({
  initial,
  onClose,
  onSubmit,
}: {
  initial: Channel | ChannelDraft
  onClose: () => void
  onSubmit: (draft: ChannelDraft) => string | null
}) {
  const t = useTranslations('channels')
  const [draft, setDraft] = useState<ChannelDraft>({
    code: initial.code,
    name: initial.name,
    category: initial.category,
    direction: initial.direction,
    currency: initial.currency,
    status: initial.status,
  })
  const [error, setError] = useState('')
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(initial.code ? 'edit' : 'create')}</DialogTitle>
          <DialogDescription>{t(initial.code ? 'editDetails' : 'createDetails')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-x-6 gap-y-5 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            const result = onSubmit(draft)
            if (result) {
              setError(result)
              return
            }
            onClose()
          }}
        >
          {(['code', 'name', 'currency'] as const).map((field) => (
            <div className="grid gap-2" key={field}>
              <Label htmlFor={`channel-${field}`}>{t(field)}</Label>
              <Input
                id={`channel-${field}`}
                required
                maxLength={field === 'currency' ? 3 : 120}
                disabled={field === 'code' && !!initial.code}
                value={draft[field]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    [field]:
                      field === 'currency' ? event.target.value.toUpperCase() : event.target.value,
                  }))
                }
              />
            </div>
          ))}
          <div className="grid gap-2">
            <Label htmlFor="channel-category">{t('category')}</Label>
            <Select
              value={draft.category}
              items={channelCategories.map((value) => ({ value, label: t(`categories.${value}`) }))}
              onValueChange={(value) => {
                if (channelCategories.some((item) => item === value))
                  setDraft((current) => ({
                    ...current,
                    category: value as ChannelDraft['category'],
                  }))
              }}
            >
              <SelectTrigger id="channel-category" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {channelCategories.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`categories.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="channel-direction">{t('direction')}</Label>
            <Select
              value={draft.direction}
              items={channelDirections.map((value) => ({ value, label: t(`directions.${value}`) }))}
              onValueChange={(value) => {
                if (channelDirections.some((item) => item === value))
                  setDraft((current) => ({
                    ...current,
                    direction: value as ChannelDraft['direction'],
                  }))
              }}
            >
              <SelectTrigger id="channel-direction" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {channelDirections.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`directions.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="channel-status">{t('status')}</Label>
            <Select
              value={draft.status}
              items={channelStatuses.map((value) => ({ value, label: t(`statuses.${value}`) }))}
              onValueChange={(value) => {
                if (channelStatuses.some((item) => item === value))
                  setDraft((current) => ({ ...current, status: value as ChannelDraft['status'] }))
              }}
            >
              <SelectTrigger id="channel-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {channelStatuses.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`statuses.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(error)}
            </p>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button size="toolbar" type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button size="toolbar" type="submit">
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
