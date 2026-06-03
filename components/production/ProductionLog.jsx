'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, History, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

const API = '/api'

function fmtQty(value) {
  const num = Number(value || 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, '')
}

function fmtMoney(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0))
}

function normalizeDateTimeLabel(value) {
  if (!value) return '-'
  const raw = String(value).replace('T', ' ')
  const [datePart, timePart = ''] = raw.split(' ')
  const [yyyy, mm, dd] = datePart.split('-')
  return yyyy && mm && dd ? `${dd}-${mm}-${yyyy} ${timePart.slice(0, 5)}`.trim() : raw
}

function statusClass(status) {
  if (status === 'Accepted') return 'bg-emerald-100 text-emerald-700'
  if (status === 'Rejected') return 'bg-rose-100 text-rose-700'
  if (status === 'Partially Accepted') return 'bg-amber-100 text-amber-700'
  if (status === 'Partially Inspected') return 'bg-blue-100 text-blue-700'
  return 'bg-slate-100 text-slate-700'
}

function buildForm(row) {
  const produced = Number(row?.qty_produced || 0)
  const passed = Number(row?.quantity_passed ?? row?.qty_accepted ?? 0)
  const rejected = Number(row?.quantity_rejected ?? row?.qty_rejected ?? 0)
  const checked = Number(row?.quantity_checked || passed + rejected || produced)
  const hasExistingQcLog = Boolean(row?.qc_log_id)
  return {
    inspection_date: hasExistingQcLog && row?.inspection_date ? toDateInputValue(row.inspection_date) : todayDateInput(),
    quantity_checked: String(checked || produced || ''),
    quantity_passed: String(passed || ''),
    quantity_rejected: String(rejected || ''),
    rejection_reason: row?.rejection_reason || '',
    notes: row?.notes || '',
    recovery_required: Boolean(row?.recovery_required),
    loss_amount: row?.loss_amount ? String(row.loss_amount) : '',
    loss_notes: row?.loss_notes || ''
  }
}

