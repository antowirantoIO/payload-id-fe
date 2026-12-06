'use client'

import {
  type ColumnDef,
  type ColumnPinningState,
  type ColumnSizingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type OnChangeFn,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from '@tanstack/react-table'
import { useTranslations } from 'next-intl'
import { Fragment, type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { DataTableBulkBar } from './data-table-bulk-bar'
import { DataTableColumnHeader } from './data-table-column-header'
import { DataTablePagination } from './data-table-pagination'
import { getPinnedColumnStyles } from './lib/pinned-column-styles'

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]

  // server-side pagination/sorting
  pagination?: PaginationState
  pageCount?: number
  onPaginationChange?: OnChangeFn<PaginationState>
  pageSizeOptions?: number[]
  showPagination?: boolean
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>

  // optional UX state
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  columnVisibility?: VisibilityState
  onColumnVisibilityChange?: OnChangeFn<VisibilityState>
  columnSizing?: ColumnSizingState
  onColumnSizingChange?: OnChangeFn<ColumnSizingState>
  columnPinning?: ColumnPinningState
  onColumnPinningChange?: OnChangeFn<ColumnPinningState>

  // appearance
  isLoading?: boolean
  isFetching?: boolean
  errorContent?: ReactNode
  /** Toolbar slot. Function form mendapat `table` instance untuk integrasi
   * dengan DataTableViewOptions, FilterBuilder, dll. */
  toolbar?: ReactNode | ((table: import('@tanstack/react-table').Table<TData>) => ReactNode)
  emptyMessage?: string
  density?: 'compact' | 'normal' | 'comfortable'
  enableColumnResize?: boolean
  enableColumnPinning?: boolean
  stickyHeader?: boolean
  appearance?: 'standalone' | 'workspace'
  summaryBand?: ReactNode
  footerSummary?: ReactNode | ((table: import('@tanstack/react-table').Table<TData>) => ReactNode)
  paginationLabel?: string
  selectionLabel?: string
  sortLabel?: string
  bulkBarVariant?: 'default' | 'soft'

  // bulk bar
  bulkActions?: React.ComponentProps<typeof DataTableBulkBar<TData>>['actions']
  getRowId?: (row: TData) => string

  // row click
  onRowClick?: (row: Row<TData>) => void
  renderRowDetails?: (row: Row<TData>) => ReactNode
}

const DENSITY_PADDING = {
  compact: '[--table-row-height:36px] [--table-cell-padding:4px]',
  normal: '[--table-row-height:46px] [--table-cell-padding:8px]',
  comfortable: '[--table-row-height:56px] [--table-cell-padding:12px]',
} as const

