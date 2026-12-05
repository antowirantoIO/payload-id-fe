'use client'

import type { Table } from '@tanstack/react-table'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { paginationItems } from './lib/pagination-items'

interface DataTablePaginationProps<TData> {
  table: Table<TData>
  pageSizeOptions?: number[]
  summary?: ReactNode
  navigationLabel?: string
  appearance?: 'standalone' | 'workspace'
}

export function DataTablePagination<TData>({
  table,
  pageSizeOptions = [10, 20, 50, 100],
  summary,
  navigationLabel,
  appearance = 'standalone',
}: DataTablePaginationProps<TData>) {
  const pageIndex = table.getState().pagination.pageIndex
  const pageSize = table.getState().pagination.pageSize
  const pageCount = table.getPageCount()
  const t = useTranslations('table')

  return (
    <div
      data-slot="table-pagination"
      className={cn(
        'flex flex-col gap-3 border-t xl:flex-row xl:items-center xl:justify-between',
        appearance === 'workspace' ? 'bg-card px-4 py-4 sm:px-6' : 'px-1 pt-4 pb-1',
      )}
    >
      {summary && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {summary}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <p className="text-muted-foreground text-xs font-medium">{t('perPage')}</p>
          <Select
            value={`${pageSize}`}
            onValueChange={(value) => {
              if (value) {
                table.setPageSize(Number(value))
                table.setPageIndex(0)
              }
            }}
          >
            <SelectTrigger aria-label={t('perPage')} size="sm" className="h-9 w-20 tabular-nums">
              <SelectValue>{pageSize}</SelectValue>
            </SelectTrigger>
            <SelectContent side="top">
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <nav
          aria-label={navigationLabel ?? t('navigation')}
          className="flex items-center justify-between gap-3 sm:justify-start"
        >
          <span className="sr-only">
            {t('page')}{' '}
            <span className="font-medium text-foreground">{pageCount ? pageIndex + 1 : 0}</span>{' '}
            {t('of')} <span className="font-medium text-foreground">{Math.max(0, pageCount)}</span>
          </span>
          <div className="flex flex-wrap items-center gap-1 tabular-nums">
            {appearance === 'standalone' && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
                aria-label={t('firstPage')}
                className="size-8 rounded-md"
              >
                <ChevronsLeftIcon />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label={t('previousPage')}
              className="size-8 bg-muted"
            >
              <ChevronLeftIcon />
            </Button>
            {paginationItems(pageIndex, pageCount).map((item) =>
              typeof item === 'number' ? (
                <Button
                  key={item}
                  variant={item === pageIndex ? 'default' : 'secondary'}
                  size="icon-sm"
                  className={cn(
                    'h-8 min-w-8 px-1.5',
                    item !== pageIndex && 'bg-muted text-foreground',
                  )}
                  aria-label={t('goToPage', { page: item + 1 })}
                  aria-current={item === pageIndex ? 'page' : undefined}
                  onClick={() => table.setPageIndex(item)}
                >
                  {item + 1}
                </Button>
              ) : (
                <span
                  key={item}
                  aria-hidden="true"
                  className="grid size-8 place-items-center text-muted-foreground"
                >
                  …
                </span>
              ),
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              aria-label={t('nextPage')}
              className="size-8 bg-muted"
            >
              <ChevronRightIcon />
            </Button>
            {appearance === 'standalone' && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => table.setPageIndex(pageCount - 1)}
                disabled={!table.getCanNextPage()}
                aria-label={t('lastPage')}
                className="size-8 rounded-md"
              >
                <ChevronsRightIcon />
              </Button>
            )}
          </div>
        </nav>
      </div>
    </div>
  )
}
