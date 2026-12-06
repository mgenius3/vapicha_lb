// Client-side table filtering: column-type detection, per-column filters and global search.
import { useMemo, useState } from 'react'

export type ColumnSpec = { key: string; label: string }
export type ColumnKind = 'money' | 'number' | 'date' | 'values' | 'text'
export type FilterValue =
  | { kind: 'text'; text: string }
  | { kind: 'values'; values: string[] }
  | { kind: 'range'; min: string; max: string }
  | { kind: 'date'; from: string; to: string }

export type FilterColumn = ColumnSpec & { kind: ColumnKind; options: string[] }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/
const isEmpty = (v: unknown) => v === null || v === undefined || v === ''
const isNumeric = (v: unknown) => {
  if (typeof v === 'number') return Number.isFinite(v)
  if (typeof v !== 'string') return false
  const s = v.trim()
  // Leading-zero / long digit strings (NUBANs, BVNs, phones) are identifiers, not numbers.
  if (/^0\d/.test(s) || /^\d{10,}$/.test(s)) return false
  return /^-?\d+(\.\d+)?$/.test(s)
}

export function valueOf(row: unknown, key: string): unknown {
  return (row as Record<string, unknown> | null)?.[key]
}

export function optionLabel(v: string): string {
  if (v === '') return '(blank)'
  if (v === 'true') return 'Yes'
  if (v === 'false') return 'No'
  return v.replace(/_/g, ' ')
}

function detect(key: string, sample: unknown[]): { kind: ColumnKind; options: string[] } {
  const vals = sample.filter((v) => !isEmpty(v))
  const distinct = [...new Set(vals.map((v) => String(v)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  if (/_kobo$/.test(key) && vals.every(isNumeric)) return { kind: 'money', options: [] }
  if (vals.length > 0 && vals.every((v) => typeof v === 'string' && ISO_DATE.test(v))) return { kind: 'date', options: [] }
  if (vals.length > 0 && vals.every((v) => typeof v === 'boolean')) return { kind: 'values', options: distinct }
  const repeated = distinct.length <= 12 && (distinct.length <= 6 || vals.length >= distinct.length * 2)
  if (vals.length > 0 && repeated && distinct.every((d) => d.length <= 40)) return { kind: 'values', options: distinct }
  if (vals.length > 0 && vals.every(isNumeric)) return { kind: 'number', options: [] }
  return { kind: 'text', options: [] }
}

export function isActive(f: FilterValue | undefined): boolean {
  if (!f) return false
  if (f.kind === 'text') return f.text.trim() !== ''
  if (f.kind === 'values') return f.values.length > 0
  if (f.kind === 'range') return f.min.trim() !== '' || f.max.trim() !== ''
  return f.from !== '' || f.to !== ''
}

function matches(raw: unknown, f: FilterValue, kind: ColumnKind): boolean {
  switch (f.kind) {
    case 'text': return String(raw ?? '').toLowerCase().includes(f.text.trim().toLowerCase())
    case 'values': return f.values.includes(isEmpty(raw) ? '' : String(raw))
    case 'range': {
      if (isEmpty(raw)) return false
      const v = Number(raw) / (kind === 'money' ? 100 : 1)
      if (f.min.trim() !== '' && v < Number(f.min)) return false
      if (f.max.trim() !== '' && v > Number(f.max)) return false
      return true
    }
    case 'date': {
      if (isEmpty(raw)) return false
      const d = String(raw).slice(0, 10)
      if (f.from && d < f.from) return false
      if (f.to && d > f.to) return false
      return true
    }
  }
}

function rowText(row: unknown): string {
  if (row === null || row === undefined) return ''
  if (typeof row !== 'object') return String(row)
  return Object.values(row as Record<string, unknown>)
    .map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')))
    .join(' ')
    .toLowerCase()
}

export function summarize(col: FilterColumn, f: FilterValue): string {
  if (f.kind === 'text') return `contains “${f.text.trim()}”`
  if (f.kind === 'values') return f.values.map(optionLabel).join(', ')
  if (f.kind === 'range') {
    const unit = col.kind === 'money' ? '₦' : ''
    if (f.min && f.max) return `${unit}${f.min} – ${unit}${f.max}`
    return f.min ? `≥ ${unit}${f.min}` : `≤ ${unit}${f.max}`
  }
  if (f.from && f.to) return `${f.from} → ${f.to}`
  return f.from ? `from ${f.from}` : `until ${f.to}`
}

export type TableFilterState<T> = ReturnType<typeof useTableFilters<T>>

/** Search + per-column filters for an array of plain row objects. */
export function useTableFilters<T>(rows: T[], columns: ColumnSpec[]) {
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, FilterValue>>({})
  const colKey = columns.map((c) => `${c.key}:${c.label}`).join('|')

  const filterColumns = useMemo<FilterColumn[]>(() => {
    const sample = rows.slice(0, 500)
    return columns.map((c) => ({ ...c, ...detect(c.key, sample.map((r) => valueOf(r, c.key))) }))
  }, [rows, colKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const kindOf = useMemo(() => new Map(filterColumns.map((c) => [c.key, c.kind])), [filterColumns])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const active = Object.entries(filters).filter(([, f]) => isActive(f))
    if (!q && active.length === 0) return rows
    return rows.filter((r) => {
      if (q && !rowText(r).includes(q)) return false
      return active.every(([key, f]) => matches(valueOf(r, key), f, kindOf.get(key) ?? 'text'))
    })
  }, [rows, search, filters, kindOf])

  const activeCount = Object.values(filters).filter(isActive).length + (search.trim() ? 1 : 0)
  return {
    rows,
    filtered,
    search,
    setSearch,
    filters,
    filterColumns,
    activeCount,
    setFilter: (key: string, f: FilterValue | null) => setFilters((cur) => {
      const next = { ...cur }
      if (f && isActive(f)) next[key] = f
      else delete next[key]
      return next
    }),
    clear: () => { setFilters({}); setSearch('') },
  }
}
