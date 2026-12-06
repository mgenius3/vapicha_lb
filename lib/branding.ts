// Runtime branding: converts chosen brand colours to theme variables, swaps the favicon and title,
// and keeps a snapshot for PDF headers.

export type Branding = {
  appName: string
  tagline: string
  primaryLight: string
  primaryDark: string
  logo: { dataUrl: string; mime: string; size: number; fileName: string | null } | null
  favicon: { dataUrl: string; mime: string; size: number; fileName: string | null } | null
}

export const DEFAULT_BRANDING: Branding = { appName: 'VaPicha MFB', tagline: 'Internet Banking', primaryLight: '', primaryDark: '', logo: null, favicon: null }

export const BRAND_PRESETS: { name: string; light: string; dark: string }[] = [
  { name: 'Default', light: '', dark: '' },
  { name: 'Royal blue', light: '#1D4ED8', dark: '#60A5FA' },
  { name: 'Emerald', light: '#047857', dark: '#34D399' },
  { name: 'Naija green', light: '#008751', dark: '#22C55E' },
  { name: 'Teal', light: '#0F766E', dark: '#2DD4BF' },
  { name: 'Purple', light: '#6D28D9', dark: '#A78BFA' },
  { name: 'Crimson', light: '#B91C1C', dark: '#F87171' },
  { name: 'Amber gold', light: '#B45309', dark: '#FBBF24' },
  { name: 'Navy', light: '#1E3A8A', dark: '#93C5FD' },
]

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : null
}

/** "#1D4ED8" → "224 76.3% 48.0%" (the HSL triplet format used by the theme variables). */
export function hexToHslTriplet(hex: string): string | null {
  const rgb = hexToRgb(hex)
  if (!rgb) return null
  const [r, g, b] = rgb.map((v) => v / 255) as [number, number, number]
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0, s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h *= 60
  }
  return `${h.toFixed(0)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%`
}

/** White or near-black text, whichever reads better on the colour. */
export function foregroundFor(hex: string): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return '0 0% 98%'
  const lum = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
  const L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2]
  return L > 0.45 ? '240 10% 3.9%' : '0 0% 98%'
}

function varsFor(hex: string): string {
  const hsl = hexToHslTriplet(hex)
  if (!hsl) return ''
  return `--primary: ${hsl}; --primary-foreground: ${foregroundFor(hex)}; --ring: ${hsl}; --chart-1: ${hsl};`
}

let snapshot: Branding = DEFAULT_BRANDING

/** Latest branding, for non-React code such as PDF generators. */
export function brandSnapshot(): Branding {
  return snapshot
}

export function applyBranding(b: Branding) {
  snapshot = b
  // Colours: one style tag that wins over theme.css for both modes.
  let style = document.getElementById('app-branding-vars') as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = 'app-branding-vars'
    document.head.appendChild(style)
  }
  const light = b.primaryLight ? varsFor(b.primaryLight) : ''
  const dark = b.primaryDark ? varsFor(b.primaryDark) : (b.primaryLight ? varsFor(b.primaryLight) : '')
  style.textContent = `${light ? `:root:root:not(.dark) { ${light} }` : ''}\n${dark ? `:root.dark { ${dark} }` : ''}`

  // Favicon
  const href = b.favicon?.dataUrl ?? b.logo?.dataUrl ?? null
  let link = document.querySelector<HTMLLinkElement>('link#app-favicon')
  if (href) {
    if (!link) {
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((l) => l.remove())
      link = document.createElement('link')
      link.id = 'app-favicon'
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.type = (b.favicon ?? b.logo)?.mime ?? 'image/png'
    link.href = href
  } else if (link) {
    link.remove()
  }
  document.title = `${b.appName} — ${b.tagline || 'Internet Banking'}`
}

/** Adds the uploaded logo (PNG/JPEG only) to a jsPDF document. Returns true when drawn. */
export function drawPdfLogo(doc: { addImage: (...args: any[]) => unknown }, x: number, y: number, height: number): boolean {
  const logo = snapshot.logo
  if (!logo || !/^image\/(png|jpeg)$/.test(logo.mime)) return false
  try {
    const props = (doc as any).getImageProperties(logo.dataUrl)
    const width = (props.width / props.height) * height
    doc.addImage(logo.dataUrl, logo.mime === 'image/png' ? 'PNG' : 'JPEG', x, y, width, height)
    return true
  } catch {
    return false
  }
}
