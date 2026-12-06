'use client'

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useId, useRef, useState } from 'react'
import { DayPicker, TZDate } from 'react-day-picker'
import { enUS, id } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import {
  type DatePreset,
  type DateValues,
  datePickerValue,
  datePresets,
  presetDates,
  utcDay,
} from './date-picker-values'

function utcDate(day: string) {
  return new TZDate(`${day}T00:00:00Z`, 'UTC')
}

const calendarClasses = {
  month_grid: 'w-full table-fixed border-collapse text-center',
  weekday: 'h-7 p-0 text-xs font-normal min-[420px]:h-8 [&:nth-child(n+6)]:text-destructive',
  day: 'h-7 p-0 min-[420px]:h-8 [&:nth-child(n+6)]:text-destructive data-[outside=true]:opacity-45',
  day_button:
    'mx-auto grid size-7 max-w-full place-items-center rounded-full text-[13px] tabular-nums outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring min-[420px]:size-[30px]',
  range_start: '[&_button]:bg-primary [&_button]:text-primary-foreground',
  range_end: '[&_button]:bg-primary [&_button]:text-primary-foreground',
  range_middle: 'bg-primary/10 [&_button]:text-primary',
  selected:
    '[&:not([data-range-start]):not([data-range-end]):not([data-range-middle])_button]:bg-primary [&:not([data-range-start]):not([data-range-end]):not([data-range-middle])_button]:text-primary-foreground',
  today: 'font-semibold',
}

const choiceCount = 12

