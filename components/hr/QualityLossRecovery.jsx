'use client'

import { useCallback, useEffect, useState } from 'react'
import { Eye, History, RefreshCw, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { API, formatCurrency, formatQty } from './hrShared'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

const STATUS_OPTIONS = ['Pending Review', 'Approved', 'Exempted', 'Recovered', 'Carry Forward']

function statusClass(status) {
  if (status === 'Approved') return 'bg-emerald-100 text-emerald-700'
  if (status === 'Recovered') return 'bg-blue-100 text-blue-700'
  if (status === 'Exempted') return 'bg-slate-100 text-slate-700'
  if (status === 'Carry Forward') return 'bg-amber-100 text-amber-700'
  return 'bg-rose-100 text-rose-700'
}

function buildForm(row = {}) {
  const approvedRecoveryAmount = Number(row.approved_recovery_amount || 0)
  return {
    recovery_status: row.recovery_status || 'Pending Review',
    approved_recovery_amount: approvedRecoveryAmount > 0 ? String(row.approved_recovery_amount) : '',
    decision: row.decision || '',
    remarks: row.remarks || ''
  }
}

function clampMoneyInput(rawValue, maxAmount) {
  if (rawValue === '') return ''
  const parsed = Number(rawValue)
  if (!Number.isFinite(parsed)) return rawValue
  const clamped = Math.max(0, Math.min(parsed, Number(maxAmount || 0)))
  return String(clamped)
}

export default function QualityLossRecovery() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [notice, setNotice] = useState(null)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(buildForm())
  const [decisionStatusTouched, setDecisionStatusTouched] = useState(false)
  const [pulseDecisionStatus, setPulseDecisionStatus] = useState(false)
  const [auditTrail, setAuditTrail] = useState([])
  const [showAuditTrail, setShowAuditTrail] = useState(false)
  const [loadingAuditTrail, setLoadingAuditTrail] = useState(false)

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true)
      setNotice(null)
      const params = new URLSearchParams()
      params.set('status', status)
      if (search.trim()) params.set('search', search.trim())
      const response = await fetch(`${API}/production/qc/recoveries?${params.toString()}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load quality loss recoveries.')
      setRecords(data.data || [])
    } catch (error) {
      console.error(error)
      setNotice({ type: 'error', message: error.message || 'Failed to load quality loss recoveries.' })
    } finally {
      setLoading(false)
    }
  }, [search, status])

  useEffect(() => { loadRecords() }, [loadRecords])

  function openRecord(row) {
    setSelected(row)
    setForm(buildForm(row))
    setDecisionStatusTouched(false)
    setPulseDecisionStatus(false)
    setNotice(null)
  }

  async function saveRecord() {
    if (!selected) return
    const approvedAmount = Number(form.approved_recovery_amount || 0)

    if (approvedAmount > Number(selected.loss_amount || 0)) {
      setNotice({ type: 'error', message: 'Approved recovery cannot exceed recorded loss amount.' })
      return
    }
    if (selected.recovery_status === 'Pending Review' && !decisionStatusTouched) {
      setNotice({ type: 'warning', message: 'Please update Decision Status before saving this recovery decision.' })
      setPulseDecisionStatus(false)
      window.setTimeout(() => setPulseDecisionStatus(true), 0)
      return
    }
    try {
      setSaving(true)
      const response = await fetch(`${API}/production/qc/recoveries/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          approved_recovery_amount: approvedAmount
        })
      })
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to update quality loss recovery.')
      setSelected(null)
      setNotice({ type: 'success', message: 'Quality loss recovery decision saved.' })
      await loadRecords()
    } catch (error) {
      console.error(error)
      setNotice({ type: 'error', message: error.message || 'Failed to update quality loss recovery.' })
    } finally {
      setSaving(false)
    }
  }

  async function fetchAuditTrail() {
    if (!selected?.id) return
    try {
      setLoadingAuditTrail(true)
      const response = await fetch(`${API}/audit-log?table_name=hr_quality_loss_recoveries&record_id=${selected.id}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load audit trail.')
      setAuditTrail(data.data || [])
      setShowAuditTrail(true)
    } catch (error) {
      console.error(error)
      setNotice({ type: 'error', message: error.message || 'Failed to load audit trail.' })
    } finally {
      setLoadingAuditTrail(false)
    }
  }

  return (
    <div className="space-y-6">
      <style>{`
        @keyframes quality-loss-decision-pulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
          50% { transform: scale(1.2); box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.18); }
        }
        .quality-loss-decision-pulse {
          animation: quality-loss-decision-pulse 650ms ease-in-out 2;
          transform-origin: center;
          will-change: transform;
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-950">Quality Loss Recovery</h1>
          <p className="mt-1 text-slate-500">Review QC rejection losses before any salary recovery decision.</p>
        </div>
        <Button variant="outline" onClick={loadRecords} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {notice ? (
        <div className={`rounded-2xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : notice.type === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {notice.message}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[280px] flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && loadRecords()} placeholder="Search operator, employee, WO, item..." className="pl-10" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[210px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {STATUS_OPTIONS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={loadRecords}>Search</Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Operator / Employee</th>
                <th className="px-4 py-3">Production Ref</th>
                <th className="px-4 py-3 text-right">Rejected Qty</th>
                <th className="px-4 py-3 text-right">Loss</th>
                <th className="px-4 py-3 text-right">Proposed Recovery</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">{loading ? 'Loading recoveries...' : 'No quality loss recoveries found.'}</td></tr>
              ) : records.map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.operator_name || row.employee_name || '-'}</div>
                    <div className="text-xs text-slate-500">{row.employee_code ? `${row.employee_code} - ${row.employee_name}` : 'Not matched to employee'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.wo_number || '-'}</div>
                    <div className="text-xs text-slate-500">#{row.sr_no || '-'} {row.item_code || ''}</div>
                  </td>
                  <td className="px-4 py-3 text-right">{formatQty(row.quantity_rejected)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(row.loss_amount)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(row.proposed_recovery_amount)}</td>
                  <td className="px-4 py-3"><Badge className={statusClass(row.recovery_status)}>{row.recovery_status}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => openRecord(row)}><Eye className="mr-2 h-4 w-4" /> Review</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Quality Loss Recovery Review</DialogTitle></DialogHeader>
          {selected ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4 text-sm">
                <div className="font-semibold text-slate-900">{selected.operator_name || selected.employee_name || '-'}</div>
                <div className="mt-1 text-slate-500">{selected.wo_number} / {selected.item_code} / Rejected {formatQty(selected.quantity_rejected)}</div>
                <div className="mt-2 text-slate-700">Recorded loss: <span className="font-semibold">{formatCurrency(selected.loss_amount)}</span></div>
                {selected.rejection_reason ? <div className="mt-2 text-slate-600">Reason: {selected.rejection_reason}</div> : null}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label>Decision Status</Label>
                  <Select value={form.recovery_status} onValueChange={(value) => { setDecisionStatusTouched(true); setForm((prev) => ({ ...prev, recovery_status: value })) }}>
                    <SelectTrigger className={`mt-1 ${pulseDecisionStatus ? 'quality-loss-decision-pulse border-amber-400 ring-2 ring-amber-200' : ''}`} onAnimationEnd={() => setPulseDecisionStatus(false)}><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUS_OPTIONS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Approved Recovery Amount</Label>
                  <Input
                    type="number"
                    min="0"
                    max={selected.loss_amount || undefined}
                    step="0.01"
                    value={form.approved_recovery_amount}
                    placeholder="0.00"
                    onChange={(event) => setForm((prev) => ({
                      ...prev,
                      approved_recovery_amount: clampMoneyInput(event.target.value, selected.loss_amount)
                    }))}
                    className="mt-1"
                  />
                </div>
              </div>
              <div><Label>Decision</Label><Input value={form.decision} onChange={(event) => setForm((prev) => ({ ...prev, decision: event.target.value }))} className="mt-1" placeholder="e.g. Partial recovery approved, exempted due to machine issue..." /></div>
              <div><Label>HR Remarks</Label><Textarea value={form.remarks} onChange={(event) => setForm((prev) => ({ ...prev, remarks: event.target.value }))} rows={3} className="mt-1" /></div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                This does not deduct salary automatically. It records the HR recovery decision for payroll handling.
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>Close</Button>
            <Button variant="outline" onClick={fetchAuditTrail} disabled={loadingAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
              <History className="mr-2 h-4 w-4" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
            </Button>
            <Button onClick={saveRecord} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{saving ? 'Saving...' : 'Save Decision'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AuditTrailDialog
        open={showAuditTrail}
        onOpenChange={setShowAuditTrail}
        title={selected?.wo_number ? `Audit Trail - ${selected.wo_number}` : 'Quality Loss Recovery Audit Trail'}
        auditTrail={auditTrail}
      />
    </div>
  )
}
