'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

const FAQS = [
  {
    q: 'How long is the free trial?',
    a: '2 months on every paid module. Free modules stay free, forever — no credit card needed to start.',
  },
  {
    q: 'Can I add or remove modules later?',
    a: 'Yes, anytime. Billing recalculates monthly so you only pay for what you actively use.',
  },
  {
    q: 'Is my data isolated from other companies?',
    a: 'Yes — full multi-tenant isolation. Tenant scope is enforced on every query at the database layer.',
  },
  {
    q: 'Do you handle GST out of the box?',
    a: 'Yes. CGST/SGST/IGST splits, HSN codes, GSTIN validation, e-way bill fields, and GST sales/purchase reports are all built in.',
  },
  {
    q: 'Can vendors send and receive material for job work?',
    a: 'Yes. Separate Vendor Outward GRN (raw material going out) and Vendor Inward GRN (finished output coming back). Inspection-aware on both legs.',
  },
  {
    q: 'Where is data hosted?',
    a: 'AWS Mumbai. SSL in transit, encrypted at rest, and an audit log on every change. Daily backups.',
  },
]

export default function FAQSection() {
  const [open, setOpen] = useState(0)

  return (
    <section
      id="faq"
      className="relative py-20 md:py-28"
      style={{ background: '#F4F6F1' }}
    >
      <div className="mx-auto w-full max-w-4xl px-5 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
          className="text-center"
        >
          <p className="text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-[#6E9163]">
            FAQ
          </p>
          <h2 className="mt-3 text-[1.85rem] font-bold tracking-tight text-[#1A1C1E] md:text-[2.25rem]">
            Questions, answered plainly
          </h2>
          <p className="mt-4 text-[1rem] text-slate-600">
            Everything you might want to know before getting started.
          </p>
        </motion.div>

        <div className="mt-12 space-y-3">
          {FAQS.map((faq, i) => {
            const isOpen = open === i
            return (
              <motion.div
                key={faq.q}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.04,
                  ease: [0.23, 1, 0.32, 1],
                }}
                className={cn(
                  'overflow-hidden rounded-2xl border bg-white transition-shadow',
                  isOpen
                    ? 'border-[#A8C5A0]/40 shadow-[0_8px_28px_rgba(15,23,42,0.06)]'
                    : 'border-black/5 shadow-sm hover:shadow-md'
                )}
              >
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left md:px-6"
                >
                  <span className="text-[1rem] font-semibold text-[#1A1C1E] md:text-[1.05rem]">
                    {faq.q}
                  </span>
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full border transition-all',
                      isOpen
                        ? 'rotate-45 border-[#A8C5A0]/50 bg-[#DEEAD9] text-[#3F5A3A]'
                        : 'border-slate-200 bg-white text-slate-500'
                    )}
                  >
                    <Plus className="size-4" />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="content"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{
                        duration: 0.32,
                        ease: [0.23, 1, 0.32, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5 text-[0.95rem] leading-relaxed text-slate-600 md:px-6 md:pb-6">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
