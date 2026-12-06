'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Payout, PayoutAction } from '../contracts'
import { loadMockPayouts } from '../lib/mock'
import { applyPayoutAction, canTakeAction, type PayoutAccess } from '../lib/model'

type DemoChanges = Record<string, Payout>
const emptyChanges: DemoChanges = {}

function changesKey(userId: string) {
  return ['payout-demo-changes', userId] as const
}

function usePayoutChanges(userId: string) {
  return useQuery({
    queryKey: changesKey(userId),
    queryFn: () => emptyChanges,
    initialData: emptyChanges,
    enabled: false,
  }).data
}

export function usePayoutWorkspace(userId: string) {
  const query = useQuery({
    queryKey: ['payout-transactions', userId],
    queryFn: ({ signal }) => loadMockPayouts(signal),
    staleTime: Infinity,
    retry: false,
  })
  const changes = usePayoutChanges(userId)
  const data = useMemo(
    () => query.data?.map((row) => changes[row.id] ?? row),
    [query.data, changes],
  )
  return { ...query, data }
}

export function usePayoutDetail(userId: string, payout: Payout, access: PayoutAccess) {
  const changes = usePayoutChanges(userId)
  const queryClient = useQueryClient()
  return {
    row: changes[payout.id] ?? payout,
    update(action: PayoutAction) {
      queryClient.setQueryData<DemoChanges>(changesKey(userId), (previous = emptyChanges) => {
        const row = previous[payout.id] ?? payout
        if (!canTakeAction(row, action, access)) return previous
        return { ...previous, [row.id]: applyPayoutAction(row, action, access) }
      })
    },
  }
}
