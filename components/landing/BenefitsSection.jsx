'use client'

import { motion } from 'motion/react'

const BENEFITS = [
  {
    icon: '🆓',
    title: '2-month free trial',
    body: 'Try every module free for 2 months. Pay only for what you keep.',
  },
  {
    icon: '📋',
    title: 'GST-ready out of the box',
    body: 'CGST/SGST/IGST handled. HSN master, GST-compliant invoices, e-way bill fields.',
  },
  {
    icon: '🏭',
    title: 'Built for Indian factories',
    body: 'Vendor job-work, customer-supplied material, debit notes, proforma — first-class flows.',
  },
]

export default function BenefitsSection() {
  return (
    <section className="relative py-20 md:py-24" style={{ background: '#FAFAF7' }}>
      <div className="mx-auto w-full max-w-7xl px-5 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-[#6E9163]">
            Why teams choose EKOS
          </p>
          <h2 className="mt-3 text-[1.85rem] font-bold tracking-tight text-[#1A1C1E] md:text-[2.25rem]">
            Made for the factory floor, not just the boardroom
          </h2>
        </motion.div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:mt-14 md:grid-cols-3 md:gap-6">
          {BENEFITS.map((benefit, i) => (
            <motion.div
              key={benefit.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{
                duration: 0.55,
                delay: i * 0.08,
                ease: [0.23, 1, 0.32, 1],
              }}
              whileHover={{ y: -4 }}
              className="group rounded-2xl border border-black/5 bg-white p-7 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]"
            >
              <div
                className="flex size-12 items-center justify-center rounded-xl text-2xl"
                style={{
                  background:
                    'linear-gradient(180deg, #EFF4EC 0%, #DEEAD9 100%)',
                  border: '1px solid rgba(168,197,160,0.45)',
                }}
                aria-hidden
              >
                {benefit.icon}
              </div>
              <h3 className="mt-5 text-[1.075rem] font-semibold tracking-tight text-[#1A1C1E]">
                {benefit.title}
              </h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-slate-600">
                {benefit.body}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
