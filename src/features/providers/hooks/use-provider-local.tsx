'use client'
import { createContext, type ReactNode, useContext } from 'react'
import { usePartnerDemoState } from '@/lib/workspace/use-partner-demo-state'
import {
  createProvider,
  demoProviderListSchema,
  makeProviders,
  type Provider,
  type ProviderInput,
  type ProviderStatus,
  testProviderConnection,
  transitionProvider,
  updateProvider,
  validateProvider,
} from '../lib/model'

const parse = (value: unknown) => demoProviderListSchema.safeParse(value).data
function useProviderState(permissions: string[], scope: string) {
  const {
    value: rows,
    ready,
    current,
    commit,
  } = usePartnerDemoState<Provider[]>(`partners.providers.v1:${scope}`, makeProviders, parse)
  const can = (permission: string) => permissions.includes(permission)
  const save = (input: ProviderInput, id?: string) => {
    if (!ready || !can(id ? 'provider.update' : 'provider.create'))
      return { errors: { required: 'forbidden' } }
    const row = current.current.find((item) => item.id === id)
    if (id && (!row || row.deleted_at)) return { errors: { required: 'forbidden' } }
    const errors = validateProvider(input, current.current, id)
    if (Object.keys(errors).length) return { errors }
    const at = new Date().toISOString()
    const saved = row
      ? updateProvider(row, input, at)
      : createProvider(input, crypto.randomUUID(), at)
    commit(
      row
        ? current.current.map((item) => (item.id === id ? saved : item))
        : [saved, ...current.current],
    )
    return { errors: {}, id: saved.id }
  }
  const act = (id: string, action: 'delete' | 'restore' | ProviderStatus) => {
    if (!ready || !can(action === 'delete' ? 'provider.delete' : 'provider.update')) return false
    const old = current.current.find((row) => row.id === id)
    if (!old) return false
    const at = new Date().toISOString()
    const next = transitionProvider(old, action, at)
    return next !== old && commit(current.current.map((row) => (row.id === id ? next : row)))
  }
  const test = (id: string) => {
    const row = current.current.find((item) => item.id === id)
    if (!ready || !can('provider.update') || !row || row.deleted_at) return
    const result = testProviderConnection(row)
    const at = new Date().toISOString()
    commit(
      current.current.map((item) =>
        item.id === id
          ? {
              ...item,
              local_check: result,
              history: [...item.history, { at, message: 'localChecked' }],
            }
          : item,
      ),
    )
    return result
  }
  const credential = (id: string, name: string, remove: boolean) => {
    const row = current.current.find((entry) => entry.id === id)
    if (
      !ready ||
      !row ||
      row.deleted_at ||
      row.credential_keys.includes(name) !== remove ||
      !can(remove ? 'provider_credential.delete' : 'provider_credential.create') ||
      !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(name)
    )
      return false
    const at = new Date().toISOString()
    return commit(
      current.current.map((row) =>
        row.id !== id || row.deleted_at
          ? row
          : {
              ...row,
              credential_keys: remove
                ? row.credential_keys.filter((key) => key !== name)
                : [...new Set([...row.credential_keys, name])],
              updated_at: at,
              history: [...row.history, { at, message: 'credentialUpdated' }],
            },
      ),
    )
  }
  return {
    rows,
    ready,
    save,
    changeStatus: (id: string, status: ProviderStatus) => act(id, status),
    remove: (id: string) => act(id, 'delete'),
    restore: (id: string) => act(id, 'restore'),
    test,
    credential,
  }
}

const ProviderContext = createContext<ReturnType<typeof useProviderState> | null>(null)

export function ProviderDemoProvider({
  children,
  permissions,
  scope,
}: {
  children: ReactNode
  permissions: string[]
  scope: string
}) {
  return (
    <ProviderContext.Provider value={useProviderState(permissions, scope)}>
      {children}
    </ProviderContext.Provider>
  )
}

export function useProviderLocal() {
  const value = useContext(ProviderContext)
  if (!value) throw new Error('ProviderDemoProvider is required')
  return value
}
