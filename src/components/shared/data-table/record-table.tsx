'use client'

import type { SortingState } from '@tanstack/react-table'
import { type ReactNode, useState } from 'react'
import { RecordCard } from '@/components/shared/record-layout'
import { TableWorkspace, type TableWorkspaceProps } from './table-workspace'

type Props<T> = Pick<
  TableWorkspaceProps<T>,
  'data' | 'columns' | 'getRowId' | 'emptyMessage' | 'isLoading'
> & {
  title: string
  description?: string
  sortBy?: string
  actions?: ReactNode
}

/** Related records share the list table without inheriting its page chrome. */
export function RecordTable<T>({ title, description, sortBy, actions, ...props }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(sortBy ? [{ id: sortBy, desc: true }] : [])

  return (
    <RecordCard title={title} description={description} actions={actions}>
      <TableWorkspace
        {...props}
        label={title}
        embedded
        summaryBand={false}
        sorting={sorting}
        onSortingChange={setSorting}
        pageSizeOptions={[5, 10, 20, 50]}
      />
    </RecordCard>
  )
}
