'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import {
  exportSchema,
  fixture,
  jobRecord,
  merchantAllowed,
  scheduleRecord,
  scheduleSchema,
  type Workspace,
} from './model'

const schema = z.object({
  schedules: z.array(scheduleRecord).max(100),
  jobs: z.array(jobRecord).max(100),
})
type State = z.infer<typeof schema>
const empty: State = { schedules: [], jobs: [] }

function useReportState(workspace: Workspace) {
  const key = `reports-v1:${workspace.scope}`
  const [state, setState] = useState<State>()
  useEffect(() => {
    try {
      setState(schema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null')).data ?? empty)
    } catch {
      setState(empty)
    }
  }, [key])
  const data = useMemo(() => fixture(workspace), [workspace])
  function commit(value: State) {
    setState(value)
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* In-memory fallback */
    }
  }
  function enqueue(raw: unknown) {
    if (!workspace.export || !state || state.jobs.length >= 100) return null
    const parsed = exportSchema.safeParse(raw)
    if (!parsed.success || !merchantAllowed(workspace, parsed.data.merchant_id)) return null
    const job = { ...parsed.data, id: crypto.randomUUID(), created_at: Date.now() }
    commit({ ...state, jobs: [job, ...state.jobs] })
    return job.id
  }
  function createSchedule(raw: unknown) {
    if (!workspace.schedule || !state || state.schedules.length >= 100) return false
    const parsed = scheduleSchema.safeParse(raw)
    if (!parsed.success) return false
    commit({
      ...state,
      schedules: [
        { ...parsed.data, id: crypto.randomUUID(), created_at: new Date().toISOString() },
        ...state.schedules,
      ],
    })
    return true
  }
  function deleteSchedule(id: string) {
    if (!workspace.schedule || !state?.schedules.some((schedule) => schedule.id === id))
      return false
    commit({ ...state, schedules: state.schedules.filter((schedule) => schedule.id !== id) })
    return true
  }
  return {
    workspace,
    data,
    ready: !!state,
    jobs: workspace.export
      ? (state?.jobs.filter((job) => merchantAllowed(workspace, job.merchant_id)) ?? empty.jobs)
      : empty.jobs,
    schedules: workspace.read ? (state?.schedules ?? empty.schedules) : empty.schedules,
    enqueue,
    createSchedule,
    deleteSchedule,
  }
}

const Context = createContext<ReturnType<typeof useReportState> | null>(null)
export function ReportsProvider({
  workspace,
  children,
}: {
  workspace: Workspace
  children: ReactNode
}) {
  return <Context.Provider value={useReportState(workspace)}>{children}</Context.Provider>
}
export function useReports() {
  const context = useContext(Context)
  if (!context) throw new Error('ReportsProvider is required')
  return context
}
