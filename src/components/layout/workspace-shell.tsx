'use client'

import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { profileOptions } from '@/features/account/client'
import { Sidebar } from './sidebar'
import { Topbar } from './topbar'

export type WorkspaceIdentity = { email?: string | null; name?: string | null }

/** Persistent chrome only; page and API access is enforced independently on the server. */
export function WorkspaceShell({
  children,
  identity,
}: {
  children: ReactNode
  identity?: WorkspaceIdentity
}) {
  const { data: profile } = useQuery(profileOptions())
  const account = {
    email: profile?.email ?? identity?.email ?? '',
    name: profile?.name ?? identity?.name,
    profile,
  }
  return (
    <div className="portal-canvas flex min-h-svh">
      <Sidebar {...account} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar {...account} />
        <main id="main" className="min-w-0 flex-1">
          <div className="w-full min-w-0 px-4 py-4 lg:px-[23px]">{children}</div>
        </main>
        <footer className="flex min-h-[54px] items-center px-4 text-xs text-muted-foreground lg:px-[23px]">
          Payloads
        </footer>
      </div>
    </div>
  )
}
