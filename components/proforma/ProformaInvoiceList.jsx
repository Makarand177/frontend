'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2, Edit, Eye, FileText, History, Plus, RefreshCw, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { toast, confirm } from '@/lib/feedback'

const API = ''

const formatCurrency = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2
}).format(value || 0)

const formatDate = (value) => formatDateDisplay(value)

const EXCLUDED_PAYMENT_STATUSES = ['Fully Invoiced', 'Fully Paid']
const EXCLUDED_VENDOR_PO_PAYMENT_STATUSES = ['Fully Paid']

function getDisplayStatus(record) {
  if (record.effective_status) return record.effective_status
  if (record.doc_status === 0) return 'Draft'
  if (record.doc_status === 2 || record.status === 'Cancelled') return 'Cancelled'
  if (record.status === 'Partially Adjusted') return 'Partially Adjusted'
  if (record.status === 'Adjusted') return 'Adjusted'
  return 'Posted'
}

function getStatusClasses(record) {
  const displayStatus = getDisplayStatus(record)
  const map = {
    Draft: 'bg-white text-slate-700 border-slate-300',
    Posted: 'bg-blue-100 text-blue-800 border-blue-300',
    'Partially Adjusted': 'bg-amber-100 text-amber-800 border-amber-300',
    Adjusted: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    Cancelled: 'bg-red-100 text-red-700 border-red-300'
  }
  return map[displayStatus] || 'bg-slate-100 text-slate-700 border-slate-200'
}

