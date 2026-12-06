// Filter toolbar for any table: global search, per-column filter popover, active filter chips.
import type { ReactNode } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '../../lib/shadcn/button'
import { Input } from '../../lib/shadcn/input'
import { Badge } from '../../lib/shadcn/badge'
import { Label } from '../../lib/shadcn/label'
import { Checkbox } from '../../lib/shadcn/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '../../lib/shadcn/popover'
import { isActive, optionLabel, summarize, type FilterColumn, type FilterValue, type TableFilterState } from './filtering'

function ColumnControl({ col, value, onChange }: { col: FilterColumn; value: FilterValue | undefined; onChange: (f: FilterValue | null) => void }) {
  const id = `flt-${col.key}`
  if (col.kind === 'values') {
    const selected = value?.kind === 'values' ? value.values : []
    const toggle = (opt: string, on: boolean) => onChange({ kind: 'values', values: on ? [...selected, opt] : selected.filter((s) => s !== opt) })
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {col.options.map((opt) => (
          <label key={opt} className="flex items-center gap-1.5 text-xs capitalize">
            <Checkbox checked={selected.includes(opt)} onCheckedChange={(v) => toggle(opt, v === true)} /> {optionLabel(opt)}
          </label>
        ))}
      </div>
    )
  }
  if (col.kind === 'money' || col.kind === 'number') {
    const v = value?.kind === 'range' ? value : { kind: 'range' as const, min: '', max: '' }
    const unit = col.kind === 'money' ? ' (₦)' : ''
    return (
      <div className="grid grid-cols-2 gap-2">
        <Input id={id} type="number" className="h-8 text-xs" placeholder={`Min${unit}`} aria-label={`${col.label} minimum`} value={v.min} onChange={(e) => onChange({ ...v, min: e.target.value })} />
        <Input type="number" className="h-8 text-xs" placeholder={`Max${unit}`} aria-label={`${col.label} maximum`} value={v.max} onChange={(e) => onChange({ ...v, max: e.target.value })} />
      </div>
    )
  }
  if (col.kind === 'date') {
    const v = value?.kind === 'date' ? value : { kind: 'date' as const, from: '', to: '' }
    return (
      <div className="grid grid-cols-2 gap-2">
        <Input id={id} type="date" className="h-8 text-xs" aria-label={`${col.label} from`} value={v.from} onChange={(e) => onChange({ ...v, from: e.target.value })} />
        <Input type="date" className="h-8 text-xs" aria-label={`${col.label} to`} value={v.to} onChange={(e) => onChange({ ...v, to: e.target.value })} />
      </div>
    )
  }
  return (
    <Input id={id} className="h-8 text-xs" placeholder="Contains…" value={value?.kind === 'text' ? value.text : ''} onChange={(e) => onChange({ kind: 'text', text: e.target.value })} />
  )
}

export default function FilterToolbar<T>({ state, right, searchPlaceholder = 'Search…' }: { state: TableFilterState<T>; right?: ReactNode; searchPlaceholder?: string }) {
  const { search, setSearch, filters, filterColumns, setFilter, clear, activeCount, rows, filtered } = state
  const columnFilters = filterColumns.filter((c) => isActive(filters[c.key]))

  return (
    <div className="mb-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="h-9 pl-8 pr-8" placeholder={searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search table" />
          {search ? (
            <button type="button" className="absolute right-2 top-2.5 text-muted-foreground hover:text-foreground" onClick={() => setSearch('')} aria-label="Clear search"><X className="h-4 w-4" /></button>
          ) : null}
        </div>
        {filterColumns.length > 0 ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
                {columnFilters.length ? <Badge className="ml-1 h-5 px-1.5 text-[10px]">{columnFilters.length}</Badge> : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="max-h-[70vh] w-80 overflow-y-auto">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Filter columns</p>
                  {columnFilters.length ? <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => filterColumns.forEach((c) => setFilter(c.key, null))}>Reset</Button> : null}
                </div>
                {filterColumns.map((c) => (
                  <div key={c.key} className="grid gap-1.5">
                    <Label htmlFor={`flt-${c.key}`} className="text-xs text-muted-foreground">{c.label}</Label>
                    <ColumnControl col={c} value={filters[c.key]} onChange={(f) => setFilter(c.key, f)} />
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
        {activeCount > 0 ? (
          <>
            <Button variant="ghost" size="sm" onClick={clear}><X className="h-3.5 w-3.5" /> Clear all</Button>
            <span className="text-xs text-muted-foreground">{filtered.length} of {rows.length} rows</span>
          </>
        ) : null}
        {right ? <div className="ml-auto flex items-center gap-2">{right}</div> : null}
      </div>
      {columnFilters.length ? (
        <div className="flex flex-wrap gap-1.5">
          {columnFilters.map((c) => (
            <Badge key={c.key} variant="secondary" className="gap-1 font-normal">
              <span className="font-medium">{c.label}:</span> {summarize(c, filters[c.key]!)}
              <button type="button" onClick={() => setFilter(c.key, null)} aria-label={`Remove ${c.label} filter`} className="ml-0.5 text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /></button>
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  )
}
