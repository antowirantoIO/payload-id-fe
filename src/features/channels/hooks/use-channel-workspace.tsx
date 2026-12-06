'use client'
import { createContext, type ReactNode, useContext, useState } from 'react'
import { usePartnerDemoState } from '@/lib/workspace/use-partner-demo-state'
import { channelListSchema } from '../contracts'
import {
  type Channel,
  type ChannelDraft,
  makeChannels,
  saveChannel,
  transitionChannel,
} from '../lib/model'

const parse = (value: unknown) => channelListSchema.safeParse(value).data
function useChannelState(permissions: string[], scope: string) {
  const {
    value: rows,
    current,
    ready,
    commit,
  } = usePartnerDemoState(`partners.channels.v1:${scope}`, makeChannels, parse)
  const [notice, setNotice] = useState('')
  const can = (action: 'create' | 'update' | 'delete') => permissions.includes(`channel.${action}`)
  const save = (draft: ChannelDraft, id?: string) => {
    if (!ready || !can(id ? 'update' : 'create')) return { error: 'forbidden' }
    const savedId = id ?? crypto.randomUUID()
    const result = saveChannel(current.current, draft, id, savedId, new Date().toISOString())
    if (result.error) return { error: result.error }
    commit(result.rows)
    setNotice('saved')
    return { id: savedId }
  }
  const act = (id: string, action: 'archive' | 'restore' | Channel['status']) => {
    if (!ready || !can(action === 'archive' ? 'delete' : 'update')) return false
    const before = current.current
    const next = transitionChannel(before, id, action, new Date().toISOString())
    if (!next.some((row, index) => row !== before[index])) return false
    commit(next)
    setNotice(
      action === 'archive' ? 'deleted' : action === 'restore' ? 'restored' : 'statusUpdated',
    )
    return true
  }
  return {
    rows,
    ready,
    save,
    act,
    notice,
    setNotice,
    can,
    canViewMappings: permissions.includes('provider_channel.view'),
  }
}

const ChannelContext = createContext<ReturnType<typeof useChannelState> | null>(null)

export function ChannelDemoProvider({
  children,
  permissions,
  scope,
}: {
  children: ReactNode
  permissions: string[]
  scope: string
}) {
  return (
    <ChannelContext.Provider value={useChannelState(permissions, scope)}>
      {children}
    </ChannelContext.Provider>
  )
}

export function useChannelWorkspace() {
  const value = useContext(ChannelContext)
  if (!value) throw new Error('ChannelDemoProvider is required')
  return value
}