export function DataTable<TData, TValue>({
  columns,
  data,
  pagination,
  pageCount,
  onPaginationChange,
  pageSizeOptions,
  showPagination = true,
  sorting,
  onSortingChange,
  rowSelection,
  onRowSelectionChange,
  columnVisibility,
  onColumnVisibilityChange,
  columnSizing,
  onColumnSizingChange,
  columnPinning,
  onColumnPinningChange,
  isLoading,
  isFetching,
  errorContent,
  toolbar,
  emptyMessage,
  density = 'normal',
  enableColumnResize = false,
  enableColumnPinning = false,
  stickyHeader = false,
  appearance = 'standalone',
  summaryBand,
  footerSummary,
  paginationLabel,
  selectionLabel,
  bulkBarVariant,
  bulkActions,
  getRowId,
  onRowClick,
  renderRowDetails,
}: DataTableProps<TData, TValue>) {
  const t = useTranslations('table')
  const isServerSide = pagination !== undefined

  const table = useReactTable({
    data,
    columns,
    pageCount: isServerSide ? (pageCount ?? -1) : undefined,
    initialState: pageSizeOptions?.length
      ? { pagination: { pageSize: pageSizeOptions[0] } }
      : undefined,
    state: {
      ...(pagination && { pagination }),
      ...(sorting && { sorting }),
      ...(rowSelection && { rowSelection }),
      ...(columnVisibility && { columnVisibility }),
      ...(columnSizing && { columnSizing }),
      ...(columnPinning && { columnPinning }),
    },
    ...(isServerSide && onPaginationChange ? { onPaginationChange } : {}),
    onSortingChange,
    onRowSelectionChange,
    ...(onColumnVisibilityChange ? { onColumnVisibilityChange } : {}),
    ...(onColumnSizingChange ? { onColumnSizingChange } : {}),
    ...(onColumnPinningChange ? { onColumnPinningChange } : {}),
    enableRowSelection: rowSelection !== undefined,
    enableColumnResizing: enableColumnResize,
    enableColumnPinning,
    columnResizeMode: 'onChange',
    manualPagination: isServerSide,
    manualSorting: isServerSide,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: isServerSide ? undefined : getPaginationRowModel(),
    getSortedRowModel: isServerSide ? undefined : getSortedRowModel(),
    getFilteredRowModel: isServerSide ? undefined : getFilteredRowModel(),
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
  })

  const inWorkspace = appearance === 'workspace'
  const cellPad = 'py-(--table-cell-padding) text-xs'
  const toolbarContent = typeof toolbar === 'function' ? toolbar(table) : toolbar
  const visibleRows = showPagination
    ? table.getRowModel().rows
    : table.getPrePaginationRowModel().rows
  const hasSelection = rowSelection && Object.keys(rowSelection).length > 0
  const hasLeftPinnedColumns = enableColumnPinning && table.getLeftVisibleLeafColumns().length > 0
  const hasRightPinnedColumns = enableColumnPinning && table.getRightVisibleLeafColumns().length > 0

  return (
    <div className="min-w-0 space-y-3">
      {inWorkspace && toolbarContent ? (
        <div className="py-1">{toolbarContent}</div>
      ) : (
        toolbarContent
      )}
      {!errorContent && hasSelection && bulkActions && (
        <div>
          <DataTableBulkBar
            table={table}
            actions={bulkActions}
            getRowId={getRowId}
            selectionLabel={selectionLabel}
            variant={bulkBarVariant}
          />
        </div>
      )}
      <div className={cn(inWorkspace && 'overflow-hidden rounded-[20px] border border-border')}>
        {inWorkspace && !errorContent && summaryBand !== false && (
          <div className="portal-band flex min-h-9 flex-wrap items-center justify-between gap-x-3 px-4 py-2 text-xs font-medium">
            {summaryBand ?? t('tableResults')}
          </div>
        )}
        {errorContent ? (
          <div className={inWorkspace ? 'p-3 sm:p-4' : undefined}>{errorContent}</div>
        ) : (
          <div
            className={cn(
              'relative overflow-hidden bg-card',
              inWorkspace ? 'border-x-[12px] border-x-card' : 'border',
            )}
          >
            <Table
              className={DENSITY_PADDING[density]}
              containerClassName="max-h-[65vh] overflow-auto"
              style={{
                width: enableColumnResize || enableColumnPinning ? table.getTotalSize() : undefined,
                minWidth: '100%',
              }}
            >
              <TableHeader className={cn('bg-card', stickyHeader && 'sticky top-0 z-20')}>
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="h-12 hover:bg-transparent">
                    {hg.headers.map((header) => {
                      const pin = enableColumnPinning
                        ? getPinnedColumnStyles(header.column)
                        : {
                            style: {},
                            isPinned: false as const,
                            isLastLeftPinned: false,
                            isFirstRightPinned: false,
                          }
                      return (
                        <TableHead
                          key={header.id}
                          colSpan={header.colSpan}
                          aria-sort={
                            header.column.getSortIndex() === 0
                              ? header.column.getIsSorted() === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                          style={{
                            width:
                              enableColumnResize || enableColumnPinning
                                ? header.getSize()
                                : undefined,
                            ...pin.style,
                          }}
                          className={cn(
                            'group/header relative h-12 text-xs font-semibold text-muted-foreground uppercase',
                            inWorkspace &&
                              'not-last:after:pointer-events-none not-last:after:absolute not-last:after:inset-y-2.5 not-last:after:right-0 not-last:after:w-px not-last:after:bg-border',
                            pin.isPinned && 'bg-card',
                            pin.isLastLeftPinned && 'border-r border-border',
                            pin.isFirstRightPinned && 'border-l border-border',
                            !pin.isPinned && hasLeftPinnedColumns && 'pl-6',
                            !pin.isPinned && hasRightPinnedColumns && 'pr-6',
                          )}
                        >
                          {header.isPlaceholder ? null : inWorkspace &&
                            typeof header.column.columnDef.header === 'string' &&
                            header.column.getCanSort() ? (
                            <DataTableColumnHeader
                              column={header.column}
                              title={header.column.columnDef.header}
                            />
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                          {enableColumnResize && header.column.getCanResize() && (
                            <button
                              type="button"
                              onMouseDown={header.getResizeHandler()}
                              onTouchStart={header.getResizeHandler()}
                              aria-label={t('resizeColumn')}
                              className={cn(
                                'absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none transition-opacity',
                                'opacity-0 group-hover/header:opacity-100 hover:bg-primary',
                                header.column.getIsResizing() && 'bg-primary opacity-100',
                              )}
                            />
                          )}
                        </TableHead>
                      )
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody className={isFetching ? 'opacity-60 transition-opacity' : undefined}>
                {isLoading ? (
                  Array.from({ length: pagination?.pageSize ?? 5 }).map((_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
                    <TableRow key={`skeleton-${i}`} className="h-(--table-row-height)">
                      {columns.map((_col, j) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: skeleton cells
                        <TableCell key={`skeleton-cell-${j}`} className={cellPad}>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : visibleRows.length ? (
                  visibleRows.map((row) => {
                    const details = renderRowDetails?.(row)
                    return (
                      <Fragment key={row.id}>
                        <TableRow
                          key={row.id}
                          data-state={row.getIsSelected() && 'selected'}
                          className={cn(
                            'group/row h-(--table-row-height) transition-colors hover:bg-muted/40 data-[state=selected]:bg-primary/[0.06] data-[state=selected]:hover:bg-primary/[0.08]',
                            onRowClick && 'cursor-pointer',
                          )}
                          onClick={
                            onRowClick
                              ? (e) => {
                                  // Skip kalau klik landing di interactive child (checkbox,
                                  // button, link, input, role=button, [data-row-stop])
                                  // Let interactive controls handle their own click.
                                  const target = e.target as HTMLElement
                                  if (
                                    target.closest(
                                      'button, a, input, label, [role="button"], [role="menuitem"], [role="checkbox"], [data-row-stop]',
                                    )
                                  ) {
                                    return
                                  }
                                  onRowClick(row)
                                }
                              : undefined
                          }
                        >
                          {row.getVisibleCells().map((cell) => {
                            const pin = enableColumnPinning
                              ? getPinnedColumnStyles(cell.column)
                              : {
                                  style: {},
                                  isPinned: false as const,
                                  isLastLeftPinned: false,
                                  isFirstRightPinned: false,
                                }
                            return (
                              <TableCell
                                key={cell.id}
                                style={{
                                  width:
                                    enableColumnResize || enableColumnPinning
                                      ? cell.column.getSize()
                                      : undefined,
                                  ...pin.style,
                                }}
                                className={cn(
                                  cellPad,
                                  pin.isPinned &&
                                    'relative bg-card transition-colors group-hover/row:bg-[color:color-mix(in_oklch,var(--card),var(--muted-foreground)_4%)] group-data-[state=selected]/row:bg-[color:color-mix(in_oklch,var(--primary)_8%,var(--card))]',
                                  pin.isLastLeftPinned && 'border-r border-border',
                                  pin.isFirstRightPinned && 'border-l border-border',
                                  !pin.isPinned && hasLeftPinnedColumns && 'pl-6',
                                  !pin.isPinned && hasRightPinnedColumns && 'pr-6',
                                )}
                              >
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              </TableCell>
                            )
                          })}
                        </TableRow>
                        {details && (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={row.getVisibleCells().length} className="p-0">
                              {details}
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    )
                  })
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={columns.length} className="h-44 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 px-4">
                        <div className="h-px w-8 bg-border" />
                        <p className="font-medium text-foreground text-sm">{t('noRecords')}</p>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {emptyMessage ?? t('emptyMessage')}
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
        {!errorContent && showPagination && (
          <DataTablePagination
            table={table}
            pageSizeOptions={pageSizeOptions}
            appearance={inWorkspace ? 'workspace' : 'standalone'}
            navigationLabel={paginationLabel}
            summary={typeof footerSummary === 'function' ? footerSummary(table) : footerSummary}
          />
        )}
      </div>
    </div>
  )
}

export { DataTableBulkBar } from './data-table-bulk-bar'
export { DataTableViewOptions } from './data-table-view-options'
export { selectColumn } from './select-column'
