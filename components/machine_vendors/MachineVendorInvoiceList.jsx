'use client'
import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { RefreshCw, FileText, Eye, ArrowLeft, Plus, Edit, History } from 'lucide-react'
import { formatSmartCurrency } from '@/lib/format-number'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

const API = ''
const formatINR = (v) => formatSmartCurrency(v)
const formatDate = (d) => formatDateDisplay(d)
const statValue = (value) => formatINR(Number(value || 0))

const statusColor = (s) => {
  if (s === 'Posted') return 'bg-blue-100 text-blue-700'
  if (s === 'Draft') return 'bg-yellow-100 text-yellow-700'
  if (s === 'Cancelled') return 'bg-red-100 text-red-700'
  return 'bg-slate-100 text-slate-700'
}
const payStatusColor = (s) => {
  if (s === 'Fully Paid') return 'bg-green-100 text-green-700'
  if (s === 'Partially Paid') return 'bg-orange-100 text-orange-700'
  return 'bg-slate-100 text-slate-700'
}

export default function MachineVendorInvoiceList() {
  const [invoices, setInvoices] = useState([])
  const [vendors, setVendors] = useState([])
  const [loading, setLoading] = useState(false)
  const [view, setView] = useState('list') // 'list' | 'create' | 'view' | 'edit'
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [invoiceDetail, setInvoiceDetail] = useState(null)
  const [showAuditModal, setShowAuditModal] = useState(false)

  useEffect(() => { fetchInvoices(); fetchVendors() }, [])

  const fetchInvoices = async () => {
    setLoading(true)
    try {
      const r = await fetch(`${API}/api/machine-vendor-invoices`)
      const d = await r.json()
      if (d.success) setInvoices(d.data || [])
    } catch (e) { toast.error(e.message) }
    setLoading(false)
  }

  const fetchVendors = async () => {
    try {
      const r = await fetch(`${API}/api/machine-vendors`)
      const d = await r.json()
      if (d.success) setVendors(d.data || [])
    } catch (e) { console.error(e) }
  }

  const fetchInvoiceDetail = async (id) => {
    try {
      const r = await fetch(`${API}/api/machine-vendor-invoices/${id}`)
      const d = await r.json()
      if (d.success) setInvoiceDetail(d.data)
    } catch (e) { toast.error(e.message) }
  }

  const handleAction = async (inv, mode) => {
    setSelectedInvoice(inv)
    await fetchInvoiceDetail(inv.id)
    setView(mode)
  }

  const handlePost = async (id) => {
    const ok = await confirm({
      title: 'Post Invoice?',
      message: 'Post this invoice? It will no longer be editable.',
      confirmText: 'Post',
      cancelText: 'Cancel'
    })
    if (!ok) return
    try {
      const r = await fetch(`${API}/api/machine-vendor-invoices/${id}/post`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({  })
      })
      const d = await r.json()
      if (d.success) { toast.success('Invoice posted!'); fetchInvoiceDetail(id); fetchInvoices() }
      else toast.error(d.error)
    } catch (e) { toast.error(e.message) }
  }

  const handleCancel = async (id) => {
    const reason = window.prompt('Enter reason for cancellation (required):')
    if (!reason || !reason.trim()) return

    const ok = await confirm({
      title: 'Cancel Invoice?',
      message: 'Cancel this invoice? All linked records will revert to Invoice Pending.',
      danger: true,
      confirmText: 'Cancel Invoice',
      cancelText: 'Keep'
    })
    if (!ok) return
    try {
      const r = await fetch(`${API}/api/machine-vendor-invoices/${id}/cancel`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancel_reason: reason.trim() })
      })
      const d = await r.json()
      if (d.success) { toast.success('Invoice cancelled!'); setView('list'); fetchInvoices() }
      else toast.error(d.error)
    } catch (e) { toast.error(e.message) }
  }

  if (view === 'create') {
    return <MachineVendorInvoiceCreate vendors={vendors} onClose={() => { setView('list'); fetchInvoices() }} />
  }

  if (view === 'edit' && invoiceDetail) {
    return <MachineVendorInvoiceCreate vendors={vendors} initialData={invoiceDetail} onClose={() => { setView('list'); fetchInvoices() }} />
  }

  if (view === 'view' && invoiceDetail) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{invoiceDetail.invoice_number}</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            {invoiceDetail.audit_logs?.length > 0 && (
              <Button variant="outline" onClick={() => setShowAuditModal(true)} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:-translate-y-0.5 hover:bg-orange-200"><History size={16} className="mr-2" />Audit Trail</Button>
            )}
            {invoiceDetail.status === 'Draft' && (
              <>
                <Button variant="outline" onClick={() => setView('edit')} className="border-slate-900 text-slate-900 transition-all hover:-translate-y-0.5 hover:bg-slate-900 hover:text-white">Edit Invoice</Button>
                <Button onClick={() => handlePost(invoiceDetail.id)} className="bg-green-600 transition-all hover:-translate-y-0.5 hover:bg-green-700">Finalize</Button>
              </>
            )}
            {(invoiceDetail.status === 'Draft' || (invoiceDetail.status === 'Posted' && parseFloat(invoiceDetail.paid_amount) === 0)) && (
              <Button variant="destructive" onClick={() => handleCancel(invoiceDetail.id)}>Cancel Invoice</Button>
            )}
            <Button onClick={() => setView('list')} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" />Back</Button>
          </div>
        </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="rounded-xl bg-white shadow-sm">
            <CardContent className="p-6">
              <p className="text-slate-500 text-sm">Vendor</p>
              <p className="font-bold text-lg">{invoiceDetail.vendor_name}</p>
              <p className="text-slate-500 text-sm">{invoiceDetail.vendor_code}</p>
            </CardContent>
          </Card>
          <Card className="rounded-xl bg-white shadow-sm">
            <CardContent className="p-6">
              <p className="text-slate-500 text-sm">Invoice Status</p>
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold mt-1 ${statusColor(invoiceDetail.status)}`}>{invoiceDetail.status}</span>
              {invoiceDetail.status === 'Cancelled' && invoiceDetail.cancel_reason && (
                <p className="text-red-600 text-xs mt-2">Reason: {invoiceDetail.cancel_reason}</p>
              )}
              <p className="text-slate-500 text-sm mt-2">Payment: <span className={`font-semibold ${payStatusColor(invoiceDetail.payment_status)}`}>{invoiceDetail.payment_status}</span></p>
            </CardContent>
          </Card>
          <Card className="rounded-xl bg-white shadow-sm">
            <CardContent className="p-6">
              <p className="text-slate-500 text-sm">Amount</p>
              <p className="font-bold text-xl text-green-700">{formatINR(invoiceDetail.total_amount)}</p>
              <p className="text-slate-500 text-sm">Paid: {formatINR(invoiceDetail.paid_amount)} | Balance: {formatINR(invoiceDetail.total_amount - invoiceDetail.paid_amount)}</p>
            </CardContent>
          </Card>
        </div>

        {invoiceDetail.services?.length > 0 && (
          <Card className="rounded-xl bg-white shadow-sm">
            <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Linked Services</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Service No</TableHead><TableHead>Machine</TableHead><TableHead>Service Date</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {invoiceDetail.services.map(s => (
                    <React.Fragment key={s.id}>
                      <TableRow className="bg-slate-50/50">
                        <TableCell className="font-mono">{s.service_number}</TableCell>
                        <TableCell>{s.machine_name} ({s.machine_code})</TableCell>
                        <TableCell>{formatDate(s.service_date)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatINR(s.grand_total)}</TableCell>
                      </TableRow>
                      {s.service_items?.length > 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="p-0 border-b">
                            <div className="bg-white px-8 py-3">
                              <Table className="bg-white border rounded">
                                <TableHeader><TableRow className="bg-slate-50">
                                  <TableHead className="py-2 text-xs">Part / Operation</TableHead>
                                  <TableHead className="py-2 text-xs text-right">Cost</TableHead>
                                  <TableHead className="py-2 text-xs text-right">GST %</TableHead>
                                  <TableHead className="py-2 text-xs text-right">Total</TableHead>
                                </TableRow></TableHeader>
                                <TableBody>
                                  {s.service_items.map(i => (
                                    <TableRow key={i.id}>
                                      <TableCell className="py-2 text-xs text-slate-600">{i.part_name} - {i.operation_performed}</TableCell>
                                      <TableCell className="py-2 text-xs text-right text-slate-600">{formatINR(i.cost)}</TableCell>
                                      <TableCell className="py-2 text-xs text-right text-slate-600">{i.gst_amount}%</TableCell>
                                      <TableCell className="py-2 text-xs text-right font-medium text-slate-700">{formatINR(i.total_amount)}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {invoiceDetail.calibrations?.length > 0 && (
          <Card className="rounded-xl bg-white shadow-sm">
            <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Linked Calibrations</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Cal. No</TableHead><TableHead>Equipment</TableHead><TableHead>Cal. Date</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {invoiceDetail.calibrations.map(c => (
                    <React.Fragment key={c.id}>
                      <TableRow className="bg-slate-50/50">
                        <TableCell className="font-mono">{c.calibration_number}</TableCell>
                        <TableCell>{c.equipment_name} ({c.equipment_type})</TableCell>
                        <TableCell>{formatDate(c.calibration_date)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatINR(c.grand_total)}</TableCell>
                      </TableRow>
                      {c.calibration_items?.length > 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="p-0 border-b">
                            <div className="bg-white px-8 py-3">
                              <Table className="bg-white border rounded">
                                <TableHeader><TableRow className="bg-slate-50">
                                  <TableHead className="py-2 text-xs">Description / Parameter</TableHead>
                                  <TableHead className="py-2 text-xs text-right">Cost</TableHead>
                                  <TableHead className="py-2 text-xs text-right">GST %</TableHead>
                                  <TableHead className="py-2 text-xs text-right">Total</TableHead>
                                </TableRow></TableHeader>
                                <TableBody>
                                  {c.calibration_items.map(i => (
                                    <TableRow key={i.id}>
                                      <TableCell className="py-2 text-xs text-slate-600">{i.description} {i.parameter ? `(${i.parameter})` : ''}</TableCell>
                                      <TableCell className="py-2 text-xs text-right text-slate-600">{formatINR(i.cost)}</TableCell>
                                      <TableCell className="py-2 text-xs text-right text-slate-600">{i.gst_percent}%</TableCell>
                                      <TableCell className="py-2 text-xs text-right font-medium text-slate-700">{formatINR(i.total_amount)}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {invoiceDetail.cancel_reason && (
          <div className="rounded-xl bg-red-50 p-6 text-sm text-red-600">
            <strong>Cancellation Reason:</strong> {invoiceDetail.cancel_reason}
          </div>
        )}

        <Card className="rounded-xl bg-white shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle className="text-lg font-medium">Payment Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-8 pt-2">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                { label: 'Invoice Amount', value: invoiceDetail.payment_info?.invoice_amount, valueClassName: 'text-slate-900' },
                { label: 'Amount Paid', value: invoiceDetail.payment_info?.amount_paid, valueClassName: 'text-emerald-700' },
                { label: 'TDS', value: invoiceDetail.payment_info?.tds_amount, valueClassName: 'text-blue-600' },
                { label: 'Discount', value: invoiceDetail.payment_info?.discount_amount, valueClassName: 'text-orange-600' },
                { label: 'Others', value: invoiceDetail.payment_info?.other_adjustment_amount, valueClassName: 'text-orange-600' },
                { label: 'Balance', value: invoiceDetail.payment_info?.balance_due, valueClassName: 'text-red-600' }
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-5">
                  <p className="text-sm uppercase tracking-[0.16em] text-slate-500">{item.label}</p>
                  <p className={`mt-2 text-2xl font-semibold ${item.valueClassName}`}>{statValue(item.value)}</p>
                </div>
              ))}
            </div>

            <div>
              <h3 className="text-base font-medium text-slate-900">Linked Outward Payments</h3>
              {invoiceDetail.payments?.length > 0 ? (
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        <TableHead>Payment No</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Amount Paid</TableHead>
                        <TableHead>TDS</TableHead>
                        <TableHead>Discount</TableHead>
                        <TableHead>Others</TableHead>
                        <TableHead className="text-right">Settled</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invoiceDetail.payments.map((payment) => {
                        const settled =
                          Number(payment.amount_allocated || 0) +
                          Number(payment.tds_amount || 0) +
                          Number(payment.discount_amount || 0) +
                          Number(payment.other_adjustment_amount || 0)
                        return (
                          <TableRow key={`payment-info-${payment.id}`}>
                            <TableCell className="font-mono text-blue-600">{payment.payment_number}</TableCell>
                            <TableCell>{formatDate(payment.payment_date)}</TableCell>
                            <TableCell>{payment.payment_method || '-'}</TableCell>
                            <TableCell>{statValue(payment.amount_allocated)}</TableCell>
                            <TableCell>{statValue(payment.tds_amount)}</TableCell>
                            <TableCell>{statValue(payment.discount_amount)}</TableCell>
                            <TableCell>{statValue(payment.other_adjustment_amount)}</TableCell>
                            <TableCell className="text-right font-semibold text-emerald-700">{statValue(settled)}</TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                  No outward payments linked to this invoice yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap justify-start gap-3">
          <Button onClick={() => setView('list')} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" />Back</Button>
          {invoiceDetail.status === 'Draft' && (
            <>
              <Button variant="outline" onClick={() => setView('edit')} className="border-slate-900 text-slate-900 transition-all hover:-translate-y-0.5 hover:bg-slate-900 hover:text-white">Edit Invoice</Button>
              <Button onClick={() => handlePost(invoiceDetail.id)} className="bg-green-600 transition-all hover:-translate-y-0.5 hover:bg-green-700">Finalize</Button>
            </>
          )}
        </div>

        <AuditTrailDialog
          open={showAuditModal}
          onOpenChange={setShowAuditModal}
          title={invoiceDetail?.invoice_number ? `Audit Trail - ${invoiceDetail.invoice_number}` : 'Audit Trail'}
          auditTrail={invoiceDetail?.audit_logs || []}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Machine Management</p>
          <h1 className="text-2xl font-semibold text-slate-900">Machine Vendor Invoices</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage invoices for machine servicing and calibration work.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={fetchInvoices} variant="outline" disabled={loading} className="transition-all hover:-translate-y-0.5"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /><span className="ml-2">Refresh</span></Button>
          <Button onClick={() => setView('create')} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700"><Plus size={16} className="mr-2" />New Invoice</Button>
        </div>
      </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div></div>
      ) : invoices.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                <TableHead>Invoice No</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100">
              {invoices.map(inv => (
                <TableRow key={inv.id} className="border-0 hover:bg-gray-50">
                  <TableCell className="font-mono font-medium text-blue-600">{inv.invoice_number}</TableCell>
                  <TableCell className="font-semibold">{inv.vendor_name}</TableCell>
                  <TableCell>{formatDate(inv.invoice_date)}</TableCell>
                  <TableCell className="font-semibold">{formatINR(inv.total_amount)}</TableCell>
                  <TableCell>{formatINR(inv.paid_amount)}</TableCell>
                  <TableCell><span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusColor(inv.status)}`}>{inv.status}</span></TableCell>
                  <TableCell><span className={`px-2 py-1 rounded-full text-xs font-semibold ${payStatusColor(inv.payment_status)}`}>{inv.payment_status}</span></TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleAction(inv, 'view')}><Eye size={16} /></Button>
                    {inv.status === 'Draft' && (
                      <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); handleAction(inv, 'edit'); }}><Edit size={16} /></Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <FileText className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-4 text-sm text-muted-foreground">No invoices yet.</p>
          <Button onClick={() => setView('create')} className="mt-4 bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700"><Plus size={16} className="mr-2" />New Invoice</Button>
        </div>
      )}
    </div>
  )
}

