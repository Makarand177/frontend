'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Building2, RefreshCw, Save, Settings, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { buildApiUrl } from '@/lib/auth-url'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/components/auth/AuthContext'
import { calculateSubscriptionMonthlyAmount, normalizeSubscriptionModuleKeys, paidSubscriptionModules } from '@/lib/subscription-plan'
import { toDateInputValue, todayDateInput } from '@/lib/date-input'

function formatDate(value) {
  if (!value) return ''

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

function formatCurrency(value) {
  return `Rs. ${Number(value || 0).toLocaleString('en-IN')}`
}

export default function AllCompaniesList() {
  const { user } = useAuth()
  const editPanelRef = useRef(null)
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [pendingCompanyId, setPendingCompanyId] = useState(null)
  const [editingCompanyId, setEditingCompanyId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [history, setHistory] = useState({ changes: [], payments: [] })
  const [historyLoading, setHistoryLoading] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    payment_date: '',
    amount: '',
    payment_mode: '',
    reference_no: '',
    subscription_from: '',
    subscription_to: '',
    notes: ''
  })

  const loadCompanies = async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setError('')

    try {
      const response = await fetch(buildApiUrl('/api/superadmin/companies'))
      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load companies.')
      }

      setCompanies(Array.isArray(data.data) ? data.data : [])
    } catch (loadError) {
      setError(loadError.message || 'Unable to load companies.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadCompanies()
  }, [])

  useEffect(() => {
    if (!editForm || !editingCompanyId) return

    const frame = requestAnimationFrame(() => {
      editPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })

    return () => cancelAnimationFrame(frame)
  }, [editForm, editingCompanyId])

  const summary = useMemo(() => ({
    total: companies.length,
    active: companies.filter((company) => company.subscription_active).length,
    trial: companies.filter((company) => company.subscription_status === 'trial').length,
    disabled: companies.filter((company) => !company.subscription_active).length
  }), [companies])

  const startEditing = (company) => {
    const moduleKeys = normalizeSubscriptionModuleKeys(company.subscribed_module_keys || [])
    setEditingCompanyId(company.company_id)
    setError('')
    setEditForm({
      subscription_active: company.subscription_active === true,
      subscription_status: company.subscription_status || 'trial',
      subscription_start_date: toDateInputValue(company.subscription_start_date),
      subscription_end_date: toDateInputValue(company.subscription_end_date),
      subscription_trial_ends_at: toDateInputValue(company.subscription_trial_ends_at),
      subscription_trial_months: Number(company.subscription_trial_months || 2),
      subscription_billing_model: company.subscription_billing_model || 'prepaid',
      subscribed_module_keys: moduleKeys,
      subscription_monthly_amount: Number(company.subscription_monthly_amount || calculateSubscriptionMonthlyAmount(moduleKeys)),
      subscription_notes: company.subscription_notes || ''
    })
    setPaymentForm({
      payment_date: todayDateInput(),
      amount: Number(company.subscription_monthly_amount || calculateSubscriptionMonthlyAmount(moduleKeys)) || '',
      payment_mode: '',
      reference_no: '',
      subscription_from: toDateInputValue(company.subscription_end_date) || todayDateInput(),
      subscription_to: '',
      notes: ''
    })
    loadSubscriptionHistory(company.company_id)
  }

  const stopEditing = () => {
    setEditingCompanyId(null)
    setEditForm(null)
    setHistory({ changes: [], payments: [] })
  }

  const loadSubscriptionHistory = async (companyId) => {
    if (!companyId) return
    setHistoryLoading(true)
    try {
      const response = await fetch(buildApiUrl(`/api/superadmin/companies/${companyId}/subscription-history`))
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load subscription history.')
      }
      setHistory({
        changes: Array.isArray(data.data?.changes) ? data.data.changes : [],
        payments: Array.isArray(data.data?.payments) ? data.data.payments : []
      })
    } catch (historyError) {
      setError(historyError.message || 'Unable to load subscription history.')
    } finally {
      setHistoryLoading(false)
    }
  }

  const toggleModule = (moduleKey) => {
    setEditForm((prev) => {
      if (!prev) return prev
      const selected = new Set(prev.subscribed_module_keys || [])
      if (selected.has(moduleKey)) {
        selected.delete(moduleKey)
      } else {
        selected.add(moduleKey)
      }
      const nextKeys = normalizeSubscriptionModuleKeys([...selected])
      return {
        ...prev,
        subscribed_module_keys: nextKeys,
        subscription_monthly_amount: calculateSubscriptionMonthlyAmount(nextKeys)
      }
    })
  }

  const saveSubscription = async () => {
    if (!editingCompanyId || !editForm) return

    setPendingCompanyId(editingCompanyId)
    setError('')

    try {
      const response = await fetch(buildApiUrl(`/api/superadmin/companies/${editingCompanyId}/subscription`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editForm)
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to update subscription.')
      }

      setCompanies((prev) => prev.map((row) => (
        row.company_id === editingCompanyId ? { ...row, ...(data.data || {}) } : row
      )))
      stopEditing()
    } catch (saveError) {
      setError(saveError.message || 'Unable to update subscription.')
    } finally {
      setPendingCompanyId(null)
    }
  }

  const recordPayment = async () => {
    if (!editingCompanyId) return

    setPendingCompanyId(editingCompanyId)
    setError('')

    try {
      const response = await fetch(buildApiUrl(`/api/superadmin/companies/${editingCompanyId}/subscription-payments`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(paymentForm)
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to record payment.')
      }

      if (data.data?.company) {
        setCompanies((prev) => prev.map((row) => (
          row.company_id === editingCompanyId ? { ...row, ...(data.data.company || {}) } : row
        )))
        setEditForm((prev) => prev ? {
          ...prev,
          subscription_active: data.data.company.subscription_active === true,
          subscription_status: data.data.company.subscription_status || prev.subscription_status,
          subscription_start_date: toDateInputValue(data.data.company.subscription_start_date),
          subscription_end_date: toDateInputValue(data.data.company.subscription_end_date),
          subscription_trial_ends_at: toDateInputValue(data.data.company.subscription_trial_ends_at),
          subscription_trial_months: Number(data.data.company.subscription_trial_months || prev.subscription_trial_months),
          subscription_billing_model: data.data.company.subscription_billing_model || prev.subscription_billing_model,
          subscribed_module_keys: normalizeSubscriptionModuleKeys(data.data.company.subscribed_module_keys || prev.subscribed_module_keys),
          subscription_monthly_amount: Number(data.data.company.subscription_monthly_amount || prev.subscription_monthly_amount),
          subscription_notes: data.data.company.subscription_notes || prev.subscription_notes
        } : prev)
      }

      setPaymentForm({
        payment_date: todayDateInput(),
        amount: paymentForm.amount,
        payment_mode: '',
        reference_no: '',
        subscription_from: paymentForm.subscription_to || paymentForm.subscription_from,
        subscription_to: '',
        notes: ''
      })
      await loadSubscriptionHistory(editingCompanyId)
    } catch (paymentError) {
      setError(paymentError.message || 'Unable to record payment.')
    } finally {
      setPendingCompanyId(null)
    }
  }

  const handleToggle = async (company) => {
    const nextValue = !company.subscription_active
    setPendingCompanyId(company.company_id)
    setError('')

    try {
      const response = await fetch(buildApiUrl(`/api/superadmin/companies/${company.company_id}/subscription`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ subscription_active: nextValue })
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to update company status.')
      }

      setCompanies((prev) => prev.map((row) => (
        row.company_id === company.company_id
          ? { ...row, ...(data.data || {}), subscription_active: nextValue }
          : row
      )))
    } catch (toggleError) {
      setError(toggleError.message || 'Unable to update company status.')
    } finally {
      setPendingCompanyId(null)
    }
  }

  if (!user?.is_platform_superadmin) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-red-700">
        Platform superadmin access is required for this screen.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
              <ShieldCheck className="h-4 w-4" />
              Superadmin Control
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">All Companies</h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-600">
                Review every tenant on the platform and disable login access company-wide when a subscription is inactive.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadCompanies({ silent: true })}
            disabled={refreshing || loading}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Total Companies</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{summary.total}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Enabled</p>
            <p className="mt-2 text-3xl font-bold text-emerald-900">{summary.active}</p>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Trial</p>
            <p className="mt-2 text-3xl font-bold text-blue-900">{summary.trial}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">Disabled</p>
            <p className="mt-2 text-3xl font-bold text-amber-900">{summary.disabled}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {editForm && (
        <div ref={editPanelRef} className="scroll-mt-24 rounded-[28px] border border-blue-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Edit Subscription</h2>
              <p className="mt-1 text-sm text-slate-500">Choose paid modules, subscription dates, and prepaid billing amount.</p>
            </div>
            <button
              type="button"
              onClick={stopEditing}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-4">
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              Status
              <select
                value={editForm.subscription_status}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_status: event.target.value, subscription_active: !['expired', 'suspended'].includes(event.target.value) }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-blue-500"
              >
                <option value="trial">Trial</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              Start Date
              <input
                type="date"
                value={editForm.subscription_start_date}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_start_date: event.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              End Date
              <input
                type="date"
                value={editForm.subscription_end_date}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_end_date: event.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              Trial Ends
              <input
                type="date"
                value={editForm.subscription_trial_ends_at}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_trial_ends_at: event.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              Trial Months
              <input
                type="number"
                min="0"
                value={editForm.subscription_trial_months}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_trial_months: Number(event.target.value || 0) }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              Billing Model
              <select
                value={editForm.subscription_billing_model}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_billing_model: event.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-blue-500"
              >
                <option value="prepaid">Prepaid</option>
              </select>
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              Monthly Amount
              <input
                type="number"
                min="0"
                value={editForm.subscription_monthly_amount}
                onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_monthly_amount: Number(event.target.value || 0) }))}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-500"
              />
            </label>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Calculated</p>
              <p className="mt-1 text-2xl font-black text-emerald-900">{formatCurrency(calculateSubscriptionMonthlyAmount(editForm.subscribed_module_keys))}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {paidSubscriptionModules.map((module) => {
              const checked = editForm.subscribed_module_keys.includes(module.key)
              return (
                <label key={module.key} className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-sm transition ${checked ? 'border-blue-300 bg-blue-50 text-blue-950' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                  <span>
                    <span className="block font-bold">{module.title}</span>
                    <span className="text-xs">{formatCurrency(module.monthlyCharge)} / month</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModule(module.key)}
                    className="h-5 w-5"
                  />
                </label>
              )
            })}
          </div>

          <label className="mt-5 block space-y-1 text-sm font-semibold text-slate-700">
            Notes
            <textarea
              value={editForm.subscription_notes}
              onChange={(event) => setEditForm((prev) => ({ ...prev, subscription_notes: event.target.value }))}
              className="min-h-24 w-full rounded-2xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
              placeholder="Internal notes for this subscription..."
            />
          </label>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={saveSubscription}
              disabled={pendingCompanyId === editingCompanyId}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {pendingCompanyId === editingCompanyId ? 'Saving...' : 'Save Subscription'}
            </button>
          </div>

          <div className="mt-8 grid gap-5 xl:grid-cols-[1fr_1.2fr]">
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5">
              <h3 className="text-lg font-bold text-emerald-950">Record Prepaid Payment</h3>
              <p className="mt-1 text-sm text-emerald-800">Recording a payment with a subscription-to date extends the company access period.</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <label className="space-y-1 text-sm font-semibold text-emerald-950">
                  Payment Date
                  <input type="date" value={paymentForm.payment_date} onChange={(event) => setPaymentForm((prev) => ({ ...prev, payment_date: event.target.value }))} className="h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 font-normal outline-none focus:border-emerald-500" />
                </label>
                <label className="space-y-1 text-sm font-semibold text-emerald-950">
                  Amount
                  <input type="number" min="0" value={paymentForm.amount} onChange={(event) => setPaymentForm((prev) => ({ ...prev, amount: event.target.value }))} className="h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 font-normal outline-none focus:border-emerald-500" />
                </label>
                <label className="space-y-1 text-sm font-semibold text-emerald-950">
                  Payment Mode
                  <input value={paymentForm.payment_mode} onChange={(event) => setPaymentForm((prev) => ({ ...prev, payment_mode: event.target.value }))} placeholder="UPI / Bank / Cash" className="h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 font-normal outline-none focus:border-emerald-500" />
                </label>
                <label className="space-y-1 text-sm font-semibold text-emerald-950">
                  Reference No.
                  <input value={paymentForm.reference_no} onChange={(event) => setPaymentForm((prev) => ({ ...prev, reference_no: event.target.value }))} placeholder="Txn / receipt reference" className="h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 font-normal outline-none focus:border-emerald-500" />
                </label>
                <label className="space-y-1 text-sm font-semibold text-emerald-950">
                  Subscription From
                  <input type="date" value={paymentForm.subscription_from} onChange={(event) => setPaymentForm((prev) => ({ ...prev, subscription_from: event.target.value }))} className="h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 font-normal outline-none focus:border-emerald-500" />
                </label>
                <label className="space-y-1 text-sm font-semibold text-emerald-950">
                  Subscription To
                  <input type="date" value={paymentForm.subscription_to} onChange={(event) => setPaymentForm((prev) => ({ ...prev, subscription_to: event.target.value }))} className="h-10 w-full rounded-xl border border-emerald-200 bg-white px-3 font-normal outline-none focus:border-emerald-500" />
                </label>
              </div>
              <label className="mt-3 block space-y-1 text-sm font-semibold text-emerald-950">
                Payment Notes
                <textarea value={paymentForm.notes} onChange={(event) => setPaymentForm((prev) => ({ ...prev, notes: event.target.value }))} className="min-h-20 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 font-normal outline-none focus:border-emerald-500" />
              </label>
              <button
                type="button"
                onClick={recordPayment}
                disabled={pendingCompanyId === editingCompanyId || !paymentForm.amount}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                Record Payment
              </button>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-lg font-bold text-slate-950">Subscription History</h3>
              {historyLoading ? (
                <p className="mt-4 text-sm text-slate-500">Loading history...</p>
              ) : (
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="text-sm font-bold text-slate-700">Payments</p>
                    <div className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
                      {history.payments.length ? history.payments.map((payment) => (
                        <div key={payment.id} className="rounded-2xl border border-white bg-white p-3 text-sm shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{formatCurrency(payment.amount)}</span>
                            <span className="text-xs text-slate-500">{formatDate(payment.payment_date)}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{payment.payment_mode || '-'} {payment.reference_no ? `- ${payment.reference_no}` : ''}</p>
                          <p className="mt-1 text-xs text-slate-600">{formatDate(payment.subscription_from)} to {formatDate(payment.subscription_to)}</p>
                        </div>
                      )) : <p className="text-sm text-slate-500">No payments recorded yet.</p>}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-700">Changes</p>
                    <div className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
                      {history.changes.length ? history.changes.map((change) => (
                        <div key={change.id} className="rounded-2xl border border-white bg-white p-3 text-sm shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{change.changed_by_name || change.change_source}</span>
                            <span className="text-xs text-slate-500">{formatDate(change.changed_at)}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{change.change_source}</p>
                          {!!(change.added_module_keys || []).length && <p className="mt-1 text-xs text-emerald-700">Added: {(change.added_module_keys || []).join(', ')}</p>}
                          {!!(change.removed_module_keys || []).length && <p className="mt-1 text-xs text-red-700">Removed: {(change.removed_module_keys || []).join(', ')}</p>}
                        </div>
                      )) : <p className="text-sm text-slate-500">No changes recorded yet.</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Tenant Subscription Access</h2>
            <p className="text-sm text-slate-500">Last payment is intentionally blank until subscription billing is onboarded.</p>
          </div>
          <Badge variant="outline" className="border-slate-300 bg-slate-50 text-slate-700">
            Platform only
          </Badge>
        </div>

        {loading ? (
          <div className="flex items-center justify-center px-6 py-16 text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            Loading companies...
          </div>
        ) : (
          <div className="overflow-x-auto px-2 pb-2">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Company ID</TableHead>
                  <TableHead>Company Name</TableHead>
                  <TableHead>Key Person</TableHead>
                  <TableHead>Contact Number</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Date of Registration</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Monthly</TableHead>
                  <TableHead>Modules</TableHead>
                  <TableHead className="text-right">Enable / Disable</TableHead>
                  <TableHead className="text-right">Edit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.length ? companies.map((company) => {
                  const isPending = pendingCompanyId === company.company_id
                  const isEnabled = company.subscription_active === true

                  return (
                    <TableRow key={company.company_id} className="align-middle">
                      <TableCell className="font-mono text-sm font-semibold text-slate-700">{company.company_id}</TableCell>
                      <TableCell>
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl ${isEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{company.company_name}</div>
                            <div className="mt-1">
                              <Badge variant="outline" className={isEnabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                                {isEnabled ? 'Enabled' : 'Disabled'}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{company.key_person || '-'}</TableCell>
                      <TableCell>{company.contact_number || '-'}</TableCell>
                      <TableCell className="text-slate-600">{company.email || '-'}</TableCell>
                      <TableCell>{formatDate(company.registration_date) || '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">
                          {company.subscription_status || (isEnabled ? 'active' : 'suspended')}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDate(company.subscription_end_date) || '-'}</TableCell>
                      <TableCell className="font-semibold text-slate-700">{formatCurrency(company.subscription_monthly_amount)}</TableCell>
                      <TableCell>{normalizeSubscriptionModuleKeys(company.subscribed_module_keys || []).length}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-3">
                          <span className={`text-xs font-semibold uppercase tracking-[0.16em] ${isEnabled ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {isEnabled ? 'Enabled' : 'Disabled'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggle(company)}
                            disabled={isPending}
                            aria-pressed={isEnabled}
                            className={`relative inline-flex h-7 w-14 items-center rounded-full transition ${isEnabled ? 'bg-emerald-500' : 'bg-slate-300'} ${isPending ? 'cursor-not-allowed opacity-60' : ''}`}
                          >
                            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm transition-transform ${isEnabled ? 'translate-x-7' : 'translate-x-1'}`}>
                              {isEnabled ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                            </span>
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          type="button"
                          onClick={() => startEditing(company)}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Settings className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </TableCell>
                    </TableRow>
                  )
                }) : (
                  <TableRow>
                    <TableCell colSpan={11} className="py-12 text-center text-slate-500">
                      No companies found yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}
