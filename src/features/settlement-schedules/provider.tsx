'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import {
  projectSchedules,
  type ScheduleDetail,
  type ScheduleEvent,
  type ScheduleInput,
  type ScheduleMerchant,
  scheduleEvents,
  validateSchedule,
} from './model'

function useScheduleState({
  base,
  merchant,
  canWrite,
  scope,
}: {
  base: ScheduleDetail[]
  merchant: ScheduleMerchant
  canWrite: boolean
  scope: string
}) {
  const key = `schedule-demo-v2:${scope}`
  const [events, setEvents] = useState<ScheduleEvent[] | null>(null)
  useEffect(() => {
    try {
      const parsed = scheduleEvents.safeParse(JSON.parse(sessionStorage.getItem(key) ?? '[]'))
      setEvents(parsed.success ? parsed.data : [])
    } catch {
      setEvents([])
    }
  }, [key])
  const records = useMemo(
    () => projectSchedules(base, events ?? [], [merchant], canWrite),
    [base, events, merchant, canWrite],
  )
  function save(event: ScheduleEvent) {
    const next = [...(events ?? []), event]
    setEvents(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* In-memory fallback. */
    }
  }
  function create(input: ScheduleInput) {
    if (!canWrite || !events) return { error: 'missing' } as const
    const error = validateSchedule(input, [merchant], records.values())
    if (error) return { error } as const
    const id = crypto.randomUUID()
    save({
      kind: 'create',
      id,
      at: new Date().toISOString(),
      input,
      windowIds: input.windows.map(() => crypto.randomUUID()),
    })
    return { id } as const
  }
  function remove(id: string) {
    if (!canWrite || !events || !records.has(id)) return false
    save({ kind: 'delete', id, at: new Date().toISOString() })
    return true
  }
  return {
    records,
    merchant,
    canWrite,
    ready: events !== null,
    create,
    remove,
  }
}

const ScheduleContext = createContext<ReturnType<typeof useScheduleState> | null>(null)

export function ScheduleProvider({
  children,
  ...props
}: Parameters<typeof useScheduleState>[0] & { children: ReactNode }) {
  return (
    <ScheduleContext.Provider value={useScheduleState(props)}>{children}</ScheduleContext.Provider>
  )
}

export function useSchedules() {
  const context = useContext(ScheduleContext)
  if (!context) throw new Error('ScheduleProvider is required')
  return context
}