function ProformaForm({ piType, mode, record, customers, vendors, workOrders, onBack, onSaved }) {
  const [form, setForm] = useState({
    entity_id: '',
    linked_id: '',
    pi_date: todayDateInput(),
    amount: '',
    gst_rate: '18',
    notes: ''
  })
  const [loading, setLoading] = useState(false)
  const [woSearch, setWoSearch] = useState('')
  const [showWoDropdown, setShowWoDropdown] = useState(false)
  const [vendorPoSearch, setVendorPoSearch] = useState('')
  const [vendorPoResults, setVendorPoResults] = useState([])
  const [selectedVendorPO, setSelectedVendorPO] = useState(null)
  const [showVendorPoDropdown, setShowVendorPoDropdown] = useState(false)
  const woRef = useRef(null)
  const vendorPoRef = useRef(null)

  const isEdit = mode === 'edit'
  const entities = piType === 'customer' ? customers : vendors

  useEffect(() => {
    if (!record) return
    setForm({
      entity_id: record.entity_id ? String(record.entity_id) : '',
      linked_id: record.linked_id ? String(record.linked_id) : '',
      pi_date: toDateInputValue(record.pi_date) || todayDateInput(),
      amount: record.amount ? String(record.amount) : '',
      gst_rate: record.gst_rate ? String(record.gst_rate) : '18',
      notes: record.notes || ''
    })
    if (record.pi_type === 'vendor' && record.linked_id) {
      setSelectedVendorPO({
        id: record.linked_id,
        po_number: record.linked_ref,
        vendor_name: record.entity_name
      })
    }
  }, [record])

  useEffect(() => {
    const handler = (event) => {
      if (woRef.current && !woRef.current.contains(event.target)) {
        setShowWoDropdown(false)
      }
      if (vendorPoRef.current && !vendorPoRef.current.contains(event.target)) {
        setShowVendorPoDropdown(false)
      }
    }

    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const filteredWorkOrders = useMemo(() => {
    if (piType !== 'customer') return []

    return workOrders.filter((wo) => {
      if (form.entity_id && String(wo.customer_id) !== String(form.entity_id)) return false
      if (wo.wo_status === 'Cancelled') return false
      if (EXCLUDED_PAYMENT_STATUSES.includes(wo.payment_status)) return false
      if (woSearch && !wo.wo_number.toLowerCase().includes(woSearch.toLowerCase())) return false
      return true
    })
  }, [form.entity_id, piType, woSearch, workOrders])

  const selectedWorkOrder = workOrders.find((wo) => String(wo.id) === String(form.linked_id))
  const selectedVendorPoDisplay = selectedVendorPO || (piType === 'vendor' && form.linked_id ? {
    id: form.linked_id,
    po_number: record?.linked_ref,
    vendor_name: record?.entity_name
  } : null)
  const gstRate = parseFloat(form.gst_rate) || 0
  const baseAmount = parseFloat(form.amount) || 0
  const gstAmount = (baseAmount * gstRate) / 100
  const totalAmount = baseAmount + gstAmount

  const searchVendorPOs = async (query) => {
    setVendorPoSearch(query)
    if (query.length < 2) {
      setVendorPoResults([])
      return
    }

    try {
      let url = `${API}/api/vendor-pos-for-invoice?q=${encodeURIComponent(query)}`
      if (form.entity_id) url += `&vendor_id=${form.entity_id}`
      const response = await fetch(url)
      const data = await response.json()
      if (data.success) {
        setVendorPoResults((data.data || []).filter((po) => !EXCLUDED_VENDOR_PO_PAYMENT_STATUSES.includes(po.payment_status)))
      } else {
        setVendorPoResults([])
      }
    } catch (error) {
      console.error('Error searching vendor POs:', error)
      setVendorPoResults([])
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.entity_id || !form.amount) {
      toast.info('Entity and amount are required')
      return
    }
    if (piType === 'customer' && !form.linked_id) {
      toast.info('Work Order is required for customer proforma invoice')
      return
    }
    if (piType === 'vendor' && !form.linked_id) {
      toast.info('Vendor PO is required for vendor proforma invoice')
      return
    }

    setLoading(true)
    try {
      const url = isEdit
        ? `${API}/api/proforma-invoices/${record.id}`
        : `${API}/api/proforma-invoices`

      const response = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pi_type: piType,
          entity_id: parseInt(form.entity_id, 10),
          linked_id: form.linked_id ? parseInt(form.linked_id, 10) : null,
          linked_type: form.linked_id ? (piType === 'customer' ? 'work_order' : 'vendor_purchase_order') : null,
          pi_date: form.pi_date,
          amount: parseFloat(form.amount || 0),
          gst_rate: gstRate,
          notes: form.notes
        })
      })

      const data = await response.json()
      if (!data.success) {
        throw new Error(data.error || 'Unable to save proforma invoice')
      }

      toast.success(data.message || (isEdit ? 'Proforma Invoice updated' : 'Proforma Invoice created'))
      onSaved(data.data)
    } catch (error) {
      console.error('Error saving proforma invoice:', error)
      toast.error(error.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b pb-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" onClick={onBack}>
              <ArrowLeft size={16} className="mr-2" />
              Back
            </Button>
            <div>
              <CardTitle>{isEdit ? `Edit ${record?.pi_number}` : `Create ${piType === 'customer' ? 'Customer' : 'Vendor'} Proforma Invoice`}</CardTitle>
              <p className="mt-1 text-sm text-slate-500">
                {isEdit ? 'Draft proforma invoice can still be edited before posting.' : 'New proforma invoice will start in Draft state.'}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label>{piType === 'customer' ? 'Customer' : 'Vendor'} *</Label>
              {piType === 'customer' ? (
                <div className="mt-2">
                  <SearchablePicker
                    items={customers}
                    value={form.entity_id}
                    placeholder="Search customer"
                    searchPlaceholder="Search customers"
                    onSelect={(value) => {
                      setForm((prev) => ({ ...prev, entity_id: value || '', linked_id: '' }))
                      setWoSearch('')
                    }}
                    getLabel={(item) => item.customer_name}
                    getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''} ${item.contact_person || ''} ${item.phone || ''}`}
                    getSubtext={(item) => [item.customer_code, item.contact_person, item.phone].filter(Boolean).join(' | ')}
                    requireSelection
                    allowClear
                    clearLabel="Clear customer"
                  />
                </div>
              ) : (
                <div className="mt-2">
                  <SearchablePicker
                    items={entities}
                    value={form.entity_id}
                    placeholder="Search vendor"
                    searchPlaceholder="Search vendors"
                    onSelect={(value) => {
                      setForm((prev) => ({ ...prev, entity_id: value || '', linked_id: '' }))
                      setSelectedVendorPO(null)
                      setVendorPoSearch('')
                      setVendorPoResults([])
                    }}
                    getLabel={(item) => item.vendor_name}
                    getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''} ${item.contact_person || ''} ${item.phone || ''}`}
                    getSubtext={(item) => [item.vendor_code, item.contact_person, item.phone].filter(Boolean).join(' | ')}
                    requireSelection
                    allowClear
                    clearLabel="Clear vendor"
                  />
                </div>
              )}
            </div>

            {piType === 'customer' && (
              <div ref={woRef} className="relative">
                <Label>Work Order *</Label>
                {selectedWorkOrder ? (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 px-3 py-2">
                    <div>
                      <div className="font-mono text-sm font-semibold text-blue-900">{selectedWorkOrder.wo_number}</div>
                      <div className="text-xs text-blue-700">{selectedWorkOrder.customer_name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, linked_id: '' }))}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <XCircle size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    <Input
                      className="mt-2"
                      placeholder={form.entity_id ? 'Search work order...' : 'Select a customer first'}
                      value={woSearch}
                      disabled={!form.entity_id}
                      onChange={(event) => {
                        setWoSearch(event.target.value)
                        setShowWoDropdown(true)
                      }}
                      onFocus={() => setShowWoDropdown(true)}
                    />
                    {showWoDropdown && form.entity_id && (
                      <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-white shadow-lg">
                        <div
                          className="cursor-pointer border-b px-4 py-2 text-sm text-slate-500 hover:bg-slate-50"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, linked_id: '' }))
                            setWoSearch('')
                            setShowWoDropdown(false)
                          }}
                        >
                          Clear Selection
                        </div>
                        {filteredWorkOrders.length > 0 ? filteredWorkOrders.map((wo) => (
                          <div
                            key={wo.id}
                            className="cursor-pointer px-4 py-2 hover:bg-slate-50"
                            onClick={() => {
                              setForm((prev) => ({ ...prev, linked_id: String(wo.id) }))
                              setWoSearch('')
                              setShowWoDropdown(false)
                            }}
                          >
                            <div className="font-mono text-sm font-semibold text-slate-900">{wo.wo_number}</div>
                            <div className="text-xs text-slate-500">{wo.customer_name}</div>
                          </div>
                        )) : (
                          <div className="px-4 py-3 text-sm text-slate-400">No eligible work orders found.</div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {piType === 'vendor' && (
              <div ref={vendorPoRef} className="relative">
                <Label>Vendor PO *</Label>
                {selectedVendorPoDisplay?.po_number ? (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 px-3 py-2">
                    <div>
                      <div className="font-mono text-sm font-semibold text-blue-900">{selectedVendorPoDisplay.po_number}</div>
                      <div className="text-xs text-blue-700">{selectedVendorPoDisplay.vendor_name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, linked_id: '' }))
                        setSelectedVendorPO(null)
                      }}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <XCircle size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    <Input
                      className="mt-2"
                      placeholder={form.entity_id ? 'Search vendor PO...' : 'Select a vendor first'}
                      value={vendorPoSearch}
                      disabled={!form.entity_id}
                      onChange={(event) => {
                        searchVendorPOs(event.target.value)
                        setShowVendorPoDropdown(true)
                      }}
                      onFocus={() => setShowVendorPoDropdown(true)}
                    />
                    {showVendorPoDropdown && form.entity_id && (
                      <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-white shadow-lg">
                        {vendorPoResults.length > 0 ? vendorPoResults.map((po) => (
                          <div
                            key={po.id}
                            className="cursor-pointer px-4 py-2 hover:bg-slate-50"
                            onClick={() => {
                              setForm((prev) => ({
                                ...prev,
                                entity_id: String(po.vendor_id),
                                linked_id: String(po.id)
                              }))
                              setSelectedVendorPO(po)
                              setVendorPoSearch('')
                              setVendorPoResults([])
                              setShowVendorPoDropdown(false)
                            }}
                          >
                            <div className="font-mono text-sm font-semibold text-slate-900">{po.po_number}</div>
                            <div className="text-xs text-slate-500">{po.vendor_name}</div>
                          </div>
                        )) : (
                          <div className="px-4 py-3 text-sm text-slate-400">No eligible vendor POs found.</div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <Label>PI Date *</Label>
              <Input type="date" className="mt-2" value={form.pi_date} onChange={(event) => setForm((prev) => ({ ...prev, pi_date: event.target.value }))} />
            </div>
            <div>
              <Label>Amount (before GST) *</Label>
              <Input type="number" step="0.01" className="mt-2" value={form.amount} onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))} />
            </div>
            <div>
              <Label>GST Rate %</Label>
              <Select value={form.gst_rate} onValueChange={(value) => setForm((prev) => ({ ...prev, gst_rate: value }))}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['0', '5', '12', '18', '28'].map((rate) => (
                    <SelectItem key={rate} value={rate}>{rate}%</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label>Notes</Label>
              <Textarea className="mt-2" rows={3} value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} placeholder="Reason / note for this proforma invoice" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-3">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Base Amount</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">{formatCurrency(baseAmount)}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">GST ({gstRate}%)</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">{formatCurrency(gstAmount)}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Total Amount</div>
              <div className="mt-1 text-xl font-bold text-blue-700">{formatCurrency(totalAmount)}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={onBack}>Cancel</Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Proforma Invoice'}
        </Button>
      </div>
    </form>
  )
}

function ProformaView({ record, onBack, onRefresh, onEdit, onFinalize, onCancel, onAuditTrail, loadingAuditTrail }) {
  const displayStatus = getDisplayStatus(record)
  const isDraft = record.doc_status === 0

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 border-b pb-4">
          <div className="space-y-3">
            <Button type="button" onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              <ArrowLeft size={16} className="mr-2" />
              Back to Proforma Invoices
            </Button>
            <div className="flex items-center gap-3">
              <CardTitle className="text-2xl">{record.pi_number}</CardTitle>
              <Badge className={getStatusClasses(record)}>{displayStatus}</Badge>
            </div>
            <p className="text-sm text-slate-500">
              {record.pi_type === 'customer' ? 'Customer' : 'Vendor'} proforma invoice
              {record.linked_ref ? ` linked to ${record.linked_ref}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onRefresh}>
              <RefreshCw size={16} className="mr-2" />
              Refresh
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onAuditTrail}
              disabled={loadingAuditTrail}
              className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
            >
              <History size={16} className="mr-2" />
              {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
            </Button>
            {isDraft && (
              <>
                <Button type="button" variant="outline" onClick={onEdit}>
                  <Edit size={16} className="mr-2" />
                  Edit
                </Button>
                <Button type="button" className="bg-green-600 hover:bg-green-700" onClick={onFinalize}>
                  <CheckCircle2 size={16} className="mr-2" />
                  Finalize
                </Button>
                <Button type="button" variant="destructive" onClick={onCancel}>
                  <XCircle size={16} className="mr-2" />
                  Cancel
                </Button>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Date</div>
              <div className="mt-2 text-base font-semibold text-slate-900">{formatDate(record.pi_date)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Base Amount</div>
              <div className="mt-2 text-base font-semibold text-slate-900">{formatCurrency(record.amount)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">GST</div>
              <div className="mt-2 text-base font-semibold text-slate-900">{formatCurrency(record.gst_amount)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Total</div>
              <div className="mt-2 text-lg font-bold text-blue-700">{formatCurrency(record.total_amount)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card className="border-slate-200">
              <CardHeader><CardTitle className="text-lg">Reference</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Entity</span>
                  <span className="font-medium text-slate-900">{record.entity_name || '-'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Linked To</span>
                  <span className="font-medium text-slate-900">{record.linked_ref || '-'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">GST Rate</span>
                  <span className="font-medium text-slate-900">{record.gst_rate || 0}%</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader><CardTitle className="text-lg">Lifecycle</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Document State</span>
                  <span className="font-medium text-slate-900">{record.doc_status === 0 ? 'Draft' : record.doc_status === 1 ? 'Posted' : 'Cancelled'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Operational Status</span>
                  <span className="font-medium text-slate-900">{record.status || '-'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Adjusted In Invoice</span>
                  <span className="font-medium text-slate-900">{record.adjusted_invoice_number || '-'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Adjusted Amount</span>
                  <span className="font-medium text-slate-900">{record.adjusted_amount > 0 ? formatCurrency(record.adjusted_amount) : '-'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Remaining Balance</span>
                  <span className="font-medium text-slate-900">{formatCurrency(record.balance_amount || ((record.total_amount || 0) - (record.adjusted_amount || 0)))}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-slate-200">
            <CardHeader><CardTitle className="text-lg">Notes</CardTitle></CardHeader>
            <CardContent>
              <div className="min-h-[120px] whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                {record.notes || 'No notes added.'}
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  )
}

export default function ProformaInvoiceList({ piType = 'customer' }) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState('list')
  const [activeRecord, setActiveRecord] = useState(null)
  const [auditTrail, setAuditTrail] = useState([])
  const [showAuditTrail, setShowAuditTrail] = useState(false)
  const [loadingAuditTrail, setLoadingAuditTrail] = useState(false)
  const [customers, setCustomers] = useState([])
  const [vendors, setVendors] = useState([])
  const [workOrders, setWorkOrders] = useState([])

  const fetchCustomers = async () => {
    try {
      const response = await fetch(`${API}/api/customers`, { cache: 'no-store' })
      const data = await response.json()
      if (data.success) {
        setCustomers(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching customers:', error)
    }
  }

  const fetchVendors = async () => {
    try {
      const response = await fetch(`${API}/api/vendors`, { cache: 'no-store' })
      const data = await response.json()
      if (data.success) {
        setVendors(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching vendors:', error)
    }
  }

  const fetchWorkOrders = async () => {
    if (piType !== 'customer') {
      setWorkOrders([])
      return
    }

    try {
      const response = await fetch(`${API}/api/workorders`, { cache: 'no-store' })
      const data = await response.json()
      if (data.success) {
        setWorkOrders(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching work orders:', error)
    }
  }

  const refreshFormLookups = async () => {
    await Promise.all([
      piType === 'customer' ? fetchCustomers() : fetchVendors(),
      piType === 'customer' ? fetchWorkOrders() : Promise.resolve()
    ])
  }

  useEffect(() => {
    fetchAll()
    fetchCustomers()
    fetchVendors()
    fetchWorkOrders()
  }, [piType])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const response = await fetch(`${API}/api/proforma-invoices?pi_type=${piType}`)
      const data = await response.json()
      if (data.success) {
        setRecords(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching proforma invoices:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchRecord = async (id, nextMode = 'view') => {
    const response = await fetch(`${API}/api/proforma-invoices/${id}`)
    const data = await response.json()
    if (!data.success) {
      throw new Error(data.error || 'Unable to load proforma invoice')
    }

    setActiveRecord(data.data)
    setMode(nextMode)
  }

  const handleFinalize = async (record) => {
    if (!(await confirm({
      title: 'Finalize Proforma?',
      message: `Finalize ${record.pi_number}? Once posted it cannot be edited.`,
      confirmText: 'Yes, finalize'
    }))) {
      return
    }

    try {
      const response = await fetch(`${API}/api/proforma-invoices/${record.id}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      })
      const data = await response.json()
      if (!data.success) {
        throw new Error(data.error || 'Unable to finalize proforma invoice')
      }

      toast.success(data.message)
      setActiveRecord(null)
      setMode('list')
      await fetchAll()
    } catch (error) {
      console.error('Error finalizing proforma invoice:', error)
      toast.error(error.message || 'Something went wrong')
    }
  }

  const handleCancel = async (record) => {
    if (!(await confirm({
      title: 'Cancel Proforma?',
      message: `Cancel ${record.pi_number}?`,
      danger: true,
      confirmText: 'Yes, cancel'
    }))) {
      return
    }

    const cancelReason = window.prompt('Please enter a cancel reason:', 'Cancelled by user')
    if (cancelReason === null) {
      return
    }

    try {
      const response = await fetch(`${API}/api/proforma-invoices/${record.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancel_reason: cancelReason })
      })
      const data = await response.json()
      if (!data.success) {
        throw new Error(data.error || 'Unable to cancel proforma invoice')
      }

      toast.success(data.message)
      setActiveRecord(data.data)
      setMode('view')
      fetchAll()
    } catch (error) {
      console.error('Error cancelling proforma invoice:', error)
      toast.error(error.message || 'Something went wrong')
    }
  }

  const handleBackToList = async () => {
    setMode('list')
    setActiveRecord(null)
    await fetchAll()
  }

  const fetchAuditTrail = async (record) => {
    if (!record?.id) return
    setLoadingAuditTrail(true)
    try {
      const response = await fetch(`${API}/api/audit-log?table_name=proforma_invoices&record_id=${record.id}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Unable to load audit trail')
      setAuditTrail(data.data || [])
      setShowAuditTrail(true)
    } catch (error) {
      console.error('Error loading proforma audit trail:', error)
      toast.error(error.message || 'Unable to load audit trail')
    } finally {
      setLoadingAuditTrail(false)
    }
  }

  if (mode === 'create') {
    return (
      <ProformaForm
        piType={piType}
        mode="create"
        customers={customers}
        vendors={vendors}
        workOrders={workOrders}
        onBack={handleBackToList}
        onSaved={async () => {
          setActiveRecord(null)
          setMode('list')
          await fetchAll()
        }}
      />
    )
  }

  if (mode === 'edit' && activeRecord) {
    return (
      <ProformaForm
        piType={piType}
        mode="edit"
        record={activeRecord}
        customers={customers}
        vendors={vendors}
        workOrders={workOrders}
        onBack={() => setMode('view')}
        onSaved={(record) => {
          setActiveRecord(record)
          setMode('view')
          fetchAll()
        }}
      />
    )
  }

  if (mode === 'view' && activeRecord) {
    return (
      <>
        <ProformaView
          record={activeRecord}
          onBack={handleBackToList}
          onRefresh={() => fetchRecord(activeRecord.id, 'view')}
          onEdit={async () => {
            await refreshFormLookups()
            setMode('edit')
          }}
          onFinalize={() => handleFinalize(activeRecord)}
          onCancel={() => handleCancel(activeRecord)}
          onAuditTrail={() => fetchAuditTrail(activeRecord)}
          loadingAuditTrail={loadingAuditTrail}
        />
        <AuditTrailDialog
          open={showAuditTrail}
          onOpenChange={setShowAuditTrail}
          title={activeRecord?.pi_number ? `Audit Trail - ${activeRecord.pi_number}` : 'Audit Trail'}
          auditTrail={auditTrail}
        />
      </>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <FileText size={24} />
            {piType === 'customer' ? 'Customer Proforma Invoices' : 'Vendor Proforma Invoices'}
          </h1>
          <p className="mt-1 text-slate-500">
            {piType === 'customer'
              ? 'Draft, post, and track customer proforma invoices linked to work orders.'
              : 'Draft, post, and track vendor proforma invoices.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchAll} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'mr-2 animate-spin' : 'mr-2'} />
            Refresh
          </Button>
          <Button
            onClick={async () => {
              await refreshFormLookups()
              setActiveRecord(null)
              setMode('create')
            }}
          >
            <Plus size={16} className="mr-2" />
            New Proforma Invoice
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="py-12 text-center text-slate-400">Loading...</div>
        ) : records.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <FileText className="mx-auto mb-4 h-12 w-12 opacity-30" />
            <p>No proforma invoices yet.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PI Number</TableHead>
                <TableHead>{piType === 'customer' ? 'Customer' : 'Vendor'}</TableHead>
                <TableHead>Linked To</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">GST</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Adjusted</TableHead>
                <TableHead className="text-right">Remaining</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => fetchRecord(record.id, 'view')}
                      className="font-mono font-semibold text-blue-700 hover:underline"
                    >
                      {record.pi_number}
                    </button>
                  </TableCell>
                  <TableCell className="font-medium">{record.entity_name || '-'}</TableCell>
                  <TableCell className="text-sm text-slate-500">{record.linked_ref || '-'}</TableCell>
                  <TableCell>{formatDate(record.pi_date)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(record.amount)}</TableCell>
                  <TableCell className="text-right text-slate-500">{formatCurrency(record.gst_amount)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(record.total_amount)}</TableCell>
                  <TableCell className="text-right text-emerald-600">
                    {record.adjusted_amount > 0 ? formatCurrency(record.adjusted_amount) : '-'}
                  </TableCell>
                  <TableCell className="text-right text-slate-600">
                    {formatCurrency(record.balance_amount || ((record.total_amount || 0) - (record.adjusted_amount || 0)))}
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusClasses(record)}>{getDisplayStatus(record)}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => fetchRecord(record.id, 'view')}>
                        <Eye size={14} className="mr-1" />
                        View
                      </Button>
                      {record.doc_status === 0 && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              await refreshFormLookups()
                              await fetchRecord(record.id, 'edit')
                            }}
                          >
                            <Edit size={14} className="mr-1" />
                            Edit
                          </Button>
                          <Button type="button" size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => handleFinalize(record)}>
                            <CheckCircle2 size={14} className="mr-1" />
                            Finalize
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