export default function ProductionLog() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('pending')
  const [notice, setNotice] = useState(null)
  const [selectedRow, setSelectedRow] = useState(null)
  const [form, setForm] = useState(buildForm())
  const [auditTrail, setAuditTrail] = useState([])
  const [showAuditTrail, setShowAuditTrail] = useState(false)
  const [loadingAuditTrail, setLoadingAuditTrail] = useState(false)

  const summary = useMemo(() => ({
    pending: rows.filter((row) => ['Pending QC', 'Partially Inspected'].includes(row.qc_status)).length,
    accepted: rows.filter((row) => row.qc_status === 'Accepted').length,
    rejectedQty: rows.reduce((sum, row) => sum + Number(row.qty_rejected || row.quantity_rejected || 0), 0)
  }), [rows])

  const loadRows = useCallback(async () => {
    try {
      setLoading(true)
      setNotice(null)
      const params = new URLSearchParams()
      params.set('status', status)
      if (search.trim()) params.set('search', search.trim())
      const response = await fetch(`${API}/production/qc/queue?${params.toString()}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load QC queue.')
      setRows(data.data || [])
    } catch (error) {
      console.error(error)
      setNotice({ type: 'error', message: error.message || 'Failed to load QC queue.' })
    } finally {
      setLoading(false)
    }
  }, [search, status])

  useEffect(() => { loadRows() }, [loadRows])

  function openRow(row) {
    setSelectedRow(row)
    setForm(buildForm(row))
    setNotice(null)
  }

  function clampQuantities(nextPatch) {
    setForm((prev) => {
      const next = { ...prev, ...nextPatch }
      const produced = Number(selectedRow?.qty_produced || 0)
      const checked = Math.min(Math.max(Number(next.quantity_checked || 0), 0), produced)
      const passed = Math.min(Math.max(Number(next.quantity_passed || 0), 0), checked)
      const rejected = Math.min(Math.max(Number(next.quantity_rejected || 0), 0), Math.max(0, checked - passed))
      return {
        ...next,
        quantity_checked: next.quantity_checked === '' ? '' : String(checked),
        quantity_passed: next.quantity_passed === '' ? '' : String(passed),
        quantity_rejected: next.quantity_rejected === '' ? '' : String(rejected)
      }
    })
  }

  async function fetchAuditTrail() {
    if (!selectedRow?.qc_log_id) return
    try {
      setLoadingAuditTrail(true)
      const response = await fetch(`${API}/audit-log?table_name=quality_control_logs&record_id=${selectedRow.qc_log_id}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load QC audit trail.')
      setAuditTrail(data.data || [])
      setShowAuditTrail(true)
    } catch (error) {
      console.error(error)
      setNotice({ type: 'error', message: error.message || 'Failed to load QC audit trail.' })
    } finally {
      setLoadingAuditTrail(false)
    }
  }

  async function saveInspection(post = false) {
    if (!selectedRow) return
    const checked = Number(form.quantity_checked || 0)
    const passed = Number(form.quantity_passed || 0)
    const rejected = Number(form.quantity_rejected || 0)
    const produced = Number(selectedRow.qty_produced || 0)

    if (checked <= 0 || checked > produced) {
      setNotice({ type: 'error', message: `Checked quantity must be between 1 and ${fmtQty(produced)}.` })
      return
    }
    if (passed + rejected > checked) {
      setNotice({ type: 'error', message: 'Accepted plus rejected quantity cannot exceed checked quantity.' })
      return
    }
    if (rejected > 0 && !form.rejection_reason.trim()) {
      setNotice({ type: 'error', message: 'Enter a rejection reason for rejected quantity.' })
      return
    }

    try {
      setSaving(true)
      setNotice(null)
      const response = await fetch(`${API}/production/qc/logs/${selectedRow.production_log_entry_id}${post ? '/post' : ''}`, {
        method: post ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          quantity_checked: checked,
          quantity_passed: passed,
          quantity_rejected: rejected,
          recovery_required: Boolean(form.recovery_required),
          loss_amount: Number(form.loss_amount || 0),
          operator_names: selectedRow.operator_names || []
        })
      })
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Unable to save QC inspection.')
      setNotice({ type: 'success', message: post ? 'QC posted. Accepted and rejected quantities are updated.' : 'QC draft saved.' })
      setSelectedRow(null)
      await loadRows()
    } catch (error) {
      console.error(error)
      setNotice({ type: 'error', message: error.message || 'Unable to save QC inspection.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
            <h1 className="text-2xl font-semibold text-slate-950">Quality Control Queue</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Accept production, reject failures, and send quality losses to HR review.</p>
        </div>
        <Button variant="outline" onClick={loadRows} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>
      </div>

      {notice ? (
        <div className={`rounded-2xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {notice.message}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-xl border-0 bg-white p-6 shadow-sm"><CardContent className="p-0"><div className="text-sm text-muted-foreground">Pending QC</div><div className="mt-2 text-xl font-bold text-slate-950">{summary.pending}</div></CardContent></Card>
        <Card className="rounded-xl border-0 bg-white p-6 shadow-sm"><CardContent className="p-0"><div className="text-sm text-muted-foreground">Accepted Rows</div><div className="mt-2 text-xl font-bold text-emerald-700">{summary.accepted}</div></CardContent></Card>
        <Card className="rounded-xl border-0 bg-white p-6 shadow-sm"><CardContent className="p-0"><div className="text-sm text-muted-foreground">Rejected Qty</div><div className="mt-2 text-xl font-bold text-rose-700">{fmtQty(summary.rejectedQty)}</div></CardContent></Card>
      </div>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-6">
          <div className="relative min-w-[280px] flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && loadRows()} placeholder="Search WO, customer, item, process, machine..." className="pl-10" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending QC</SelectItem>
              <SelectItem value="posted">Posted QC</SelectItem>
              <SelectItem value="all">All QC Logs</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={loadRows} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Search</Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Production</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Process</th>
                <th className="px-4 py-3">Operators</th>
                <th className="px-4 py-3 text-right">Produced</th>
                <th className="px-4 py-3 text-right">Accepted</th>
                <th className="px-4 py-3 text-right">Rejected</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-500">{loading ? 'Loading QC queue...' : 'No QC rows found.'}</td></tr>
              ) : rows.map((row) => (
                <tr key={row.production_log_entry_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.wo_number}</div>
                    <div className="text-xs text-slate-500">{row.customer_name}</div>
                    <div className="text-xs text-slate-400">{normalizeDateTimeLabel(row.actual_start_local)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">#{row.sr_no} {row.item_code}</div>
                    <div className="max-w-[220px] truncate text-xs text-slate-500">{row.item_description || '-'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{row.process_name}</div>
                    <div className="text-xs text-slate-500">{row.machine_code ? `${row.machine_code} - ${row.machine_name}` : row.machine_name || '-'}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{row.operator_name || '-'}</td>
                  <td className="px-4 py-3 text-right font-semibold">{fmtQty(row.qty_produced)}</td>
                  <td className="px-4 py-3 text-right text-emerald-700">{fmtQty(row.qty_accepted)}</td>
                  <td className="px-4 py-3 text-right text-rose-700">{fmtQty(row.qty_rejected)}</td>
                  <td className="px-4 py-3"><Badge className={statusClass(row.qc_status)}>{row.qc_status}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant={['Pending QC', 'Partially Inspected'].includes(row.qc_status) ? 'default' : 'outline'} onClick={() => openRow(row)}>
                      {['Pending QC', 'Partially Inspected'].includes(row.qc_status) ? 'Inspect' : 'View / Edit'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!selectedRow} onOpenChange={(open) => !open && setSelectedRow(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Production QC Inspection</DialogTitle>
          </DialogHeader>
          {selectedRow ? (
            <div className="space-y-5">
              {notice ? (
                <div className={`rounded-xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                  {notice.message}
                </div>
              ) : null}
              <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm md:grid-cols-4">
                <div><div className="text-xs uppercase tracking-wide text-slate-500">Work Order</div><div className="font-semibold">{selectedRow.wo_number}</div></div>
                <div><div className="text-xs uppercase tracking-wide text-slate-500">Item</div><div className="font-semibold">{selectedRow.item_code}</div></div>
                <div><div className="text-xs uppercase tracking-wide text-slate-500">Produced</div><div className="font-semibold">{fmtQty(selectedRow.qty_produced)}</div></div>
                <div><div className="text-xs uppercase tracking-wide text-slate-500">Operators</div><div className="font-semibold">{selectedRow.operator_name || '-'}</div></div>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <div><Label>Inspection Date</Label><Input type="date" value={form.inspection_date} onChange={(event) => setForm((prev) => ({ ...prev, inspection_date: event.target.value }))} className="mt-1" /></div>
                <div><Label>Checked Qty</Label><Input type="number" min="0" max={selectedRow.qty_produced} step="0.001" value={form.quantity_checked} onChange={(event) => clampQuantities({ quantity_checked: event.target.value })} className="mt-1" /></div>
                <div><Label>Accepted Qty</Label><Input type="number" min="0" step="0.001" value={form.quantity_passed} onChange={(event) => clampQuantities({ quantity_passed: event.target.value })} className="mt-1" /></div>
                <div><Label>Rejected Qty</Label><Input type="number" min="0" step="0.001" value={form.quantity_rejected} onChange={(event) => clampQuantities({ quantity_rejected: event.target.value })} className="mt-1" /></div>
              </div>

              {Number(form.quantity_rejected || 0) > 0 ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-800"><AlertTriangle className="h-4 w-4" /> Rejection and loss review</div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div><Label>Rejection Reason</Label><Input value={form.rejection_reason} onChange={(event) => setForm((prev) => ({ ...prev, rejection_reason: event.target.value }))} className="mt-1 bg-white" /></div>
                    <div><Label>Loss Amount</Label><Input type="number" min="0" step="0.01" value={form.loss_amount} onChange={(event) => setForm((prev) => ({ ...prev, loss_amount: event.target.value }))} className="mt-1 bg-white" placeholder="Optional" /></div>
                  </div>
                  <label className="mt-4 flex items-center gap-2 text-sm text-rose-800">
                    <input type="checkbox" checked={form.recovery_required} onChange={(event) => setForm((prev) => ({ ...prev, recovery_required: event.target.checked }))} />
                    Send this as Quality Loss Recovery to HR review
                  </label>
                  <Textarea value={form.loss_notes} onChange={(event) => setForm((prev) => ({ ...prev, loss_notes: event.target.value }))} className="mt-3 bg-white" rows={3} placeholder="Loss notes, root cause, recovery suggestion..." />
                  {Number(form.loss_amount || 0) > 0 ? <div className="mt-2 text-xs text-rose-700">Loss captured: {fmtMoney(form.loss_amount)}</div> : null}
                </div>
              ) : null}

              <div><Label>QC Notes</Label><Textarea value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} rows={3} className="mt-1" /></div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedRow(null)}>Close</Button>
            <Button variant="outline" onClick={fetchAuditTrail} disabled={saving || loadingAuditTrail || !selectedRow?.qc_log_id} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
              <History className="mr-2 h-4 w-4" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
            </Button>
            <Button variant="outline" onClick={() => saveInspection(false)} disabled={saving}>Save Draft</Button>
            <Button onClick={() => saveInspection(true)} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              <CheckCircle2 className="mr-2 h-4 w-4" /> Post QC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AuditTrailDialog
        open={showAuditTrail}
        onOpenChange={setShowAuditTrail}
        title={selectedRow?.wo_number ? `QC Audit Trail - ${selectedRow.wo_number}` : 'QC Audit Trail'}
        auditTrail={auditTrail}
      />
    </div>
  )
}
