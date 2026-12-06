'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import {
  type Command,
  type DisputeEvent,
  disputeEvent,
  disputeLog,
  projectDisputes,
  validateCommand,
} from './dispute-model'
import {
  type BatchRecord,
  eventLog,
  eventSchema,
  type Party,
  type Permissions,
  type ProviderRow,
  project,
  type ReconEvent,
  type Tenant,
} from './model'

type Workspace = {
  scope: string
  base: BatchRecord[]
  tenant: Tenant
  providers: Party[]
  permissions: Permissions
  canResolve: boolean
}
type RunInput = { provider_id: string; recon_date: string } & (
  { kind: 'trigger' } | { kind: 'import'; file: string; rows: ProviderRow[] }
)

function useWorkspace({ scope, base, tenant, providers, permissions, canResolve }: Workspace) {
  const key = `recon-batches-demo-v1:${scope}`
  const disputeKey = `recon-disputes-demo-v1:${scope}`
  const [events, setEvents] = useState<ReconEvent[] | null>(null)
  const [disputeEvents, setDisputeEvents] = useState<DisputeEvent[] | null>(null)
  useEffect(() => {
    try {
      const parsed = eventLog.safeParse(JSON.parse(sessionStorage.getItem(key) ?? '[]'))
      setEvents(parsed.success ? parsed.data : [])
    } catch {
      setEvents([])
    }
  }, [key])
  useEffect(() => {
    try {
      const parsed = disputeLog.safeParse(JSON.parse(sessionStorage.getItem(disputeKey) ?? '[]'))
      setDisputeEvents(parsed.success ? parsed.data : [])
    } catch {
      setDisputeEvents([])
    }
  }, [disputeKey])
  const batches = useMemo(
    () => project(base, events ?? [], tenant, providers, permissions),
    [base, events, tenant, providers, permissions],
  )
  function run(input: RunInput) {
    if (
      !events ||
      !permissions[input.kind] ||
      !providers.some(({ id }) => id === input.provider_id)
    )
      return null
    const parsed = eventSchema.safeParse({
      ...input,
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
    })
    if (!parsed.success) return null
    const next = [...events, parsed.data]
    setEvents(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* In-memory fallback. */
    }
    return parsed.data.id
  }
  const disputes = useMemo(
    () => projectDisputes(batches.values(), disputeEvents ?? [], canResolve),
    [batches, disputeEvents, canResolve],
  )
  function act(id: string, revision: string | null, command: Command) {
    if (!canResolve || !disputeEvents || !events) return 'unavailable' as const
    const record = disputes.get(id)
    if (!record) return 'unavailable' as const
    const parsed = disputeEvent.safeParse({
      id: crypto.randomUUID(),
      disputeId: id,
      revision,
      at: new Date().toISOString(),
      command,
    })
    if (!parsed.success) return 'invalid' as const
    const error = validateCommand(record.dispute, record.item, parsed.data.command, revision)
    if (error) return error
    const next = [...disputeEvents, parsed.data]
    setDisputeEvents(next)
    try {
      sessionStorage.setItem(disputeKey, JSON.stringify(next))
    } catch {
      /* In-memory fallback. */
    }
    return null
  }
  return {
    batches,
    disputes,
    providers,
    permissions,
    canResolve,
    ready: events !== null && disputeEvents !== null,
    run,
    act,
  }
}

const Context = createContext<ReturnType<typeof useWorkspace> | null>(null)
export function BatchProvider({ children, ...workspace }: Workspace & { children: ReactNode }) {
  return <Context.Provider value={useWorkspace(workspace)}>{children}</Context.Provider>
}

export function useBatches() {
  const value = useContext(Context)
  if (!value) throw new Error('BatchProvider is required')
  return value
}