export function WorkspaceDatePicker({
  label,
  value,
  onChange,
  mode = 'range',
  time = 'optional',
  pill = false,
  compactLabel = false,
  triggerClassName,
}: {
  label: string
  value?: DateValues
  onChange: (value?: DateValues) => void
  mode?: 'single' | 'range'
  time?: 'optional' | 'required' | 'none'
  pill?: boolean
  compactLabel?: boolean
  triggerClassName?: string
}) {
  const t = useTranslations('table')
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  const clock = (stamp: string) => stamp.slice(11, 16)
  let summary = t('allDates')
  if (value?.[0]) {
    const start = date.format(utcDate(value[0].slice(0, 10)))
    const end = value[1] ? date.format(utcDate(value[1].slice(0, 10))) : ''
    summary =
      end &&
      (start !== end ||
        (clock(value[0]) && (clock(value[0]) !== '00:00' || clock(value[1] ?? '') !== '23:59')))
        ? `${start}${clock(value[0]) ? ` ${clock(value[0])}` : ''} – ${start === end ? '' : end}${clock(value[1] ?? '') ? ` ${clock(value[1] ?? '')}` : ''}`
        : mode === 'single' && clock(value[0])
          ? `${start} ${clock(value[0])}`
          : start
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant={value ? 'secondary' : 'outline'}
            size={pill ? 'toolbar' : 'sm'}
            shape={pill ? 'pill' : 'standard'}
            className={cn('max-w-full min-w-0', pill && 'h-[38px] px-3', triggerClassName)}
            aria-label={`${label}: ${summary}`}
          />
        }
      >
        <CalendarDays aria-hidden="true" className="size-3.5" />
        <span className="truncate">
          {compactLabel && !value?.[0] ? label : `${label}: ${summary}`}
        </span>
        <ChevronDown aria-hidden="true" className="ml-auto size-3" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className={cn(
          'max-h-[min(85dvh,var(--available-height))] max-w-[calc(100vw-1rem)] gap-0 overflow-auto rounded-[18px] p-0',
          mode === 'range' ? 'w-[400px]' : 'w-[266px]',
        )}
      >
        {open && (
          <DatePickerPanel
            label={label}
            value={value}
            mode={mode}
            time={time}
            onApply={(next) => {
              onChange(next)
              setOpen(false)
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

function DatePickerPanel({
  label,
  value,
  mode,
  time,
  onApply,
}: {
  label: string
  value?: DateValues
  mode: 'single' | 'range'
  time: 'optional' | 'required' | 'none'
  onApply: (value?: DateValues) => void
}) {
  const t = useTranslations('table')
  const locale = useLocale()
  const range = mode === 'range'
  const [days, setDays] = useState(() => {
    const today = utcDay(new Date())
    return {
      start: value?.[0]?.slice(0, 10) || today,
      end: range ? value?.[1]?.slice(0, 10) || today : '',
    }
  })
  const [month, setMonth] = useState<Date>(() => utcDate(days.start))
  const [view, setView] = useState<'days' | 'months' | 'years'>('days')
  const [firstYear, setFirstYear] = useState(0)
  const monthButton = useRef<HTMLButtonElement>(null)
  const yearButton = useRef<HTMLButtonElement>(null)
  const [pendingEnd, setPendingEnd] = useState(false)
  const [preset, setPreset] = useState<DatePreset | null>(null)
  const [setTime, setSetTime] = useState(
    time === 'required' || (time === 'optional' && Boolean(value?.[0].includes('T'))),
  )
  const [startTime, setStartTime] = useState(value?.[0].slice(11, 16) || '00:00')
  const [endTime, setEndTime] = useState(value?.[1]?.slice(11, 16) || '23:59')
  const timeId = useId()
  const year = month.getUTCFullYear()
  const monthIndex = month.getUTCMonth()
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const shortMonth = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
  const fullMonth = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
  const pickerDate = (y: number, m: number) => new TZDate(y, m, 1, 'UTC')
  const nextValue = datePickerValue({
    start: days.start,
    end: range ? days.end || days.start : undefined,
    startTime,
    endTime,
    includeTime: setTime,
  })

  function chooseDay(day: Date) {
    const selected = utcDay(day)
    setPreset(null)
    if (range && pendingEnd) {
      setDays(
        selected < days.start
          ? { start: selected, end: days.start }
          : { start: days.start, end: selected },
      )
      setPendingEnd(false)
    } else {
      setDays({ start: selected, end: range ? selected : '' })
      setPendingEnd(range)
    }
  }

  return (
    <div
      data-slot="workspace-date-picker"
      className={cn('grid', range && 'min-[420px]:grid-cols-[134px_minmax(0,1fr)]')}
    >
      <PopoverTitle className="sr-only">{label}</PopoverTitle>
      {range && (
        <div className="flex flex-col justify-between border-b p-1.5 min-[420px]:border-r min-[420px]:border-b-0">
          <div className="grid grid-cols-3 gap-0.5 min-[420px]:grid-cols-1">
            {datePresets.map((item) => (
              <Button
                key={item}
                variant={preset === item ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={preset === item}
                className="h-auto min-h-8 justify-start px-1 py-1 text-left text-xs whitespace-normal min-[420px]:px-2 min-[420px]:text-[13px]"
                onClick={() => {
                  const [start, end] = presetDates(item, new Date())
                  setDays({ start, end })
                  setMonth(utcDate(end))
                  setView('days')
                  setPendingEnd(false)
                  setPreset(item)
                  setStartTime('00:00')
                  setEndTime('23:59')
                }}
              >
                {t(item)}
              </Button>
            ))}
          </div>
          <p className="hidden px-1 pt-3 text-xs text-muted-foreground min-[420px]:block">
            {t(setTime ? 'pickDatesAndTime' : 'pickDates')}
          </p>
        </div>
      )}
      <div className="min-w-0">
        <div className="px-2 pt-1 min-[420px]:pb-2">
          <div className="flex items-center justify-between gap-1 text-primary min-[420px]:h-[34px]">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t('previousMonth')}
              onClick={() => setMonth(pickerDate(year, monthIndex - 1))}
            >
              <ChevronLeft />
            </Button>
            <Button
              ref={monthButton}
              variant="ghost"
              size="xs"
              aria-label={t('calendarMonth')}
              aria-pressed={view === 'months'}
              className="gap-1 px-1 text-[13px]"
              onClick={() => setView(view === 'months' ? 'days' : 'months')}
            >
              {shortMonth.format(month)} <ChevronDown aria-hidden="true" className="size-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t('nextMonth')}
              onClick={() => setMonth(pickerDate(year, monthIndex + 1))}
            >
              <ChevronRight />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t(view === 'years' ? 'previousYears' : 'previousYear')}
              onClick={() =>
                view === 'years'
                  ? setFirstYear(firstYear - choiceCount)
                  : setMonth(pickerDate(year - 1, monthIndex))
              }
            >
              <ChevronLeft />
            </Button>
            <Button
              ref={yearButton}
              variant="ghost"
              size="xs"
              aria-label={t('calendarYear')}
              aria-pressed={view === 'years'}
              className="gap-1 px-1 text-[13px]"
              onClick={() => {
                setFirstYear(year - Math.floor(choiceCount / 2))
                setView(view === 'years' ? 'days' : 'years')
              }}
            >
              {year} <ChevronDown aria-hidden="true" className="size-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t(view === 'years' ? 'nextYears' : 'nextYear')}
              onClick={() =>
                view === 'years'
                  ? setFirstYear(firstYear + choiceCount)
                  : setMonth(pickerDate(year + 1, monthIndex))
              }
            >
              <ChevronRight />
            </Button>
          </div>
          {view !== 'days' ? (
            <fieldset
              aria-label={t(view === 'months' ? 'calendarMonth' : 'calendarYear')}
              className="grid h-[196px] grid-cols-3 grid-rows-4 gap-1 py-1 min-[420px]:h-56"
            >
              {Array.from({ length: choiceCount }, (_, index) => {
                const isMonth = view === 'months'
                const optionYear = firstYear + index
                const optionMonth = pickerDate(year, index)
                const selected = isMonth ? index === monthIndex : optionYear === year
                return (
                  <Button
                    key={isMonth ? index : optionYear}
                    variant={selected ? 'default' : 'ghost'}
                    aria-label={isMonth ? fullMonth.format(optionMonth) : undefined}
                    aria-pressed={selected}
                    className="h-full px-1 text-[13px]"
                    onClick={() => {
                      setMonth(isMonth ? optionMonth : pickerDate(optionYear, monthIndex))
                      setView('days')
                      const trigger = isMonth ? monthButton : yearButton
                      trigger.current?.focus()
                    }}
                  >
                    {isMonth ? shortMonth.format(optionMonth) : optionYear}
                  </Button>
                )
              })}
            </fieldset>
          ) : (
            <DayPicker
              {...(range
                ? {
                    mode: 'range' as const,
                    selected: { from: utcDate(days.start), to: utcDate(days.end || days.start) },
                    onSelect: (_: unknown, day: Date) => chooseDay(day),
                  }
                : {
                    mode: 'single' as const,
                    selected: utcDate(days.start),
                    onSelect: (_: unknown, day: Date) => chooseDay(day),
                  })}
              month={month}
              onMonthChange={setMonth}
              timeZone="UTC"
              locale={locale === 'id' ? id : enUS}
              weekStartsOn={1}
              showOutsideDays
              fixedWeeks
              hideNavigation
              classNames={{ ...calendarClasses, month_caption: 'sr-only' }}
              formatters={{
                formatWeekdayName: (day) =>
                  new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(
                    day,
                  ),
              }}
            />
          )}
        </div>
        <div className="sticky bottom-0 z-10 space-y-1.5 border-t bg-popover px-3 py-2 min-[420px]:static">
          {time === 'optional' && (
            <div className="flex items-center gap-2">
              <Switch id={timeId} checked={setTime} onCheckedChange={setSetTime} />
              <Label htmlFor={timeId} className="text-xs">
                {t('setTime')} (UTC)
              </Label>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-1.5">
            <div className="grid gap-0.5 text-xs text-muted-foreground">
              {t(range ? 'dateFrom' : 'dateOn', { date: date.format(utcDate(days.start)) })}
              {setTime && time !== 'none' && (
                <Input
                  aria-label={t('startTimeUtc')}
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  maxLength={5}
                  placeholder="HH:MM"
                  className="h-8 w-[68px] px-1 text-center text-sm tabular-nums"
                />
              )}
            </div>
            {range && (
              <>
                <span aria-hidden="true" className="pb-1 text-muted-foreground">
                  –
                </span>
                <div className="grid gap-0.5 text-xs text-muted-foreground">
                  {t('dateTo', { date: date.format(utcDate(days.end || days.start)) })}
                  {setTime && time !== 'none' && (
                    <Input
                      aria-label={t('endTimeUtc')}
                      value={endTime}
                      onChange={(event) => setEndTime(event.target.value)}
                      maxLength={5}
                      placeholder="HH:MM"
                      className="h-8 w-[68px] px-1 text-center text-sm tabular-nums"
                    />
                  )}
                </div>
              </>
            )}
            <Button
              size="sm"
              shape="pill"
              className="ml-auto h-8"
              disabled={!nextValue}
              onClick={() => onApply(nextValue)}
            >
              {t('apply')}
            </Button>
          </div>
          {!nextValue && (
            <p role="status" className="text-xs text-destructive">
              {t('invalidPeriod')}
            </p>
          )}
          {value && (
            <Button variant="ghost" size="xs" onClick={() => onApply(undefined)}>
              {t('clearDates')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
