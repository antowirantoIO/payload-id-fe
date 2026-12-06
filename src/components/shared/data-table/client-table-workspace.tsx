'use client'

import type { SortingState } from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FieldConfig, type FilterGroup } from './filters'
import { applyTableFilter } from './lib/apply-filter'
import { TableWorkspace, type TableWorkspaceProps } from './table-workspace'

type Props<T> = Pick<
  TableWorkspaceProps<T>,
  'label' | 'data' | 'columns' | 'getRowId' | 'emptyMessage' | 'isLoading'
> & {
  searchLabel?: string
  searchValues: (row: T) => (string | null | undefined)[]
  sortBy: string
  sortLabels: [descending: string, ascending: string]
  fields: FieldConfig[]
  quickFields?: string[]
  groupRows?: (matches: T[], all: T[], descending: boolean) => T[]
}

export function ClientTableWorkspace<T>({
  data,
  searchLabel,
  searchValues,
  sortBy,
  sortLabels,
  fields,
  quickFields = [],
  groupRows,
  ...props
}: Props<T>) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [density, setDensity] = useState<'compact' | 'normal' | 'comfortable'>('normal')
  const [sorting, setSorting] = useState<SortingState>([{ id: sortBy, desc: !groupRows }])
  const descending = sorting[0]?.desc ?? false
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matching = applyTableFilter(
      query
        ? data.filter((row) =>
            searchValues(row).some((value) => value?.toLowerCase().includes(query)),
          )
        : data,
      filter,
    )
    return groupRows ? groupRows(matching, data, descending) : matching
  }, [data, search, searchValues, filter, groupRows, descending])
  return (
    <TableWorkspace
      {...props}
      data={rows}
      density={density}
      onDensityChange={setDensity}
      sorting={groupRows ? undefined : sorting}
      onSortingChange={groupRows ? undefined : setSorting}
      toolbar={{
        search,
        onSearch: setSearch,
        searchLabel,
        searchPlaceholder: searchLabel,
        filter,
        onFilter: setFilter,
        fields,
        quickFields,
        onReset: () => {
          setSearch('')
          setFilter(EMPTY_FILTER)
        },
        sort: sorting[0]?.id === sortBy ? (sorting[0].desc ? 'descending' : 'ascending') : 'custom',
        onSort: (value) => setSorting([{ id: sortBy, desc: value === 'descending' }]),
        sortOptions: [
          { value: 'descending', label: sortLabels[0] },
          { value: 'ascending', label: sortLabels[1] },
        ],
      }}
    />
  )
}
