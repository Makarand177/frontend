'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useAnimationControls } from 'motion/react'
import { ArrowRight, Play } from 'lucide-react'

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
}

export default function HeroSection({ onSignIn, onBookDemo, pulseToken = 0 }) {
  const pulseControls = useAnimationControls()
  const lastPulseRef = useRef(0)
  const [showHand, setShowHand] = useState(false)

  useEffect(() => {
    if (!pulseToken || pulseToken === lastPulseRef.current) return
    lastPulseRef.current = pulseToken
    pulseControls.start({
      scale: [1, 1.08, 1, 1.08, 1],
      boxShadow: [
        '0 0 0 0 rgba(168,197,160,0)',
        '0 0 0 14px rgba(168,197,160,0.45)',
        '0 0 0 0 rgba(168,197,160,0)',
        '0 0 0 14px rgba(168,197,160,0.45)',
        '0 0 0 0 rgba(168,197,160,0)',
      ],
      transition: { duration: 1.6, ease: 'easeOut', times: [0, 0.25, 0.5, 0.75, 1] },
    })
    setShowHand(true)
    const timer = setTimeout(() => setShowHand(false), 3200)
    return () => clearTimeout(timer)
  }, [pulseToken, pulseControls])

  return (
    <section
      id="top"
      className="relative overflow-hidden"
      style={{
        background:
          'radial-gradient(1200px 600px at 50% -10%, rgba(168,197,160,0.18), transparent 60%), linear-gradient(180deg, #FAFAF7 0%, #F4F6F1 100%)',
      }}
    >
      {/* Dotted grid background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(26,28,30,0.08) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage:
            'radial-gradient(ellipse at 50% 30%, black 30%, transparent 75%)',
          WebkitMaskImage:
            'radial-gradient(ellipse at 50% 30%, black 30%, transparent 75%)',
        }}
      />

      <div className="relative mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-5 pb-20 pt-14 md:px-8 md:pb-28 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        {/* Left column */}
        <div className="flex flex-col">
          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#A8C5A0]/45 bg-white/70 px-3 py-1 text-[0.78rem] font-semibold text-[#3F5A3A] shadow-sm backdrop-blur"
          >
            <span
              className="inline-block size-1.5 rounded-full"
              style={{ background: '#6E9163' }}
            />
            Made in India 🇮🇳
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.6, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
            className="mt-5 text-[2.25rem] font-bold leading-[1.05] tracking-tight text-[#1A1C1E] sm:text-[2.75rem] md:text-[3.25rem] lg:text-[3.6rem]"
          >
            Manufacturing ERP <br className="hidden sm:block" /> for Indian SMEs
          </motion.h1>

          {/* Sub */}
          <motion.p
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="mt-5 max-w-xl text-[1.025rem] leading-relaxed text-slate-600 md:text-[1.075rem]"
          >
            Connect customer orders, production, subcontracting, dispatch, invoicing, and
            collections in one operational system.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.6, delay: 0.4, ease: [0.23, 1, 0.32, 1] }}
            className="mt-7 flex flex-wrap items-center gap-3"
          >
            <button
              type="button"
              onClick={onSignIn}
              className="group inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-[0.95rem] font-semibold text-[#1A1C1E] shadow-[0_6px_20px_rgba(168,197,160,0.45)] transition-all hover:-translate-y-px hover:shadow-[0_10px_28px_rgba(168,197,160,0.55)] active:translate-y-0"
              style={{ background: '#A8C5A0' }}
            >
              Get Started Free
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="relative">
              <motion.button
                type="button"
                onClick={onBookDemo}
                animate={pulseControls}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white/70 px-5 py-3 text-[0.95rem] font-semibold text-[#1A1C1E] shadow-sm backdrop-blur transition-all hover:-translate-y-px hover:border-slate-400 hover:bg-white hover:shadow-md"
              >
                <Play className="size-4" />
                Book a Demo
              </motion.button>
              <AnimatePresence>
                {showHand && (
                  <motion.div
                    key="hero-hand"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28 }}
                    className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 select-none"
                  >
                    <motion.span
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 0.85, repeat: Infinity, ease: 'easeInOut' }}
                      className="block text-[1.9rem] leading-none drop-shadow-[0_4px_10px_rgba(168,197,160,0.6)]"
                      aria-hidden
                    >
                      👆
                    </motion.span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Caption */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="mt-4 text-[0.82rem] font-medium text-slate-500"
          >
            2-month free trial. No credit card.
          </motion.p>
        </div>

        {/* Right column — video */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25, ease: [0.23, 1, 0.32, 1] }}
          className="relative"
        >
          <div className="relative aspect-video overflow-hidden rounded-[24px] border border-black/5 bg-[#0F1311] shadow-[0_30px_70px_rgba(15,23,42,0.18),0_8px_24px_rgba(15,23,42,0.08)]">
            <video
              src="/EKOS_ERP__Operations.mp4"
              controls
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
            {/* subtle inner border glow */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/10"
            />
          </div>

          {/* Floating soft accent under the card */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-6 -bottom-10 h-24 rounded-full opacity-50 blur-3xl"
            style={{ background: 'rgba(168,197,160,0.45)' }}
          />
        </motion.div>
      </div>
    </section>
  )
}
