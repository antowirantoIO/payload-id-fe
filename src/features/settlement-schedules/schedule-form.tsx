'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { InputField, SelectField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useRouter } from '@/i18n/navigation'
import {
  channelCodes,
  type ScheduleInput,
  scheduleHref,
  scheduleModes,
  scheduleTypes,
  type WindowInput,
} from './model'
import { useSchedules } from './provider'

const defaultWindow = {
  cutoff_time_start: '00:00',
  cutoff_time_end: '23:59',
  settle_at_time: '15:00',
}
const timeFields = {
  cutoff_time_start: 'cutoffStart',
  cutoff_time_end: 'cutoffEnd',
  settle_at_time: 'settleAt',
} as const

export function ScheduleForm({ onClose }: { onClose: () => void }) {
  const t = useTranslations('settlementSchedules')
  const { merchant, records, create } = useSchedules()
  const router = useRouter()
  const configured = new Set(Array.from(records.values(), ({ config }) => config.channel_code))
  const available = channelCodes.filter((code) => !configured.has(code))
  const [channel, setChannel] = useState<ScheduleInput['channel_code'] | undefined>(available[0])
  const [type, setType] = useState<ScheduleInput['settlement_type']>('T+1')
  const [mode, setMode] = useState<ScheduleInput['settlement_mode']>('WALLET')
  const [windows, setWindows] = useState([{ id: 'first', values: defaultWindow }])
  const [error, setError] = useState<ReturnType<typeof create>['error']>()
  const realtime = type === 'T+0_REALTIME'

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('create')}</DialogTitle>
          <DialogDescription>{t('demo')}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!channel) return
            const result = create({
              merchant_id: merchant.id,
              tenant_id: merchant.tenantId,
              channel_code: channel,
              settlement_type: type,
              settlement_mode: realtime ? 'WALLET' : mode,
              windows: realtime ? [] : windows.map(({ values }) => values),
            })
            if (result.error) {
              setError(result.error)
              return
            }
            toast.success(t('saved'))
            onClose()
            router.push(scheduleHref(merchant.id, result.id))
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label={t('channel')}
              options={available.map((value) => ({ value, label: value }))}
              value={channel ?? null}
              onChange={setChannel}
            />
            <SelectField
              label={t('type')}
              options={scheduleTypes.map((value) => ({ value, label: value }))}
              value={type}
              onChange={setType}
            />
            <SelectField
              label={t('mode')}
              options={scheduleModes.map((value) => ({ value, label: t(`modes.${value}`) }))}
              value={realtime ? 'WALLET' : mode}
              disabled={realtime}
              onChange={setMode}
            />
          </div>
          {realtime ? (
            <p className="text-sm text-muted-foreground">{t('noWindows')}</p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('windowHelp')}</p>
              {windows.map(({ id, values }, index) => (
                <fieldset key={id} className="space-y-2 rounded-md border p-3">
                  <legend className="px-1 text-sm font-medium">
                    {t('windowNumber', { number: index + 1 })}
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(Object.keys(timeFields) as (keyof WindowInput)[]).map((key) => (
                      <InputField
                        key={key}
                        label={t(timeFields[key])}
                        type="time"
                        required
                        value={values[key]}
                        onChange={(e) => {
                          const value = e.target.value
                          setWindows((current) =>
                            current.map((item) =>
                              item.id === id
                                ? { ...item, values: { ...item.values, [key]: value } }
                                : item,
                            ),
                          )
                        }}
                      />
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setWindows((current) => current.filter((item) => item.id !== id))
                    }
                  >
                    {t('removeWindow', { number: index + 1 })}
                  </Button>
                </fieldset>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={windows.length >= 24}
                onClick={() => {
                  const id = crypto.randomUUID()
                  setWindows((current) => [...current, { id, values: defaultWindow }])
                }}
              >
                {t('addWindow')}
              </Button>
            </div>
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
            <Button type="submit" disabled={!channel}>
              {t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
