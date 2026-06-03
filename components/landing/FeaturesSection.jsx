'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Briefcase,
  Factory,
  Truck,
  Wrench,
  Users,
  BarChart3,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const MODULES = [
  {
    key: 'customer',
    label: 'Customer',
    icon: Briefcase,
    description:
      'Run customer orders end-to-end — from work order to dispatch, invoice, and collection — with GST-compliant paperwork at every step.',
    bullets: [
      'Work Orders with BOM & customer-supplied material',
      'Outward & Inward Challans, GRN reconciliation',
      'GST invoices, payments, debit notes',
      'Proforma invoices and dispatch packing',
    ],
    sketch: 'customer',
  },
  {
    key: 'production',
    label: 'Production',
    icon: Factory,
    description:
      'Plan, schedule and track every shop-floor operation. Turn process masters into daily production logs and recover quality losses.',
    bullets: [
      'Process master & workflow templates',
      'Production scheduler with day-board',
      'Daily production log + downtime tracking',
      'QC queue & quality loss recovery',
    ],
    sketch: 'production',
  },
  {
    key: 'supplier',
    label: 'Supplier',
    icon: Truck,
    description:
      'Manage purchase from RFQ to payment. Inspections built in. Reconcile goods, taxes and balances without spreadsheets.',
    bullets: [
      'Purchase Orders with multi-line GST',
      'GRN with material inspections',
      'Supplier invoices, payments, debit notes',
      'Aging and outstanding views',
    ],
    sketch: 'supplier',
  },
  {
    key: 'vendor',
    label: 'Vendor (Job Work)',
    icon: Wrench,
    description:
      'Send raw material out, get finished output back — fully tracked. First-class job-work flow with separate outward and inward GRN.',
    bullets: [
      'Vendor PO with send-material flow',
      'Outward GRN (raw out), Inward GRN (output back)',
      'Inspection-aware receiving',
      'Vendor invoices, payments, debit notes',
    ],
    sketch: 'vendor',
  },
  {
    key: 'hr',
    label: 'HR & Payroll',
    icon: Users,
    description:
      'A complete people stack for Indian factories — attendance, leaves, advances, payroll runs and payslips, all linked.',
    bullets: [
      'Employees, attendance & overtime',
      'Leave ledger & salary advances',
      'Payroll run with payslip PDFs',
      'Recruitment pipeline',
    ],
    sketch: 'hr',
  },
  {
    key: 'reports',
    label: 'Reports',
    icon: BarChart3,
    description:
      'Thirty-plus exports for the GST department, the bank, and the boss — ready when you need them.',
    bullets: [
      'Customer & supplier aging',
      'Vendor job-work pending',
      'GST sales & purchase registers',
      'Stock register & WO status',
    ],
    sketch: 'reports',
  },
]

export default function FeaturesSection() {
  const [active, setActive] = useState(MODULES[0].key)
  const activeModule = MODULES.find((m) => m.key === active)

  return (
    <section
      id="solutions"
      className="relative py-20 md:py-28"
      style={{ background: '#F4F6F1' }}
    >
      <div className="mx-auto w-full max-w-7xl px-5 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="text-[0.78rem] font-semibold uppercase tracking-[0.16em] text-[#6E9163]">
            One system, every operation
          </p>
          <h2 className="mt-3 text-[1.85rem] font-bold tracking-tight text-[#1A1C1E] md:text-[2.25rem]">
            Modules that fit how Indian factories actually run
          </h2>
        </motion.div>

        {/* Tabs */}
        <div className="mt-10 flex justify-center md:mt-14">
          <div className="flex w-full max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-black/5 bg-white/70 p-1.5 shadow-sm backdrop-blur md:flex-nowrap md:gap-1">
            {MODULES.map((m) => {
              const Icon = m.icon
              const isActive = active === m.key
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setActive(m.key)}
                  className={cn(
                    'relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[0.85rem] font-semibold transition-colors',
                    isActive
                      ? 'text-[#1A1C1E]'
                      : 'text-slate-500 hover:text-[#1A1C1E]'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="features-tab-pill"
                      className="absolute inset-0 rounded-xl"
                      style={{
                        background: '#A8C5A0',
                        boxShadow:
                          '0 4px 14px rgba(168,197,160,0.45), inset 0 1px 0 rgba(255,255,255,0.6)',
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 32,
                      }}
                    />
                  )}
                  <Icon
                    className={cn(
                      'relative z-10 size-4',
                      isActive ? 'text-[#1A1C1E]' : 'text-slate-500'
                    )}
                  />
                  <span className="relative z-10">{m.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab content */}
        <div className="mt-10 md:mt-14">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule.key}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
              className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12"
            >
              {/* Left: copy */}
              <div className="flex flex-col justify-center">
                <div
                  className="inline-flex w-fit items-center gap-2 rounded-full border border-[#A8C5A0]/40 bg-white px-3 py-1 text-[0.78rem] font-semibold text-[#3F5A3A]"
                >
                  <activeModule.icon className="size-3.5" />
                  {activeModule.label}
                </div>
                <h3 className="mt-4 text-[1.55rem] font-bold tracking-tight text-[#1A1C1E] md:text-[1.85rem]">
                  {activeModule.description}
                </h3>

                <ul className="mt-6 space-y-3">
                  {activeModule.bullets.map((b) => (
                    <li
                      key={b}
                      className="flex items-start gap-3 text-[0.975rem] text-slate-700"
                    >
                      <span
                        className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full"
                        style={{
                          background: '#DEEAD9',
                          border: '1px solid rgba(168,197,160,0.55)',
                        }}
                      >
                        <Check className="size-3 text-[#3F5A3A]" />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right: stylized UI sketch */}
              <ModuleSketch which={activeModule.sketch} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

/* -------------------- Real screenshots from the live app -------------------- */

const SCREENSHOTS = {
  customer:   { src: '/landing/customer.png',   title: 'Work Orders' },
  production: { src: '/landing/production.png', title: 'Production Scheduler' },
  supplier:   { src: '/landing/supplier.png',   title: 'Supplier Purchase Orders' },
  vendor:     { src: '/landing/vendor.png',     title: 'Vendor (Job Work) Orders' },
  hr:         { src: '/landing/hr.png',         title: 'Payroll Run' },
  reports:    { src: '/landing/reports.png',    title: 'Report Center' }
}

function ModuleSketch({ which }) {
  const shot = SCREENSHOTS[which] || SCREENSHOTS.customer
  return (
    <div className="relative">
      <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-[0_22px_60px_rgba(15,23,42,0.10),0_4px_14px_rgba(15,23,42,0.04)]">
        {/* macOS-style titlebar */}
        <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/80 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-rose-300" />
            <span className="size-2.5 rounded-full bg-amber-300" />
            <span className="size-2.5 rounded-full bg-emerald-300" />
          </div>
          <div className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-slate-400">
            EKOS · {shot.title}
          </div>
          <div className="text-[0.7rem] font-semibold text-[#3F5A3A]">Live</div>
        </div>
        <div className="bg-white">
          <img
            src={shot.src}
            alt={`${shot.title} — EKOS ERP screenshot`}
            className="block h-auto w-full"
            loading="lazy"
          />
        </div>
      </div>
      {/* glow under the card */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-8 -bottom-8 h-24 rounded-full opacity-40 blur-3xl"
        style={{ background: 'rgba(168,197,160,0.35)' }}
      />
    </div>
  )
}
