// Split-screen VaPicha layout shared by the sign-in and forced password-change screens.
import type { ReactNode } from 'react'
import { ArrowLeftRight, Landmark, Receipt, ShieldCheck } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import { COMPLIANCE_STATEMENT } from '../lib/compliance'

const HIGHLIGHTS = [
  { icon: Landmark, text: 'Check balances and download statements' },
  { icon: ArrowLeftRight, text: 'Transfer to own accounts, other banks and beneficiaries' },
  { icon: Receipt, text: 'Pay bills, airtime and utilities' },
  { icon: ShieldCheck, text: 'Two-factor confirmation on every payment' },
]

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel */}
      <aside
        className="relative hidden w-[46%] max-w-[640px] flex-col justify-between overflow-hidden p-12 text-white md:flex"
        style={{ background: 'linear-gradient(150deg, #0C5F52 0%, #093F4E 45%, #061A2E 100%)' }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(ellipse at 85% 15%, rgba(110,231,174,0.35), transparent 50%), radial-gradient(ellipse at 10% 95%, rgba(183,160,255,0.25), transparent 55%)',
          }}
        />
        <img src="/logo-white.png" alt="VaPicha" className="relative h-auto w-[200px]" />

        <div className="relative space-y-6">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#a1e8c4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7ae]" /> Internet Banking
          </p>
          <h1 className="font-heading text-4xl font-extrabold leading-tight tracking-tight !text-white lg:text-5xl">
            <span className="inline-block border-b border-[#6ee7ae]/25 pb-5">Bank from anywhere</span>{' '}
            <span className="mt-5 block text-[#6ee7ae]">Secure internet banking.</span>
          </h1>
          <ul className="space-y-3">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-white/85">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Icon className="h-4 w-4 text-[#6ee7ae]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#6ee7ae]" />
            <p className="text-sm leading-relaxed text-white/90">{COMPLIANCE_STATEMENT}</p>
          </div>
          <p className="text-xs text-white/60">
            © {new Date().getFullYear()} VaPicha ·{' '}
            <a
              href="https://www.ivillagetech.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 transition-colors hover:text-white hover:underline"
            >
              A Product of Inclusive Village
            </a>
          </p>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-1 flex-col items-center justify-center px-6 py-12">
        <ThemeToggle className="absolute right-6 top-6" />
        <div className="w-full max-w-sm">
          <div className="mb-8 md:hidden">
            <img src="/logo.png" alt="VaPicha" className="logo-light h-auto w-[170px]" />
            <img src="/logo-white.png" alt="VaPicha" className="logo-dark h-auto w-[170px]" />
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
