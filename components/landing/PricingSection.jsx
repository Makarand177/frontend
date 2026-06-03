'use client'

import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'

function PricingIllustration() {
  return (
    <div className="overflow-hidden rounded-[1.5rem] bg-[#eef6f2]">
      <img
        src="/pricing-team-erp.png"
        alt="A factory worker and manager smiling in a boardroom beside a laptop showing EKOS ERP"
        className="aspect-[4/3] w-full object-cover object-center"
      />
    </div>
  )
}

export default function PricingSection({ onTalkToUs }) {
  return (
    <section
      id="pricing"
      className="relative overflow-hidden py-20 md:py-28"
      style={{ background: '#FAFAF7' }}
    >
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(168,197,160,0.7), transparent)' }}
      />

      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 md:px-8 lg:grid-cols-[0.95fr_1.05fr]">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
          className="space-y-7"
        >
          <div>
            <p className="text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-[#6E9163]">
              Pricing
            </p>
            <h2 className="mt-3 max-w-xl text-[2rem] font-bold tracking-tight text-[#1A1C1E] md:text-[2.65rem]">
              We are keeping EKOS open while pricing takes shape.
            </h2>
            <p className="mt-5 max-w-2xl text-[1.05rem] leading-relaxed text-slate-600">
              Our pricing is still being finalized. Until then, you can use EKOS ERP without a subscription fee and see how it fits your shop floor, office team, and daily operations.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ['No paid module list', 'We removed module prices for now.'],
              ['Free while we finalize', 'Try the ERP in real workflows.'],
              ['Talk to our team', 'We will guide setup and next steps.'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
                <div className="mb-3 size-2 rounded-full bg-[#A8C5A0]" />
                <h3 className="text-sm font-bold text-[#1A1C1E]">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{body}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-[#A8C5A0]/40 bg-white p-6 shadow-[0_18px_50px_rgba(168,197,160,0.14),0_8px_24px_rgba(15,23,42,0.04)]">
            <p className="text-[1.02rem] font-semibold leading-relaxed text-[#1A1C1E]">
              For now, consider this your open trial window. Use the system, explore the modules, and when you need help, our team is one message away.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Contact details are listed below, and you can also book a demo if you want us to walk through the product with your actual workflow in mind.
            </p>
            <button
              type="button"
              onClick={onTalkToUs}
              className="group mt-5 inline-flex items-center gap-2 rounded-xl bg-[#A8C5A0] px-5 py-3 text-sm font-semibold text-[#1A1C1E] shadow-sm transition-all hover:-translate-y-px hover:shadow-md"
            >
              Speak with the team
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6, delay: 0.08, ease: [0.23, 1, 0.32, 1] }}
          className="rounded-[2rem] border border-black/5 bg-white p-4 shadow-[0_22px_60px_rgba(15,23,42,0.08)] md:p-6"
        >
          <PricingIllustration />
        </motion.div>
      </div>
    </section>
  )
}
