import type { SortingState } from '@tanstack/react-table'

export function transactionSortLabel(sorting: SortingState) {
  const primarySort = sorting[0]
  return sorting.length !== 1
    ? 'custom'
    : primarySort?.id === 'created_at'
      ? primarySort.desc
        ? 'newest'
        : 'oldest'
      : primarySort?.id === 'amount'
        ? primarySort.desc
          ? 'amount_desc'
          : 'amount_asc'
        : 'custom'
}

export function transactionSorting(value: string): SortingState {
  return [
    {
      id: value.startsWith('amount') ? 'amount' : 'created_at',
      desc: value === 'newest' || value === 'amount_desc',
    },
  ]
}
