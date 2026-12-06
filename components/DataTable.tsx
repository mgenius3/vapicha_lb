// Reusable TanStack table with search, per-column filters, sorting and client-side pagination,
// rendered with shadcn Table.
import { useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../lib/shadcn/table'
import { Button } from '../lib/shadcn/button'
import { cn } from '../lib/shadcn/utils'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { downloadRowsAsCsv } from '../utils/csv'
import { useTableFilters, type ColumnSpec } from './table/filtering'
import FilterToolbar from './table/FilterToolbar'

type Props<T> = {
  columns: ColumnDef<T, any>[]
  data: T[] | undefined | null
  pageSize?: number
  emptyMessage?: string
  /** When set, shows a "Download CSV" button that exports every row matching the current filters. */
  exportFileName?: string
  /** Search + column filters toolbar (default on). */
  filterable?: boolean
  /** Extra classes for header and body cells, such as wider column padding. */
  cellClassName?: string
}

function headerText(header: unknown): string {
  if (typeof header === 'string') return header
  return ''
}

export default function DataTable<T>({ columns, data, pageSize = 10, emptyMessage = 'No records found', exportFileName, filterable = true, cellClassName }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const rows = useMemo(() => data ?? [], [data])

  // Filterable columns: every column bound to a field, labelled by its header.
  const specKey = columns.map((c) => `${String((c as any).accessorKey ?? '')}:${headerText(c.header)}`).join('|')
  const specs = useMemo<ColumnSpec[]>(() => columns
    .filter((c) => typeof (c as any).accessorKey === 'string')
    .map((c) => ({ key: (c as any).accessorKey as string, label: headerText(c.header) || String((c as any).accessorKey).replace(/_/g, ' ') })),
  [specKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const filters = useTableFilters(rows, specs)
  const visible = filterable ? filters.filtered : rows

  const table = useReactTable({
    data: visible,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  })

  const pageCount = table.getPageCount()
  const pageIndex = table.getState().pagination.pageIndex

  const onExport = () => {
    // Export raw accessor values (not rendered JSX) for every column that has one.
    const exportCols = specs.map((s) => ({ key: s.key, label: s.label }))
    downloadRowsAsCsv(exportFileName ?? 'export', visible as unknown as Record<string, unknown>[], exportCols.length ? exportCols : undefined)
  }

  const exportButton = exportFileName ? (
    <Button variant="outline" size="sm" onClick={onExport} disabled={visible.length === 0}>
      <Download className="h-3.5 w-3.5" /> Download CSV
    </Button>
  ) : null
  const showToolbar = filterable && (rows.length > 0 || filters.activeCount > 0)

  return (
    <div>
      {showToolbar ? (
        <FilterToolbar state={filters} right={exportButton} />
      ) : exportButton ? (
        <div className="mb-2 flex justify-end">{exportButton}</div>
      ) : null}
      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="bg-muted/50 hover:bg-muted/50">
                {hg.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={cn(header.column.getCanSort() ? 'cursor-pointer select-none' : '', cellClassName, (header.column.columnDef.meta as { className?: string } | undefined)?.className)}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {{ asc: '▲', desc: '▼' }[header.column.getIsSorted() as string] ?? null}
                    </span>
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {rows.length > 0 && visible.length === 0 ? 'No rows match the current filters' : emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cn(cellClassName, (cell.column.columnDef.meta as { className?: string } | undefined)?.className)}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {pageCount > 1 ? (
        <div className="flex items-center justify-between pt-3">
          <p className="text-xs text-muted-foreground">
            Page {pageIndex + 1} of {pageCount} · {visible.length} records
          </p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
