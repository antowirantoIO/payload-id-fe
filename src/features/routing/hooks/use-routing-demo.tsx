'use client'

import { createContext, type ReactNode, useContext } from 'react'
import { z } from 'zod'
import { usePartnerDemoState } from '@/lib/workspace/use-partner-demo-state'
import {
  deleteRouting,
  makeRoutingFixtures,
  restoreRouting,
  saveRouting,
  updateRoutingStatus,
} from '../lib/model'
import { type RoutingInput, type RoutingStatus, routingRecordSchema } from '../schemas/contracts'

const snapshot = z.object({
  rows: z.array(routingRecordSchema),
  deleted: z.array(routingRecordSchema),
})
const parse = (data: unknown) => snapshot.safeParse(data).data
const seed = (): z.infer<typeof snapshot> => ({ rows: makeRoutingFixtures(), deleted: [] })
function useRoutingState(scope: string, permissions: string[]) {
  const { value, current, ready, commit } = usePartnerDemoState(
    `partners.routing.v1:${scope}`,
    seed,
    parse,
  )
  const can = (action: string) =>
    ready && permissions.includes(`merchant_provider_channel.${action}`)
  return {
    ...value,
    ready,
    save: (input: RoutingInput, id?: string) => {
      const { rows } = current.current
      if (!can(id ? 'update' : 'create') || (id && !rows.some((row) => row.id === id))) return
      const next = saveRouting(rows, input, id)
      commit({ ...current.current, rows: next })
      return id ? next.find((row) => row.id === id) : next[0]
    },
    changeStatus: (id: string, status: RoutingStatus) => {
      const { rows } = current.current
      return (
        can('update') &&
        rows.some((row) => row.id === id && row.status !== status) &&
        commit({ ...current.current, rows: updateRoutingStatus(rows, id, status) })
      )
    },
    remove: (id: string) => {
      const { rows, deleted } = current.current
      const row = rows.find((item) => item.id === id)
      return (
        can('delete') &&
        !!row &&
        commit({ rows: deleteRouting(rows, id), deleted: [row, ...deleted] })
      )
    },
    restore: (id: string) => {
      const { rows, deleted } = current.current
      const row = deleted.find((item) => item.id === id)
      if (!can('update') || !row) return false
      return commit({
        rows: restoreRouting(rows, row),
        deleted: deleted.filter((item) => item.id !== id),
      })
    },
  }
}
const RoutingContext = createContext<ReturnType<typeof useRoutingState> | null>(null)
export function RoutingDemoProvider({
  children,
  scope,
  permissions,
}: {
  children: ReactNode
  scope: string
  permissions: string[]
}) {
  return (
    <RoutingContext.Provider value={useRoutingState(scope, permissions)}>
      {children}
    </RoutingContext.Provider>
  )
}
export function useRoutingDemo() {
  const value = useContext(RoutingContext)
  if (!value) throw new Error('RoutingDemoProvider is required')
  return value
}
