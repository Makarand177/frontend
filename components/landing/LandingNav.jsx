'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useAnimationControls } from 'motion/react'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { label: 'Solutions', href: '#solutions' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
]

export default function LandingNav({ onSignIn, onBookDemo, pulseToken = 0 }) {
  const [scrolled, setScrolled] = useState(false)
  const [showHand, setShowHand] = useState(false)
  const pulseControls = useAnimationControls()
  const lastPulseRef = useRef(0)

  // Pulse the Book a Demo CTA twice whenever the parent bumps `pulseToken`.
  useEffect(() => {
    if (!pulseToken || pulseToken === lastPulseRef.current) return
    lastPulseRef.current = pulseToken
    pulseControls.start({
      scale: [1, 1.08, 1, 1.08, 1],
      boxShadow: [
        '0 0 0 0 rgba(168,197,160,0)',
        '0 0 0 12px rgba(168,197,160,0.45)',
        '0 0 0 0 rgba(168,197,160,0)',
        '0 0 0 12px rgba(168,197,160,0.45)',
        '0 0 0 0 rgba(168,197,160,0)'
      ],
      transition: { duration: 1.6, ease: 'easeOut', times: [0, 0.25, 0.5, 0.75, 1] }
    })
    setShowHand(true)
    const timer = setTimeout(() => setShowHand(false), 3200)
    return () => clearTimeout(timer)
  }, [pulseToken, pulseControls])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleAnchor = (e, href) => {
    e.preventDefault()
    const id = href.replace('#', '')
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        'sticky top-0 z-50 w-full border-b transition-all duration-300',
        scrolled
          ? 'border-black/5 bg-white/85 shadow-[0_4px_18px_rgba(15,23,42,0.05)] backdrop-blur-xl'
          : 'border-transparent bg-white/60 backdrop-blur-md'
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-5 md:h-[72px] md:px-8">
        {/* Wordmark */}
        <a
          href="#top"
          onClick={(e) => handleAnchor(e, '#top')}
          className="flex items-center gap-3 text-[#1A1C1E]"
        >
          <img
            src="/landing-logo-mark.png"
            alt=""
            aria-hidden
            className="size-11 shrink-0 select-none rounded-full bg-[#1A1C1E] object-cover shadow-[0_8px_22px_rgba(0,102,255,0.22)]"
            draggable={false}
          />
          <span className="flex items-baseline gap-1.5 whitespace-nowrap text-[1.08rem] font-bold tracking-tight">
            <span>EKOS</span>
            <span className="text-[0.82rem] font-semibold tracking-[0.18em] text-[#1676d2]">ERP</span>
          </span>
        </a>

        {/* Center links */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleAnchor(e, link.href)}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#1A1C1E]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right CTAs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSignIn}
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:text-[#1A1C1E] sm:inline-block"
          >
            Sign in
          </button>
          <div className="relative">
            <motion.button
              type="button"
              onClick={onBookDemo}
              animate={pulseControls}
              className="inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold text-[#1A1C1E] shadow-sm transition-all hover:-translate-y-px hover:shadow-md active:translate-y-0"
              style={{ background: '#A8C5A0' }}
            >
              Book a Demo
            </motion.button>
            <AnimatePresence>
              {showHand && (
                <motion.div
                  key="nav-hand"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 select-none"
                >
                  <motion.span
                    animate={{ y: [0, -7, 0] }}
                    transition={{ duration: 0.85, repeat: Infinity, ease: 'easeInOut' }}
                    className="block text-[1.6rem] leading-none drop-shadow-[0_3px_8px_rgba(168,197,160,0.55)]"
                    aria-hidden
                  >
                    👆
                  </motion.span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.header>
  )
}
