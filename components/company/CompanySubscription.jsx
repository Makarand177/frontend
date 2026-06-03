'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Lock,
  Plus,
  ReceiptText,
  RefreshCw,
  Sparkles
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuth } from '@/components/auth/AuthContext'
import { toast } from '@/lib/feedback'
import {
  calculateSubscriptionMonthlyAmount,
  normalizeSubscriptionModuleKeys,
  paidSubscriptionModules
} from '@/lib/subscription-plan'
import { cn } from '@/lib/utils'
import MockPaymentModal from './MockPaymentModal'

const FREE_MODULES = [
  { name: 'Main', description: 'Dashboard and core navigation' },
  { name: 'Organization', description: 'Departments, users, roles' },
  { name: 'Master Data', description: 'Customers, suppliers, vendors, HSN' },
  { name: 'Reports', description: '30+ standard daily reports' }
]

const MODULE_DESCRIPTIONS = {
  machineManagement: 'Machines, instruments, calibrations, machine vendor billing',
  salesManagement: 'Sales RFQ, RFQ lifecycle and quote tracking',
  sales: 'Work orders, BOM, customer GRN, invoicing and payments',
  production: 'Process master, workflows, production scheduler, QC',
  purchase: 'Supplier POs, GRNs, invoices, payments, debit notes',
  subcontracting: 'Vendor POs, outward and inward GRN, vendor payments',
  inventory: 'Material master and warehouse stock with movement audit',
  internalProcurement: 'Internal requests, approvals, vendor POs, payments',
  hr: 'Employees, attendance, payroll, payslips, interviews'
}

const BILLING_OPTIONS = [
  { key: 'monthly', label: 'Monthly', tagline: null },
  { key: 'quarterly', label: 'Quarterly', tagline: 'Save 5%' },
  { key: 'yearly', label: 'Yearly', tagline: 'Save 15%' }
]

const FAQS = [
  {
    q: 'Can I change modules later?',
    a: 'Yes, anytime. Add or remove modules and the next billing cycle recalculates automatically. You only pay for what you actively use.'
  },
  {
    q: 'What if I cancel?',
    a: 'You keep access until the end of the period you have already paid for. After that, your account reverts to the free tier (Main, Organization, Master Data, Reports) and your data stays intact.'
  },
  {
    q: 'How does GST work?',
    a: '18% GST is added to every paid module charge as required under Indian regulations. The GST line is shown separately on every invoice we issue.'
  }
]

function formatCurrencyInr(value, { fractionDigits = 0 } = {}) {
  const amount = Number(value || 0)
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits
  })}`
}

function formatDdMmYyyy(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}-${month}-${year}`
}

function StatTile({ label, value, accent }) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm">
      <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p
        className="mt-2 text-[1.4rem] font-bold tracking-tight"
        style={{ color: accent || '#1A1C1E' }}
      >
        {value}
      </p>
    </div>
  )
}

function DaysRemainingBadge({ days }) {
  if (days === null || days === undefined) return null
  let tone = '#3F5A3A'
  let bg = '#DEEAD9'
  let label = `${days} days remaining`
  if (days <= 0) {
    tone = '#7F1D1D'
    bg = '#FEE2E2'
    label = 'Expired'
  } else if (days <= 7) {
    tone = '#92400E'
    bg = '#FEF3C7'
    label = `${days} days remaining`
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.78rem] font-semibold"
      style={{ background: bg, color: tone }}
    >
      <CalendarClock className="size-3.5" />
      {label}
    </span>
  )
}

function ModuleCard({ module, selected, onToggle, disabled }) {
  return (
    <motion.label
      whileHover={disabled ? undefined : { y: -2 }}
      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        'group relative flex cursor-pointer flex-col gap-3 rounded-2xl border p-4 shadow-sm transition-colors',
        selected
          ? 'border-[#A8C5A0]/70 bg-[#F4F8F1]'
          : 'border-slate-200/70 bg-white hover:border-[#A8C5A0]/40',
        disabled && 'cursor-not-allowed opacity-70'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.95rem] font-semibold text-slate-900">{module.title}</p>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-slate-500">
            {MODULE_DESCRIPTIONS[module.key] || 'Subscription module'}
          </p>
        </div>
        <Checkbox
          checked={selected}
          disabled={disabled}
          onCheckedChange={() => !disabled && onToggle(module.key)}
          aria-label={`Toggle ${module.title}`}
        />
      </div>
      <div className="flex items-baseline gap-1.5">
        <span
          className="text-[1rem] font-bold tracking-tight"
          style={{ color: selected ? '#3F5A3A' : '#1A1C1E' }}
        >
          {formatCurrencyInr(module.monthlyCharge)}
        </span>
        <span className="text-[0.78rem] text-slate-500">/ month</span>
      </div>
    </motion.label>
  )
}

