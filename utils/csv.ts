// Lightweight client-side CSV export — no external dependencies.

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

/** Build a CSV string from an array of header labels and an array of row arrays. */
export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(',')]
  for (const row of rows) lines.push(row.map(csvEscape).join(','))
  return lines.join('\r\n')
}

/** Trigger a browser download of a CSV string. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Convert an array of plain objects into a CSV and download it. */
export function downloadRowsAsCsv(filename: string, rows: Record<string, unknown>[], columns?: { key: string; label: string }[]): void {
  if (rows.length === 0) {
    downloadCsv(filename, buildCsv(['No data'], []))
    return
  }
  const cols = columns ?? Object.keys(rows[0]!).map((k) => ({ key: k, label: k }))
  const headers = cols.map((c) => c.label)
  const body = rows.map((r) => cols.map((c) => r[c.key]))
  downloadCsv(filename, buildCsv(headers, body))
}

function htmlCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Excel opens this HTML table when it is saved with an .xls extension. */
export function downloadRowsAsXls(filename: string, rows: Record<string, unknown>[], columns?: { key: string; label: string }[]): void {
  const cols = columns ?? (rows[0] ? Object.keys(rows[0]).map((k) => ({ key: k, label: k })) : [{ key: 'empty', label: 'No data' }])
  const head = cols.map((c) => `<th>${htmlCell(c.label)}</th>`).join('')
  const body = rows.map((r) => `<tr>${cols.map((c) => `<td>${htmlCell(r[c.key])}</td>`).join('')}</tr>`).join('')
  const html = `<html><head><meta charset="utf-8"></head><body><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`
  const blob = new Blob([html], { type: 'application/vnd.ms-excel' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
