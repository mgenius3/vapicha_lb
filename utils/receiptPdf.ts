// Receipt PDF (A5): branded header, amount, every detail section, charges, total and verification code.
import jsPDF from 'jspdf'
import 'jspdf-autotable'
import { drawPdfLogo } from '../lib/branding'

export type ReceiptLine = { label: string; value: string; mono?: boolean; emphasis?: boolean }
export type ReceiptData = {
  receiptNo: string; title: string; status: string; direction: 'credit' | 'debit' | null; amountKobo: number; totalKobo: number
  currency: string; postedAt: string; sections: { title: string; lines: ReceiptLine[] }[]
  charges: { label: string; amountKobo: number; reference: string }[]
  bank: { name: string; legalName: string; cbnLicence: string | null; ndic: string | null; headOffice: string | null; branch: string | null }
  verification: string; generatedAt: string; generatedBy: string | null
}

// Standard PDF fonts cannot draw ₦ — use NGN in the PDF.
const pdfText = (s: string) => s.replace(/₦/g, 'NGN ').replace(/[—–]/g, '-').replace(/·/g, '|')
const ng = (k: number) => `NGN ${(k / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const STATUS: Record<string, { label: string; rgb: [number, number, number] }> = {
  successful: { label: 'SUCCESSFUL', rgb: [22, 163, 74] }, reversed: { label: 'REVERSED', rgb: [220, 38, 38] },
  reversal: { label: 'REVERSAL', rgb: [217, 119, 6] }, pending: { label: 'PENDING', rgb: [217, 119, 6] },
}

function build(r: ReceiptData): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a5' })
  const W = doc.internal.pageSize.getWidth()
  const M = 28
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, W, 64, 'F')
  const lx = drawPdfLogo(doc, M, 14, 36) ? M + 50 : M
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13)
  doc.text(pdfText(r.bank.name), lx, 30)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8)
  doc.text(pdfText(r.bank.legalName), lx, 44)
  doc.setFontSize(9)
  doc.text('TRANSACTION RECEIPT', W - M, 30, { align: 'right' })
  doc.setFontSize(7.5)
  doc.text(pdfText(r.receiptNo), W - M, 44, { align: 'right' })

  let y = 92
  doc.setTextColor(71, 85, 105); doc.setFontSize(9)
  doc.text(pdfText(r.title), W / 2, y, { align: 'center' })
  y += 26
  doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(22)
  doc.text(`${r.direction === 'credit' ? '+' : r.direction === 'debit' ? '-' : ''}${ng(r.amountKobo)}`, W / 2, y, { align: 'center' })
  const st = STATUS[r.status] ?? { label: r.status.toUpperCase(), rgb: [71, 85, 105] as [number, number, number] }
  y += 18
  doc.setFontSize(8); doc.setTextColor(...st.rgb)
  doc.text(st.label, W / 2, y, { align: 'center' })
  y += 14

  for (const s of r.sections) {
    ;(doc as any).autoTable({
      startY: y, margin: { left: M, right: M }, theme: 'plain',
      head: [[{ content: s.title.toUpperCase(), colSpan: 2 }]],
      body: s.lines.map((l) => [pdfText(l.label), pdfText(l.value)]),
      headStyles: { fontSize: 7.5, textColor: [100, 116, 139], fontStyle: 'bold', cellPadding: { top: 6, bottom: 3, left: 0, right: 0 } },
      styles: { fontSize: 8, cellPadding: { top: 2.5, bottom: 2.5, left: 0, right: 0 }, textColor: [15, 23, 42] },
      columnStyles: { 0: { cellWidth: 120, textColor: [100, 116, 139] }, 1: { halign: 'right' } },
      didParseCell: (d: any) => {
        const line = s.lines[d.row.index]
        if (d.section === 'body' && d.column.index === 1 && line) {
          if (line.mono) d.cell.styles.font = 'courier'
          if (line.emphasis) d.cell.styles.fontStyle = 'bold'
        }
      },
    })
    y = (doc as any).lastAutoTable.finalY + 2
    doc.setDrawColor(226, 232, 240); doc.line(M, y, W - M, y)
    y += 2
  }

  ;(doc as any).autoTable({
    startY: y + 4, margin: { left: M, right: M }, theme: 'plain',
    body: [
      ['Amount', ng(r.amountKobo)],
      ...r.charges.map((c) => [pdfText(c.label), ng(c.amountKobo)]),
      [{ content: r.direction === 'credit' ? 'Total credited' : 'Total debited', styles: { fontStyle: 'bold' } }, { content: ng(r.totalKobo), styles: { fontStyle: 'bold' } }],
    ],
    styles: { fontSize: 8.5, cellPadding: { top: 2.5, bottom: 2.5, left: 0, right: 0 }, textColor: [15, 23, 42] },
    columnStyles: { 0: { cellWidth: 120 }, 1: { halign: 'right' } },
  })
  y = (doc as any).lastAutoTable.finalY + 16

  doc.setFillColor(241, 245, 249)
  doc.roundedRect(M, y, W - M * 2, 34, 4, 4, 'F')
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(100, 116, 139)
  doc.text('VERIFICATION CODE', M + 10, y + 13)
  doc.setFont('courier', 'bold'); doc.setFontSize(11); doc.setTextColor(15, 23, 42)
  doc.text(r.verification, M + 10, y + 27)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(100, 116, 139)
  doc.text(`Generated ${new Date(r.generatedAt).toLocaleString('en-NG')}`, W - M - 10, y + 13, { align: 'right' })
  if (r.generatedBy) doc.text(pdfText(r.generatedBy), W - M - 10, y + 25, { align: 'right' })
  y += 48

  const foot = [
    r.bank.branch ? `Branch: ${r.bank.branch}` : null,
    [r.bank.cbnLicence ? `CBN licence ${r.bank.cbnLicence}` : null, r.bank.ndic ? `NDIC ${r.bank.ndic}` : null, r.bank.headOffice].filter(Boolean).join(' | '),
    'This is a computer-generated receipt and does not require a signature. Quote the reference and verification code for any enquiry.',
  ].filter(Boolean) as string[]
  doc.setFontSize(6.5)
  doc.text(foot.map(pdfText), W / 2, y, { align: 'center', maxWidth: W - M * 2 })
  return doc
}

export function downloadReceiptPdf(r: ReceiptData) {
  build(r).save(`receipt-${r.receiptNo}.pdf`)
}

/** Opens the receipt PDF in a new tab with the print dialog. */
export function printReceiptPdf(r: ReceiptData) {
  const doc = build(r)
  doc.autoPrint()
  const url = doc.output('bloburl') as unknown as string
  const w = window.open(url, '_blank')
  if (!w) doc.save(`receipt-${r.receiptNo}.pdf`) // pop-up blocked: fall back to download
}
