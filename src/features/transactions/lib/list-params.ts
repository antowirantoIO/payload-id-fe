import type { SortingState } from '@tanstack/react-table'
import type { FilterCondition, FilterGroup } from '@/components/shared/data-table/filters'

export const emptyExtraFilters = { channel_code: '', amount_min: '', amount_max: '' }

function ready(conditions: FilterCondition[]) {
  return conditions.flatMap<{
    field: string
    operator: FilterCondition['operator']
    values: string[]
  }>(({ field, operator, value }) => {
    if (operator === 'is_known' || operator === 'is_unknown')
      return [{ field, operator, values: [] }]
    const values = (Array.isArray(value) ? value : [value]).map((item) => String(item ?? '').trim())
    if (
      values.some((item) => !item) ||
      !values.length ||
      (operator === 'between' && values.length !== 2)
    )
      return []
    return [
      {
        field,
        operator,
        values: values.map((item) =>
          /T\d\d:\d\d:59\.999$/.test(item) && field.endsWith('_at') ? `${item}Z` : item,
        ),
      },
    ]
  })
}

export function transactionListParams(
  page: number,
  perPage: number,
  search: string,
  filter: FilterGroup,
  extra: typeof emptyExtraFilters,
  sorting: SortingState = [],
) {
  return JSON.stringify({
    page,
    per_page: perPage,
    ...Object.fromEntries(Object.entries(extra).filter(([, value]) => value.trim())),
    query: {
      search_terms: [
        ...new Set(
          search
            .split(/[,;\n]+/)
            .map((part) => part.trim())
            .filter(Boolean),
        ),
      ],
      quick: ready(filter.conditions.filter(({ id }) => id.startsWith('quick-'))),
      filter: {
        combinator: filter.combinator,
        conditions: ready(filter.conditions.filter(({ id }) => !id.startsWith('quick-'))),
      },
      sort: sorting.map(({ id, desc }) => ({ field: id, desc })),
    },
  })
}