function MachineVendorInvoiceCreate({ vendors, onClose, initialData }) {
  const isEdit = Boolean(initialData)
  const formatDate = (d) => formatDateDisplay(d)
  const isInitialOtherVendor = !initialData?.machine_vendor_id
    && (
      Boolean(initialData?.other_vendor_name) ||
      String(initialData?.vendor_name || '').trim().toLowerCase() === 'other'
    )
  const initialVendorLookupId = initialData?.machine_vendor_id
    ? String(initialData.machine_vendor_id)
    : (isInitialOtherVendor ? 'other' : '')

  const [vendorId, setVendorId] = useState(
    initialData?.machine_vendor_id
      ? String(initialData.machine_vendor_id)
      : (isInitialOtherVendor ? 'OTHER' : '')
  )
  const [otherVendorName, setOtherVendorName] = useState(initialData?.other_vendor_name || '')
  const [invoiceDate, setInvoiceDate] = useState(initialData?.invoice_date ? toDateInputValue(initialData.invoice_date) : todayDateInput())
  const [notes, setNotes] = useState(initialData?.notes || '')
  const [uninvoiced, setUninvoiced] = useState({ services: [], calibrations: [] })
  const [selectedServiceIds, setSelectedServiceIds] = useState(initialData?.services?.map(s => s.id) || [])
  const [selectedCalibrationIds, setSelectedCalibrationIds] = useState(initialData?.calibrations?.map(c => c.id) || [])
  const [loading, setLoading] = useState(false)

  const isOtherVendor = vendorId === 'OTHER'

  useEffect(() => {
    if (vendorId === 'OTHER') fetchUninvoiced('other')
    else if (vendorId) fetchUninvoiced(vendorId)
    else setUninvoiced({ services: [], calibrations: [] })
  }, [vendorId])

  const fetchUninvoiced = async (vid) => {
    try {
      const r = await fetch(`/api/machine-vendor-invoices/uninvoiced/${vid}`)
      const d = await r.json()
      if (d.success) {
        if (isEdit && initialVendorLookupId === String(vid).toLowerCase()) {
           setUninvoiced({
             services: [...(initialData.services || []), ...(d.data.services || [])],
             calibrations: [...(initialData.calibrations || []), ...(d.data.calibrations || [])]
           })
        } else {
           setUninvoiced(d.data); 
           setSelectedServiceIds([]); 
           setSelectedCalibrationIds([]);
        }
      }
    } catch (e) { console.error(e) }
  }

  const toggleService = (id) => setSelectedServiceIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  const toggleCalibration = (id) => setSelectedCalibrationIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const totalAmount = [
    ...uninvoiced.services.filter(s => selectedServiceIds.includes(s.id)).map(s => parseFloat(s.grand_total) || 0),
    ...uninvoiced.calibrations.filter(c => selectedCalibrationIds.includes(c.id)).map(c => parseFloat(c.grand_total) || 0)
  ].reduce((a, b) => a + b, 0)

  const formatINR = (v) => formatSmartCurrency(v)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!vendorId) { toast.warning('Select a vendor'); return }
    if (!selectedServiceIds.length && !selectedCalibrationIds.length) { toast.warning('Select at least one record'); return }
    setLoading(true)
    try {
      const url = isEdit ? `/api/machine-vendor-invoices/${initialData.id}` : '/api/machine-vendor-invoices'
      const method = isEdit ? 'PUT' : 'POST'
      
      const r = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machine_vendor_id: isOtherVendor ? null : parseInt(vendorId),
          other_vendor_name: isOtherVendor ? otherVendorName.trim() : null,
          invoice_date: invoiceDate, notes,
          service_ids: selectedServiceIds,
          calibration_ids: selectedCalibrationIds,
          
        })
      })
      const d = await r.json()
      if (d.success) { toast.success(d.message); onClose() }
      else toast.error(d.error)
    } catch (err) { toast.error(err.message) }
    setLoading(false)
  }

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <CardTitle className="flex items-center gap-2 text-2xl font-semibold"><FileText size={20} />{isEdit ? `Edit Invoice - ${initialData.invoice_number}` : 'New Machine Vendor Invoice'}</CardTitle>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
          <Button type="submit" form="machine-vendor-invoice-form" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">{loading ? 'Saving...' : (isEdit ? 'Update Invoice' : 'Create Invoice')}</Button>
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-2">
        <form id="machine-vendor-invoice-form" onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <Label className="mb-2 block">Machine Vendor *</Label>
              <Select value={vendorId} onValueChange={(v) => { setVendorId(v); setOtherVendorName('') }}>
                <SelectTrigger><SelectValue placeholder="Select vendor..." /></SelectTrigger>
                <SelectContent>
                  {vendors.filter(v => v.is_active).map(v => (
                    <SelectItem key={v.id} value={String(v.id)}>{v.vendor_name}</SelectItem>
                  ))}
                  <SelectItem value="OTHER">Other Vendors</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-2 block">Invoice Date</Label>
              <Input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
            </div>
            <div>
              <Label className="mb-2 block">Notes</Label>
              <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes" />
            </div>
          </div>
          </div>

          {vendorId && (
            <>
              {uninvoiced.services.length === 0 && uninvoiced.calibrations.length === 0 && (
                <div className="rounded-xl bg-gray-50 p-6 text-center text-sm text-muted-foreground">
                  No pending Invoice records for this vendor. Create services or calibrations first.
                </div>
              )}

              {uninvoiced.services.length > 0 && (
                <div className="rounded-xl bg-gray-50 p-6">
                  <h3 className="text-lg font-medium text-slate-900">Pending Service Records</h3>
                  <div className="mt-6 overflow-hidden rounded-xl bg-white">
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead className="w-10"></TableHead>
                        <TableHead>Service No</TableHead>
                        <TableHead>Machine</TableHead>
                        {isOtherVendor && <TableHead>Vendor Name</TableHead>}
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {uninvoiced.services.map(s => (
                          <TableRow key={s.id} onClick={() => toggleService(s.id)} className="cursor-pointer hover:bg-gray-50">
                            <TableCell><input type="checkbox" checked={selectedServiceIds.includes(s.id)} onChange={() => toggleService(s.id)} /></TableCell>
                            <TableCell className="font-mono">{s.service_number}</TableCell>
                            <TableCell>{s.machine_name} ({s.machine_code})</TableCell>
                            {isOtherVendor && <TableCell className="font-medium text-blue-700">{s.other_vendor_name || '-'}</TableCell>}
                            <TableCell>{formatDate(s.service_date)}</TableCell>
                            <TableCell className="text-right font-semibold">{formatINR(s.grand_total)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {uninvoiced.calibrations.length > 0 && (
                <div className="rounded-xl bg-gray-50 p-6">
                  <h3 className="text-lg font-medium text-slate-900">Pending Calibration Records</h3>
                  <div className="mt-6 overflow-hidden rounded-xl bg-white">
                    <Table>
                      <TableHeader><TableRow><TableHead className="w-10"></TableHead><TableHead>Cal. No</TableHead><TableHead>Equipment</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {uninvoiced.calibrations.map(c => (
                          <TableRow key={c.id} onClick={() => toggleCalibration(c.id)} className="cursor-pointer hover:bg-gray-50">
                            <TableCell><input type="checkbox" checked={selectedCalibrationIds.includes(c.id)} onChange={() => toggleCalibration(c.id)} /></TableCell>
                            <TableCell className="font-mono">{c.calibration_number}</TableCell>
                            <TableCell>{c.equipment_name} ({c.equipment_type})</TableCell>
                            <TableCell>{formatDate(c.calibration_date)}</TableCell>
                            <TableCell className="text-right font-semibold">{formatINR(c.grand_total)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {(selectedServiceIds.length > 0 || selectedCalibrationIds.length > 0) && (
                <div className="flex items-center justify-end gap-4 rounded-xl bg-gray-50 p-6">
                  <span className="text-slate-600 font-semibold">Invoice Total (Locked):</span>
                  <span className="text-2xl font-bold text-green-700">{formatINR(totalAmount)}</span>
                </div>
              )}
            </>
          )}

          <div className="flex flex-wrap justify-start gap-3 pt-6">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
            <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">{loading ? 'Saving...' : (isEdit ? 'Update Invoice' : 'Create Invoice')}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

