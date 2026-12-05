'use client'

import type {
  ColumnPinningState,
  RowSelectionState,
  SortingState,
  VisibilityState,
} from '@tanstack/react-table'
import { useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import type { MerchantStatus } from '../lib/model'

type Density = 'normal' | 'compact' | 'comfortable'
const defaultVisibility = { legal_name: false, updated_at: false }
const defaultPinning = { left: ['select', 'code'], right: [] }

// Table preferences are local to this page.
export function useMerchantWorkspace() {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [sorting, setSorting] = useState<SortingState>([{ id: 'created_at', desc: true }])
  const [visibility, setVisibility] = useState<VisibilityState>(defaultVisibility)
  const [pinning, setPinning] = useState<ColumnPinningState>(defaultPinning)
  const [density, setDensity] = useState<Density>('normal')
  const [notice, setNotice] = useState('')
  const [change, setChange] = useState<{ ids: string[]; status: MerchantStatus } | null>(null)
  const sort =
    sorting.length !== 1
      ? 'custom'
      : sorting[0]?.id === 'created_at'
        ? sorting[0].desc
          ? 'newest'
          : 'oldest'
        : sorting[0]?.id === 'name'
          ? sorting[0].desc
            ? 'name_desc'
            : 'name_asc'
          : 'custom'
  function resetFilters() {
    setSearch('')
    setFilter(EMPTY_FILTER)
    setSelection({})
  }
  return {
    search,
    setSearch,
    filter,
    setFilter,
    selection,
    setSelection,
    sorting,
    setSorting,
    visibility,
    setVisibility,
    pinning,
    setPinning,
    density,
    setDensity,
    notice,
    setNotice,
    change,
    setChange,
    sort,
    resetFilters,
  }
}