function FreeModuleCard({ module }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
      <div className="min-w-0">
        <p className="text-[0.95rem] font-semibold text-slate-900">{module.name}</p>
        <p className="mt-1 text-[0.78rem] leading-relaxed text-slate-500">
          {module.description}
        </p>
      </div>
      <span
        className="inline-flex size-6 items-center justify-center rounded-full"
        style={{ background: '#DEEAD9', color: '#3F5A3A' }}
        aria-hidden="true"
      >
        <CheckCircle2 className="size-3.5" />
      </span>
    </div>
  )
}

function BillingPeriodToggle({ value, onChange, disabled }) {
  return (
    <div
      role="group"
      aria-label="Billing period"
      className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-1"
    >
      {BILLING_OPTIONS.map((option) => {
        const active = value === option.key
        return (
          <button
            type="button"
            key={option.key}
            onClick={() => !disabled && onChange(option.key)}
            aria-pressed={active}
            disabled={disabled}
            className={cn(
              'flex flex-col items-center justify-center rounded-xl px-3 py-2 text-[0.85rem] font-semibold transition-all',
              active
                ? 'bg-white text-slate-900 shadow-sm shadow-slate-950/5 ring-1 ring-[#A8C5A0]/60'
                : 'text-slate-500 hover:text-slate-700',
              disabled && 'cursor-not-allowed opacity-60'
            )}
            style={active ? { color: '#3F5A3A' } : undefined}
          >
            <span>{option.label}</span>
            {option.tagline && (
              <span
                className="mt-0.5 text-[0.7rem] font-semibold"
                style={{ color: active ? '#6E9163' : '#88A683' }}
              >
                {option.tagline}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState(0)
  return (
    <div className="space-y-3">
      {FAQS.map((faq, i) => {
        const isOpen = openIndex === i
        return (
          <div
            key={faq.q}
            className={cn(
              'overflow-hidden rounded-2xl border bg-white transition-shadow',
              isOpen
                ? 'border-[#A8C5A0]/40 shadow-[0_8px_28px_rgba(15,23,42,0.05)]'
                : 'border-slate-200/70 shadow-sm'
            )}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-[0.95rem] font-semibold text-slate-900">{faq.q}</span>
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border transition-all',
                  isOpen
                    ? 'rotate-45 border-[#A8C5A0]/50 bg-[#DEEAD9] text-[#3F5A3A]'
                    : 'border-slate-200 bg-white text-slate-500'
                )}
              >
                <Plus className="size-3.5" />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-5 text-[0.88rem] leading-relaxed text-slate-600">
                    {faq.a}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}

export default function CompanySubscription() {
  const { user, updateUser } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [subscription, setSubscription] = useState(null)
  const [recentPayments, setRecentPayments] = useState([])
  const [selectedModules, setSelectedModules] = useState([])
  const [billingPeriod, setBillingPeriod] = useState('yearly')
  const [quote, setQuote] = useState(null)
  const [showHistory, setShowHistory] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [quoteLoading, setQuoteLoading] = useState(false)

  const canCheckout = user?.is_super_admin || user?.is_platform_superadmin

  const loadSubscription = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/company/subscription')
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load subscription.')
      }
      const next = data.data || {}
      setSubscription(next)
      setRecentPayments(Array.isArray(next.recent_payments) ? next.recent_payments : [])
      setSelectedModules(normalizeSubscriptionModuleKeys(next.subscribed_module_keys || []))
      const nextPeriod = next.subscription?.billing_period || next.subscription_billing_period || 'yearly'
      if (nextPeriod && BILLING_OPTIONS.some((option) => option.key === nextPeriod)) {
        setBillingPeriod(nextPeriod)
      }
    } catch (loadError) {
      setError(loadError.message || 'Unable to load subscription.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSubscription()
  }, [loadSubscription])

  // Recompute the quote against the live API whenever modules or period change.
  useEffect(() => {
    let cancelled = false

    if (!selectedModules.length) {
      setQuote(null)
      return () => { cancelled = true }
    }

    setQuoteLoading(true)
    fetch('/api/company/subscription/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        module_keys: selectedModules,
        billing_period: billingPeriod
      })
    })
      .then((response) => response.json().catch(() => ({})))
      .then((data) => {
        if (cancelled) return
        if (data?.success && data.data) {
          setQuote(data.data)
        }
      })
      .catch(() => { /* silent — local fallback below covers totals */ })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false)
      })

    return () => { cancelled = true }
  }, [selectedModules, billingPeriod])

  const monthlyTotalLocal = useMemo(
    () => calculateSubscriptionMonthlyAmount(selectedModules),
    [selectedModules]
  )

  const toggleModule = (key) => {
    setSelectedModules((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return normalizeSubscriptionModuleKeys([...next])
    })
  }

  const handleContinueToPayment = () => {
    if (!canCheckout) {
      toast.error('Only company admins can complete payment.')
      return
    }
    if (!selectedModules.length) {
      toast.error('Pick at least one paid module to continue.')
      return
    }
    if (!quote) {
      toast.error('Recalculating quote, please try again in a moment.')
      return
    }
    setPaymentOpen(true)
  }

  const handlePaymentSuccess = async (data) => {
    if (data?.user) {
      updateUser(data.user)
    }
    await loadSubscription()
  }

  const summary = subscription?.subscription
  const status = String(summary?.status || subscription?.subscription_status || '').toLowerCase()
  const isActive = status === 'active' || status === 'trial'
  const days = summary?.days_remaining ?? subscription?.days_remaining ?? null

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center shadow-sm">
        <RefreshCw className="mx-auto mb-4 size-6 animate-spin" style={{ color: '#88A683' }} />
        <p className="text-sm text-slate-500">Loading subscription...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* A. Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
        className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p
              className="text-[0.72rem] font-semibold uppercase tracking-[0.16em]"
              style={{ color: '#6E9163' }}
            >
              Organization
            </p>
            <h1 className="mt-2 text-[1.5rem] font-bold tracking-tight text-slate-900 md:text-[1.75rem]">
              Manage subscription
            </h1>
            <p className="mt-2 max-w-2xl text-[0.95rem] leading-relaxed text-slate-600">
              Pick your plan, billing cycle, and complete payment to activate. Free modules
              (Main, Organization, Master Data, Reports) are always included.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={loadSubscription}>
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        </div>

        {error && (
          <div
            className="mt-5 flex items-start gap-3 rounded-xl border border-red-200/70 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {error}
          </div>
        )}

        {!canCheckout && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200/70 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <Lock className="mt-0.5 size-4 shrink-0" />
            Payment can only be completed by a company super-admin. You can preview pricing
            but not change the plan.
          </div>
        )}
      </motion.div>

      {/* B. Current status */}
      {isActive && summary && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
          className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-[1.05rem] font-semibold text-slate-900">Current subscription</h2>
              <p className="mt-1 text-[0.85rem] text-slate-500">
                Status: <span className="font-semibold capitalize text-slate-700">{status}</span>
              </p>
            </div>
            <DaysRemainingBadge days={days} />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <StatTile
              label="Active modules"
              value={String(summary.subscribed_module_keys?.length || 0)}
              accent="#3F5A3A"
            />
            <StatTile
              label="Billing period"
              value={(summary.billing_period || 'monthly').replace(/^./, (c) => c.toUpperCase())}
            />
            <StatTile
              label="Next renewal"
              value={formatDdMmYyyy(summary.end_date)}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            aria-expanded={showHistory}
            className="mt-5 inline-flex items-center gap-1.5 text-[0.85rem] font-semibold text-slate-600 hover:text-slate-900"
          >
            <ReceiptText className="size-4" />
            View payment history
            <ChevronDown
              className={cn('size-4 transition-transform', showHistory && 'rotate-180')}
            />
          </button>

          <AnimatePresence initial={false}>
            {showHistory && (
              <motion.div
                key="history"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/70">
                  <table className="w-full text-left text-[0.85rem]">
                    <thead className="bg-slate-50 text-[0.75rem] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Reference</th>
                        <th className="px-4 py-2.5">Period</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentPayments.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-4 text-center text-slate-500">
                            No payments yet.
                          </td>
                        </tr>
                      )}
                      {recentPayments.map((payment) => (
                        <tr key={payment.id}>
                          <td className="px-4 py-2.5 text-slate-700">
                            {formatDdMmYyyy(payment.payment_date)}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[0.78rem] text-slate-500">
                            {payment.reference_no || '-'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {formatDdMmYyyy(payment.subscription_from)} -{' '}
                            {formatDdMmYyyy(payment.subscription_to)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                            {formatCurrencyInr(payment.amount, { fractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {/* C. Billing period toggle */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[1.05rem] font-semibold text-slate-900">Billing cycle</h2>
                <p className="mt-1 text-[0.85rem] text-slate-500">
                  Longer cycles are cheaper. Cancel anytime.
                </p>
              </div>
              <Sparkles className="size-5" style={{ color: '#88A683' }} aria-hidden="true" />
            </div>
            <div className="mt-4">
              <BillingPeriodToggle
                value={billingPeriod}
                onChange={setBillingPeriod}
                disabled={!canCheckout}
              />
            </div>
          </motion.div>

          {/* D. Module selection */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm"
          >
            <h2 className="text-[1.05rem] font-semibold text-slate-900">Free for everyone</h2>
            <p className="mt-1 text-[0.85rem] text-slate-500">
              These modules are included with every account, always.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {FREE_MODULES.map((module) => (
                <FreeModuleCard key={module.name} module={module} />
              ))}
            </div>

            <div className="mt-7 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[1.05rem] font-semibold text-slate-900">Paid modules</h2>
                <p className="mt-1 text-[0.85rem] text-slate-500">
                  Tick the modules you want, then pick a billing cycle on the right.
                </p>
              </div>
              <span className="text-[0.85rem] font-semibold text-slate-600">
                {selectedModules.length} selected
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {paidSubscriptionModules.map((module) => (
                <ModuleCard
                  key={module.key}
                  module={module}
                  selected={selectedModules.includes(module.key)}
                  onToggle={toggleModule}
                  disabled={!canCheckout}
                />
              ))}
            </div>
          </motion.div>

          {/* F. FAQ */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm"
          >
            <h2 className="text-[1.05rem] font-semibold text-slate-900">
              Frequently asked
            </h2>
            <p className="mt-1 mb-4 text-[0.85rem] text-slate-500">
              Quick answers about modules, cancellations, and tax.
            </p>
            <FaqAccordion />
          </motion.div>
        </div>

        {/* E. Order summary (sticky on desktop) */}
        <motion.aside
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="lg:sticky lg:top-6 lg:self-start"
        >
          <div className="overflow-hidden rounded-2xl border border-[#A8C5A0]/40 bg-white shadow-[0_18px_50px_rgba(168,197,160,0.18),0_8px_24px_rgba(15,23,42,0.05)]">
            <div
              aria-hidden="true"
              className="h-1.5 w-full"
              style={{ background: '#A8C5A0' }}
            />
            <div className="space-y-5 p-6">
              <div>
                <h2 className="text-[1.05rem] font-semibold text-slate-900">Order summary</h2>
                <p className="mt-1 text-[0.82rem] text-slate-500">
                  Live preview based on your selection.
                </p>
              </div>

              <div className="space-y-2 border-y border-slate-100 py-4">
                {selectedModules.length === 0 ? (
                  <p className="text-[0.85rem] italic text-slate-500">
                    No modules selected yet.
                  </p>
                ) : (
                  paidSubscriptionModules
                    .filter((module) => selectedModules.includes(module.key))
                    .map((module) => (
                      <div
                        key={module.key}
                        className="flex items-baseline justify-between gap-3 text-[0.88rem]"
                      >
                        <span className="text-slate-700">{module.title}</span>
                        <span className="text-slate-500">
                          {formatCurrencyInr(module.monthlyCharge)}/mo
                        </span>
                      </div>
                    ))
                )}
              </div>

              <div className="space-y-2 text-[0.88rem]">
                <div className="flex justify-between text-slate-600">
                  <span>
                    Subtotal{' '}
                    <span className="text-[0.78rem] text-slate-400">
                      ({quote?.period_months || 1}{' '}
                      {quote?.period_months === 1 ? 'month' : 'months'} x{' '}
                      {formatCurrencyInr(monthlyTotalLocal)})
                    </span>
                  </span>
                  <span className="font-semibold text-slate-700">
                    {formatCurrencyInr(quote?.period_subtotal ?? monthlyTotalLocal * (quote?.period_months || 1), { fractionDigits: 2 })}
                  </span>
                </div>
                {quote && quote.discount_pct > 0 && (
                  <div className="flex justify-between" style={{ color: '#3F5A3A' }}>
                    <span>
                      {quote.period_label} discount {quote.discount_pct}%
                    </span>
                    <span className="font-semibold">
                      &minus; {formatCurrencyInr(quote.discount_amount, { fractionDigits: 2 })}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST 18%</span>
                  <span className="font-semibold text-slate-700">
                    + {formatCurrencyInr(quote?.gst_amount ?? 0, { fractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F8F1] p-4">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#6E9163]">
                  Total payable
                </p>
                <p
                  className="mt-1 text-[1.7rem] font-bold tracking-tight"
                  style={{ color: '#3F5A3A' }}
                >
                  {formatCurrencyInr(quote?.payable ?? 0, { fractionDigits: 2 })}
                </p>
                <p className="mt-1 text-[0.78rem] text-slate-500">
                  Billed every{' '}
                  {quote?.period_months === 12
                    ? 'year'
                    : quote?.period_months === 3
                      ? '3 months'
                      : 'month'}
                  . Cancel anytime.
                </p>
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleContinueToPayment}
                disabled={!canCheckout || !selectedModules.length || !quote || quoteLoading}
                className="w-full"
              >
                <Lock className="size-4" />
                Continue to payment
              </Button>

              <p className="text-center text-[0.72rem] text-slate-400">
                Secure mock checkout. No real card is charged.
              </p>
            </div>
          </div>
        </motion.aside>
      </div>

      <MockPaymentModal
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        quote={quote}
        billingPeriod={billingPeriod}
        moduleKeys={selectedModules}
        onSuccess={handlePaymentSuccess}
      />
    </div>
  )
}
