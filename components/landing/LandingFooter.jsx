'use client'

import { Handshake, Linkedin, Twitter, Youtube } from 'lucide-react'

const PRODUCT = [
  { label: 'Solutions', href: '#solutions' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQs', href: '#faq' },
  { label: 'Demo', href: '#' },
]

const COMPANY = [
  { label: 'About', href: '#' },
  { label: 'Contact', href: '#reach-us' },
]

const TEAM = [
  { name: 'Atish', phone: '9021559907' },
  { name: 'Omkar', phone: '9699264017' },
  { name: 'Makarand', phone: '9860373341' },
  { name: 'Swapnil', phone: '8956180810' },
  { name: 'Ritesh', phone: '73273734919' },
]

const SOCIAL = [
  { label: 'LinkedIn', href: '#', Icon: Linkedin },
  { label: 'Twitter', href: '#', Icon: Twitter },
  { label: 'YouTube', href: '#', Icon: Youtube },
]

function Column({ title, links }) {
  return (
    <div>
      <h4 className="text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-slate-400">
        {title}
      </h4>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            <a
              href={link.href}
              className="text-[0.92rem] text-slate-300 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function LandingFooter() {
  const handleAnchor = (e, href) => {
    if (!href.startsWith('#') || href === '#') return
    e.preventDefault()
    const id = href.replace('#', '')
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <footer
      className="relative pt-16 md:pt-20"
      style={{ background: '#1A1C1E', color: 'white' }}
    >
      <div className="mx-auto w-full max-w-7xl px-5 md:px-8">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4 md:gap-8">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 text-[1.15rem] font-bold tracking-tight">
              <span
                className="inline-block size-2.5 rounded-full"
                style={{ background: '#A8C5A0' }}
                aria-hidden
              />
              EKOS
            </div>
            <p className="mt-3 max-w-xs text-[0.9rem] leading-relaxed text-slate-400">
              Manufacturing ERP for Indian SMEs. Run work orders, production, dispatch,
              invoicing and collections in one connected system.
            </p>
            <div className="mt-5 flex items-center gap-2">
              {SOCIAL.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  className="flex size-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns — wrap onClick for in-page anchors */}
          <ProductColumn onClick={handleAnchor} />
          <Column title="Company" links={COMPANY} />
          <TeamColumn />
        </div>

        {/* Concierge onboarding notice */}
        <div className="mt-12 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 md:mt-14">
          <Handshake
            className="mt-0.5 size-4 shrink-0"
            style={{ color: '#A8C5A0' }}
          />
          <p className="text-[0.88rem] leading-relaxed text-slate-300">
            <span className="font-semibold text-white">Personalised onboarding.</span>{' '}
            While we finalise our online payment integration, our team is onboarding every
            customer directly — so you get hands-on setup, tailored pricing and a real person
            walking you through your first workflows. To get started, request a demo or
            discuss a plan, please reach out to the team above.
          </p>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-white/10 py-7 md:flex-row md:items-center">
          <p className="text-[0.85rem] text-slate-400">
            © 2026 EKOS ERP. Made in India 🇮🇳
          </p>
          <p className="text-[0.8rem] text-slate-500">
            Built for the factory floor, not just the boardroom.
          </p>
        </div>
      </div>
    </footer>
  )
}

function ProductColumn({ onClick }) {
  return (
    <div>
      <h4 className="text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-slate-400">
        Product
      </h4>
      <ul className="mt-4 space-y-2.5">
        {PRODUCT.map((link) => (
          <li key={link.label}>
            <a
              href={link.href}
              onClick={(e) => onClick(e, link.href)}
              className="text-[0.92rem] text-slate-300 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TeamColumn() {
  return (
    <div id="reach-us" className="scroll-mt-24">
      <h4 className="text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-slate-400">
        Reach Us
      </h4>
      <ul className="mt-4 space-y-3">
        {TEAM.map(({ name, phone }) => (
          <li key={name}>
            <a
              href={`tel:+91${phone}`}
              className="group flex flex-col leading-tight"
            >
              <span className="text-[0.92rem] font-semibold text-white">
                {name}
              </span>
              <span className="font-mono text-[0.82rem] tabular-nums text-slate-400 transition-colors group-hover:text-slate-200">
                +91 {phone}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
