'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { type Event, eventLog, eventSchema, project, type Workspace } from './model'

type StripMeta<T> = T extends Event ? Omit<T, 'id' | 'at'> : never
export type Command = StripMeta<Event>

function usePricingState(workspace: Workspace) {
  const key = `pricing-demo-v1:${workspace.scope}`
  const [state, setState] = useState<{ key: string; events: Event[] }>()
  const events = state?.key === key ? state.events : null
  useEffect(() => {
    let stored: Event[] = []
    try {
      stored = eventLog.safeParse(JSON.parse(sessionStorage.getItem(key) ?? '[]')).data ?? []
    } catch {
      /* Use fixtures. */
    }
    setState({ key, events: stored })
  }, [key])
  const snapshot = useMemo(() => project(workspace, events ?? []), [workspace, events])
  function commit(next: Event[]) {
    setState({ key, events: next })
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* In-memory fallback. */
    }
  }
  function submit(command: Command) {
    if (!events) return { error: 'stale' } as const
    const event = eventSchema.safeParse({
      ...command,
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
    })
    if (!event.success) return { error: 'invalid' } as const
    const error = project(workspace, events).apply(event.data)
    if (error) return { error } as const
    commit([...events, event.data])
    return { id: event.data.id }
  }
  function importRules(drafts: unknown[], save: boolean) {
    if (!events) return []
    const simulation = project(workspace, events)
    const accepted: Event[] = []
    const result = drafts.map((draft) => {
      const event = eventSchema.safeParse({
        action: 'create',
        draft,
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
      })
      if (!event.success) return 'invalid' as const
      const error = simulation.apply(event.data)
      if (!error) accepted.push(event.data)
      return error
    })
    if (save && accepted.length) commit([...events, ...accepted])
    return result
  }
  return {
    workspace,
    rows: snapshot.rows,
    history: snapshot.history,
    ready: events !== null,
    submit,
    importRules,
  }
}

const Context = createContext<ReturnType<typeof usePricingState> | null>(null)
export function PricingProvider({
  children,
  workspace,
}: {
  children: ReactNode
  workspace: Workspace
}) {
  return <Context.Provider value={usePricingState(workspace)}>{children}</Context.Provider>
}
export function usePricing() {
  const context = useContext(Context)
  if (!context) throw new Error('PricingProvider is required')
  return context
}
