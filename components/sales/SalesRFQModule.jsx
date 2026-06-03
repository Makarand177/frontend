'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, FileSpreadsheet, Loader2, Pencil, Plus, RefreshCw, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/components/auth/AuthContext'
import { toDateInputValue } from '@/lib/date-input'
import {
  API,
  SearchablePicker,
  buildDraftRfq,
  buildEmptyLine,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatQty,
  getPriorityClasses,
  getStatusClasses
} from './rfqShared'

const SCOPE_OPTIONS = [
  { id: 'all', label: 'All RFQs' },
  { id: 'open', label: 'Open' },
  { id: 'closed', label: 'Final Closed' }
]

function buildFormFromRecord(record) {
  return {
    ...buildDraftRfq(),
    ...record,
    customer_id: record.customer_id ? String(record.customer_id) : '',
    rfq_date: toDateInputValue(record.rfq_date),
    next_follow_up_date: toDateInputValue(record.next_follow_up_date),
    quote_due_date: toDateInputValue(record.quote_due_date),
    items: record.items?.length ? record.items.map((item) => ({
      ...buildEmptyLine(),
      ...item,
      quantity: item.quantity ? String(item.quantity) : '',
      estimated_unit_price: item.estimated_unit_price ? String(item.estimated_unit_price) : '',
      estimated_line_value: Number(item.estimated_line_value || 0)
    })) : [buildEmptyLine()]
  }
}

function ReadOnlyRow({ label, value }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</div>
      <div className="mt-1 text-sm text-slate-700">{value || '-'}</div>
    </div>
  )
}

export default function SalesRFQModule() {
  const { isAuthenticated } = useAuth()
  const [meta, setMeta] = useState({ statuses: [], priorities: [], final_statuses: [] })
  const [customers, setCustomers] = useState([])
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState('list')
  const [selectedRfq, setSelectedRfq] = useState(null)
  const [panelLoading, setPanelLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [pulsingField, setPulsingField] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    scope: 'all'
  })

  const draftEstimatedValue = useMemo(() => (
    (selectedRfq?.items || []).reduce((sum, item) => {
      const qty = Number(item.quantity || 0)
      const unitPrice = Number(item.estimated_unit_price || 0)
      return sum + (Number.isFinite(qty) && Number.isFinite(unitPrice) ? qty * unitPrice : 0)
    }, 0)
  ), [selectedRfq])

  useEffect(() => {
    async function loadInitialData() {
      try {
        setLoading(true)
        setError('')
        const [metaResponse, customersResponse] = await Promise.all([
          fetch(`${API}/sales-rfqs/meta`),
          fetch(`${API}/customers`)
        ])
        const [metaData, customerData, rfqData] = await Promise.all([
          metaResponse.json(),
          customersResponse.json(),
          fetch(`${API}/sales-rfqs`).then((response) => response.json())
        ])
        if (metaData.success) setMeta(metaData.data || { statuses: [], priorities: [], final_statuses: [] })
        if (customerData.success) setCustomers(customerData.data || [])
        if (!rfqData.success) throw new Error(rfqData.error || 'Failed to load RFQs.')
        setRecords(rfqData.data || [])
      } catch (fetchError) {
        console.error(fetchError)
        setError(fetchError.message || 'Failed to load Sales RFQs.')
      } finally {
        setLoading(false)
      }
    }

    if (isAuthenticated) {
      loadInitialData()
    }
  }, [isAuthenticated])

  async function fetchRfqs(nextFilters = filters) {
    try {
      setLoading(true)
      setError('')
      const params = new URLSearchParams()
      if (nextFilters.search) params.set('search', nextFilters.search)
      if (nextFilters.status) params.set('status', nextFilters.status)
      if (nextFilters.priority) params.set('priority', nextFilters.priority)
      if (nextFilters.scope && nextFilters.scope !== 'all') params.set('scope', nextFilters.scope)

      const response = await fetch(`${API}/sales-rfqs?${params.toString()}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load RFQs.')
      setRecords(data.data || [])
    } catch (fetchError) {
      console.error(fetchError)
      setRecords([])
      setError(fetchError.message || 'Failed to load RFQs.')
    } finally {
      setLoading(false)
    }
  }

  async function openRfq(id, nextMode = 'view') {
    try {
      setPanelLoading(true)
      setError('')
      const response = await fetch(`${API}/sales-rfqs/${id}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load RFQ.')
      setSelectedRfq(nextMode === 'view' ? data.data : buildFormFromRecord(data.data))
      setMode(nextMode)
    } catch (fetchError) {
      console.error(fetchError)
      setError(fetchError.message || 'Failed to load RFQ.')
    } finally {
      setPanelLoading(false)
    }
  }

  function startCreate() {
    setSavedMsg('')
    setError('')
    setFieldErrors({})
    setPulsingField('')
    setSelectedRfq(buildDraftRfq())
    setMode('create')
  }

  function startEdit() {
    if (!selectedRfq) return
    setSavedMsg('')
    setError('')
    setFieldErrors({})
    setPulsingField('')
    setSelectedRfq(buildFormFromRecord(selectedRfq))
    setMode('edit')
  }

  function goBackToList() {
    setMode('list')
    setSelectedRfq(null)
    setSavedMsg('')
    setError('')
    setFieldErrors({})
    setPulsingField('')
  }

  function updateField(field, value) {
    setSelectedRfq((prev) => ({ ...prev, [field]: value }))
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  function updateCustomer(customerId, customer) {
    setFieldErrors((prev) => ({ ...prev, customer_name: '' }))
    setSelectedRfq((prev) => ({
      ...prev,
      customer_id: customerId,
      customer_name: customer?.customer_name || prev.customer_name,
      contact_person: customer?.contact_person || prev.contact_person,
      phone: customer?.phone || prev.phone,
      email: customer?.email || prev.email,
      city: customer?.city || prev.city,
      state: customer?.state || prev.state
    }))
  }

  function updateLine(index, field, value) {
    setSelectedRfq((prev) => ({
      ...prev,
      items: prev.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item
        const nextItem = { ...item, [field]: value }
        const qty = Number(nextItem.quantity || 0)
        const price = Number(nextItem.estimated_unit_price || 0)
        nextItem.estimated_line_value = Number.isFinite(qty) && Number.isFinite(price)
          ? Number((qty * price).toFixed(2))
          : 0
        return nextItem
      })
    }))
  }

  function addLine() {
    setSelectedRfq((prev) => ({ ...prev, items: [...prev.items, buildEmptyLine()] }))
  }

  function removeLine(index) {
    setSelectedRfq((prev) => ({
      ...prev,
      items: prev.items.length === 1 ? [buildEmptyLine()] : prev.items.filter((_, itemIndex) => itemIndex !== index)
    }))
  }

  async function handleSave() {
    const nextFieldErrors = {}
    if (!selectedRfq?.rfq_date?.trim()) nextFieldErrors.rfq_date = 'RFQ date is required.'
    if (!selectedRfq?.customer_name?.trim()) nextFieldErrors.customer_name = 'Customer / prospect name is required.'
    if (!selectedRfq?.subject?.trim()) nextFieldErrors.subject = 'RFQ subject is required.'

    const firstInvalidField = Object.keys(nextFieldErrors)[0]
    if (firstInvalidField) {
      setError('')
      setFieldErrors(nextFieldErrors)
      setPulsingField(firstInvalidField)
      window.requestAnimationFrame(() => {
        const field = document.querySelector(`[data-rfq-field="${firstInvalidField}"]`)
        field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        window.setTimeout(() => field?.focus?.(), 260)
      })
      window.setTimeout(() => setPulsingField(''), 1800)
      return
    }

    try {
      setSaving(true)
      setError('')
      const payload = {
        ...selectedRfq,
        customer_id: selectedRfq.customer_id || null,
        estimated_value: draftEstimatedValue
      }

      const response = await fetch(mode === 'create' ? `${API}/sales-rfqs` : `${API}/sales-rfqs/${selectedRfq.id}`, {
        method: mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to save RFQ.')

      setSavedMsg(data.message || 'RFQ saved successfully.')
      await fetchRfqs(filters)
      if (mode === 'create') {
        setSelectedRfq(null)
        setMode('list')
      } else {
        setSelectedRfq(data.data)
        setMode('view')
      }
    } catch (saveError) {
      console.error(saveError)
      setError(saveError.message || 'Failed to save RFQ.')
    } finally {
      setSaving(false)
    }
  }

  function fieldClass(field) {
    const hasError = Boolean(fieldErrors[field])
    return [
      'mt-1',
      hasError ? 'border-rose-300 bg-rose-50 text-rose-950 focus-visible:border-rose-500 focus-visible:ring-rose-200' : '',
      pulsingField === field ? 'animate-pulse ring-2 ring-rose-300 ring-offset-2' : ''
    ].filter(Boolean).join(' ')
  }

  function FieldError({ field }) {
    if (!fieldErrors[field]) return null
    return <div className="mt-2 text-xs font-medium text-rose-600">{fieldErrors[field]}</div>
  }

  function clearFilters() {
    const resetFilters = { search: '', status: '', priority: '', scope: 'all' }
    setFilters(resetFilters)
    fetchRfqs(resetFilters)
  }

  if (mode === 'list') {
    return (
      <div className="space-y-6 overflow-x-hidden">
        {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {savedMsg && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{savedMsg}</div>}

        <div className="space-y-6">
          <div className="flex flex-col gap-6 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Sales Management</p>
              <h1 className="text-2xl font-semibold text-slate-900">Sales RFQ</h1>
              <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                RFQ master list for enquiry tracking, quote readiness, and follow-up control.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => fetchRfqs(filters)} disabled={loading} className="transition-all hover:-translate-y-0.5">
                <RefreshCw size={16} className={loading ? 'mr-2 animate-spin' : 'mr-2'} /> Refresh
              </Button>
              <Button onClick={startCreate} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                <Plus size={16} className="mr-2" /> Generate New RFQ
              </Button>
            </div>
          </div>

          <Card className="rounded-xl border-0 bg-white shadow-sm">
            <CardHeader className="flex flex-col gap-6 px-6 pb-6 pt-8 lg:flex-row lg:items-center lg:justify-between">
              <CardTitle className="text-lg font-medium">RFQ Tracker</CardTitle>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[280px] flex-1 lg:min-w-[360px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={filters.search}
                    onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
                    onKeyDown={(event) => event.key === 'Enter' && fetchRfqs(filters)}
                    placeholder="Search RFQ no, customer, subject, reference, owner..."
                    className="pl-9"
                  />
                </div>
                <Button onClick={() => fetchRfqs(filters)} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">Search</Button>
                <Button variant="outline" onClick={clearFilters}>Clear</Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-8 pt-0">
              <div className="flex flex-wrap items-center gap-6">
                <div className="min-w-[220px] flex-1 lg:max-w-[260px]">
                  <SearchablePicker
                    items={meta.statuses.map((status) => ({ id: status, label: status }))}
                    value={filters.status}
                    placeholder="Filter exact status"
                    searchPlaceholder="Search statuses"
                    onSelect={(value) => {
                      const next = { ...filters, status: value }
                      setFilters(next)
                      fetchRfqs(next)
                    }}
                    allowClear
                    getLabel={(item) => item.label}
                    getSearchText={(item) => item.label}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                  {SCOPE_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        const next = { ...filters, scope: option.id }
                        setFilters(next)
                        fetchRfqs(next)
                      }}
                      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${filters.scope === option.id ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-white hover:text-slate-800'}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Priority</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...filters, priority: '' }
                      setFilters(next)
                      fetchRfqs(next)
                    }}
                    className={`rounded-full border px-3 py-1.5 text-sm ${filters.priority === '' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                  >
                    All
                  </button>
                  {meta.priorities.map((priority) => (
                    <button
                      key={priority}
                      type="button"
                      onClick={() => {
                        const next = { ...filters, priority }
                        setFilters(next)
                        fetchRfqs(next)
                      }}
                      className={`rounded-full border px-3 py-1.5 text-sm ${filters.priority === priority ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                    >
                      {priority}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl bg-white">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
                    <Loader2 size={16} className="animate-spin" /> Loading RFQs...
                  </div>
                ) : records.length === 0 ? (
                  <div className="px-6 py-16 text-center text-slate-500">
                    <FileSpreadsheet className="mx-auto mb-4 h-12 w-12 opacity-30" />
                    <p className="font-medium text-slate-700">No RFQs found for the current filters.</p>
                    <p className="mt-2 text-sm">Create the first RFQ or loosen the search filters.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                        <TableHead>RFQ No</TableHead>
                        <TableHead>Created On</TableHead>
                        <TableHead>Customer / Prospect</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Due / Follow-up</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-right">Lines</TableHead>
                        <TableHead>Owner</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-gray-100">
                      {records.map((record) => (
                        <TableRow key={record.id} className="border-0 align-top hover:bg-gray-50">
                          <TableCell className="font-mono font-semibold text-blue-700">{record.rfq_number}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDate(record.created_at || record.rfq_date)}</TableCell>
                          <TableCell>
                            <div className="font-medium text-slate-800">{record.customer_name}</div>
                            <div className="mt-1 text-xs text-slate-400">{record.contact_person || record.phone || 'No contact saved'}</div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-[220px] font-medium text-slate-800">{record.subject}</div>
                            <div className="mt-1 text-xs text-slate-400">{record.reference_no || 'No reference number'}</div>
                          </TableCell>
                          <TableCell><Badge variant="outline" className={getStatusClasses(record.status)}>{record.status}</Badge></TableCell>
                          <TableCell><Badge variant="outline" className={getPriorityClasses(record.priority)}>{record.priority}</Badge></TableCell>
                          <TableCell className="text-sm text-slate-600">
                            <div>Quote: {formatDate(record.quote_due_date)}</div>
                            <div className="mt-1 text-xs text-slate-400">Follow-up: {formatDate(record.next_follow_up_date)}</div>
                          </TableCell>
                          <TableCell className="text-right font-semibold">{formatCurrency(record.estimated_value, record.currency)}</TableCell>
                          <TableCell className="text-right">{record.line_item_count || 0}</TableCell>
                          <TableCell>{record.assigned_to || '-'}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="outline" onClick={() => openRfq(record.id, 'view')} className="transition-all hover:bg-gray-100">View</Button>
                              <Button size="sm" variant="ghost" onClick={() => openRfq(record.id, 'edit')} className="text-slate-600 hover:text-slate-900">Edit</Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const showError = error && mode !== 'list'
  const showSavedMsg = savedMsg && mode !== 'list'

  return (
    <div className="space-y-6 overflow-x-hidden">
      {showError && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {showSavedMsg && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{savedMsg}</div>}

      {panelLoading || !selectedRfq ? (
        <div className="flex h-[60vh] items-center justify-center rounded-xl bg-white p-6 text-slate-500 shadow-sm">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading RFQ...
        </div>
      ) : mode === 'view' ? (
        <div className="space-y-6 overflow-x-hidden">
          <div className="flex flex-col gap-6 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
            <div>
              <Button onClick={goBackToList} className="mb-6 bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                <ArrowLeft size={16} className="mr-2" /> Back to RFQs
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{selectedRfq.rfq_number}</h1>
                <Badge variant="outline" className={getStatusClasses(selectedRfq.status)}>{selectedRfq.status}</Badge>
                <Badge variant="outline" className={getPriorityClasses(selectedRfq.priority)}>{selectedRfq.priority}</Badge>
              </div>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">{selectedRfq.subject}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button onClick={goBackToList} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                <ArrowLeft size={16} className="mr-2" /> Back to RFQs
              </Button>
              <Button variant="outline" onClick={() => openRfq(selectedRfq.id, 'view')} disabled={panelLoading} className="transition-all hover:-translate-y-0.5">
                <RefreshCw size={16} className={panelLoading ? 'mr-2 animate-spin' : 'mr-2'} /> Refresh
              </Button>
              <Button onClick={startEdit} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                <Pencil size={16} className="mr-2" /> Edit RFQ
              </Button>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.15fr,0.85fr]">
            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">RFQ Overview</CardTitle></CardHeader>
              <CardContent className="space-y-6 px-6 pb-8 pt-0">
                <div className="grid gap-5 md:grid-cols-3">
                  <ReadOnlyRow label="Customer / Prospect" value={selectedRfq.customer_name} />
                  <ReadOnlyRow label="Contact Person" value={selectedRfq.contact_person} />
                  <ReadOnlyRow label="Phone" value={selectedRfq.phone} />
                  <ReadOnlyRow label="Email" value={selectedRfq.email} />
                  <ReadOnlyRow label="City / State" value={[selectedRfq.city, selectedRfq.state].filter(Boolean).join(', ')} />
                  <ReadOnlyRow label="Reference No" value={selectedRfq.reference_no} />
                  <ReadOnlyRow label="RFQ Date" value={formatDate(selectedRfq.rfq_date)} />
                  <ReadOnlyRow label="Quote Due" value={formatDate(selectedRfq.quote_due_date)} />
                  <ReadOnlyRow label="Next Follow-up" value={formatDate(selectedRfq.next_follow_up_date)} />
                  <ReadOnlyRow label="Linked Work Order" value={selectedRfq.linked_work_order_number} />
                  <ReadOnlyRow label="Assigned To" value={selectedRfq.assigned_to} />
                  <ReadOnlyRow label="Source" value={selectedRfq.source} />
                  <ReadOnlyRow label="Estimated Value" value={formatCurrency(selectedRfq.estimated_value, selectedRfq.currency)} />
                </div>
                <div className="rounded-xl bg-gray-50 p-6 text-sm text-slate-600">
                  <div className="font-semibold text-slate-800">Remarks</div>
                  <div className="mt-2 leading-6">{selectedRfq.remarks || 'No remarks added.'}</div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl border-0 bg-white shadow-sm">
              <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Status Timeline</CardTitle></CardHeader>
              <CardContent className="space-y-6 px-6 pb-8 pt-0">
                {(selectedRfq.history || []).length === 0 ? (
                  <div className="text-sm text-slate-400">No status history yet.</div>
                ) : selectedRfq.history.map((entry) => (
                  <div key={entry.id} className="rounded-xl bg-gray-50 p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.from_status ? <span className="text-sm text-slate-400">{entry.from_status}</span> : <span className="text-sm text-slate-400">Created</span>}
                      <span className="text-slate-300">→</span>
                      <Badge variant="outline" className={getStatusClasses(entry.to_status)}>{entry.to_status}</Badge>
                      {entry.is_final_status && <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Final</Badge>}
                    </div>
                    <div className="mt-2 text-sm text-slate-500">{entry.note || 'No note added.'}</div>
                    <div className="mt-3 text-xs text-slate-400">
                      {formatDateTime(entry.changed_at)} {entry.next_follow_up_date ? `• Next follow-up ${formatDate(entry.next_follow_up_date)}` : ''}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-xl border-0 bg-white shadow-sm">
            <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">RFQ Line Items</CardTitle></CardHeader>
            <CardContent className="px-6 pb-8 pt-0">
              <div className="overflow-hidden rounded-xl bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                      <TableHead>#</TableHead>
                      <TableHead>Part / Item</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Drawing</TableHead>
                      <TableHead>Material</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead className="text-right">Target Price</TableHead>
                      <TableHead className="text-right">Line Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(selectedRfq.items || []).map((item, index) => (
                      <TableRow key={`${item.id || 'line'}-${index}`} className="border-0 hover:bg-gray-50">
                        <TableCell>{index + 1}</TableCell>
                        <TableCell className="font-medium text-slate-800">{item.part_name || '-'}</TableCell>
                        <TableCell className="max-w-[320px] whitespace-normal text-slate-600">{item.item_description}</TableCell>
                        <TableCell>{item.drawing_no || '-'}</TableCell>
                        <TableCell>{item.material_grade || '-'}</TableCell>
                        <TableCell className="text-right">{formatQty(item.quantity)}</TableCell>
                        <TableCell>{item.unit || '-'}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.estimated_unit_price, selectedRfq.currency)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(item.estimated_line_value, selectedRfq.currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-6 overflow-x-hidden">
          <div className="flex flex-col gap-6 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
            <div>
              <Button onClick={() => mode === 'edit' && selectedRfq.id ? openRfq(selectedRfq.id, 'view') : goBackToList()} className="mb-6 bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                <ArrowLeft size={16} className="mr-2" /> {mode === 'edit' ? 'Back to RFQ' : 'Back to RFQs'}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{mode === 'create' ? 'Generate New RFQ' : `Edit ${selectedRfq.rfq_number}`}</h1>
                <Badge variant="outline" className={getStatusClasses(selectedRfq.status)}>{selectedRfq.status}</Badge>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Capture enquiry basics here. Lifecycle status movement remains controlled from the separate RFQ Lifecycle module.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => mode === 'edit' && selectedRfq.id ? openRfq(selectedRfq.id, 'view') : goBackToList()} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
              <Button onClick={handleSave} disabled={saving} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
                {mode === 'create' ? 'Create RFQ' : 'Save Changes'}
              </Button>
            </div>
          </div>

          <div className="grid gap-6 2xl:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.92fr)]">
            <Card className="min-w-0 rounded-xl border-0 bg-white shadow-sm">
              <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">RFQ Header</CardTitle></CardHeader>
              <CardContent className="space-y-6 px-6 pb-8 pt-0">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <Label>RFQ Date *</Label>
                    <Input data-rfq-field="rfq_date" type="date" value={selectedRfq.rfq_date || ''} onChange={(event) => updateField('rfq_date', event.target.value)} className={fieldClass('rfq_date')} aria-invalid={Boolean(fieldErrors.rfq_date)} />
                    <FieldError field="rfq_date" />
                  </div>
                  <div>
                    <Label>Quote Due Date</Label>
                    <Input type="date" value={selectedRfq.quote_due_date || ''} onChange={(event) => updateField('quote_due_date', event.target.value)} className="mt-1" />
                  </div>
                  <div className="md:col-span-2">
                    <Label>Existing Customer (optional)</Label>
                    <div className="mt-1">
                      <SearchablePicker
                        items={customers}
                        value={selectedRfq.customer_id}
                        placeholder="Search customer master"
                        searchPlaceholder="Search customers"
                        onSelect={updateCustomer}
                        allowClear
                        getLabel={(customer) => customer.customer_name}
                        getSearchText={(customer) => `${customer.customer_name} ${customer.customer_code || ''} ${customer.phone || ''} ${customer.gstin || ''}`}
                        getSubtext={(customer) => [customer.customer_code, customer.city, customer.phone].filter(Boolean).join(' • ')}
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <Label>Customer / Prospect Name *</Label>
                    <Input data-rfq-field="customer_name" value={selectedRfq.customer_name || ''} onChange={(event) => updateField('customer_name', event.target.value)} className={fieldClass('customer_name')} placeholder="Company name or prospect name" aria-invalid={Boolean(fieldErrors.customer_name)} />
                    <FieldError field="customer_name" />
                  </div>
                  <div className="md:col-span-2">
                    <Label>RFQ Subject *</Label>
                    <Input data-rfq-field="subject" value={selectedRfq.subject || ''} onChange={(event) => updateField('subject', event.target.value)} className={fieldClass('subject')} placeholder="What is being quoted?" aria-invalid={Boolean(fieldErrors.subject)} />
                    <FieldError field="subject" />
                  </div>
                  <div>
                    <Label>Reference No</Label>
                    <Input value={selectedRfq.reference_no || ''} onChange={(event) => updateField('reference_no', event.target.value)} className="mt-1" placeholder="Customer RFQ / enquiry reference" />
                  </div>
                  <div>
                    <Label>Source</Label>
                    <Input value={selectedRfq.source || ''} onChange={(event) => updateField('source', event.target.value)} className="mt-1" placeholder="Email, call, walk-in, portal..." />
                  </div>
                  <div>
                    <Label>Contact Person</Label>
                    <Input value={selectedRfq.contact_person || ''} onChange={(event) => updateField('contact_person', event.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label>Assigned To</Label>
                    <Input value={selectedRfq.assigned_to || ''} onChange={(event) => updateField('assigned_to', event.target.value)} className="mt-1" placeholder="Sales owner" />
                  </div>
                  <div>
                    <Label>Phone</Label>
                    <Input value={selectedRfq.phone || ''} onChange={(event) => updateField('phone', event.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label>Email</Label>
                    <Input value={selectedRfq.email || ''} onChange={(event) => updateField('email', event.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label>City</Label>
                    <Input value={selectedRfq.city || ''} onChange={(event) => updateField('city', event.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label>State</Label>
                    <Input value={selectedRfq.state || ''} onChange={(event) => updateField('state', event.target.value)} className="mt-1" />
                  </div>
                  <div className="md:col-span-2">
                    <Label>Priority</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {meta.priorities.map((priority) => (
                        <button
                          key={priority}
                          type="button"
                          onClick={() => updateField('priority', priority)}
                          className={`rounded-full border px-3 py-1.5 text-sm font-medium ${selectedRfq.priority === priority ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                        >
                          {priority}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="min-w-0 rounded-xl border-0 bg-white shadow-sm">
              <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Tracking Notes</CardTitle></CardHeader>
              <CardContent className="space-y-6 px-6 pb-8 pt-0">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <Label>Next Follow-up</Label>
                    <Input type="date" value={selectedRfq.next_follow_up_date || ''} onChange={(event) => updateField('next_follow_up_date', event.target.value)} className="mt-1" />
                  </div>
                  <div>
                    <Label>Currency</Label>
                    <Input value={selectedRfq.currency || 'INR'} onChange={(event) => updateField('currency', event.target.value.toUpperCase())} className="mt-1" maxLength={10} />
                  </div>
                </div>
                <div className="rounded-xl bg-gray-50 p-6">
                  <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Current Status</div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={getStatusClasses(selectedRfq.status)}>{selectedRfq.status}</Badge>
                    {selectedRfq.priority && <Badge variant="outline" className={getPriorityClasses(selectedRfq.priority)}>{selectedRfq.priority}</Badge>}
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Status updates should be done from RFQ Lifecycle so the active / closed timeline stays clean and auditable.
                  </p>
                </div>
                <div>
                  <Label>Remarks</Label>
                  <Textarea value={selectedRfq.remarks || ''} onChange={(event) => updateField('remarks', event.target.value)} className="mt-1 min-h-[160px]" placeholder="Commercial notes, feasibility notes, special customer expectations..." />
                </div>
                <div className="rounded-xl bg-green-600 p-6 text-white">
                  <div className="text-xs uppercase tracking-[0.22em] text-white/75">Estimated RFQ Value</div>
                  <div className="mt-2 text-3xl font-semibold">{formatCurrency(draftEstimatedValue, selectedRfq.currency)}</div>
                  <div className="mt-2 text-sm text-white/80">
                    Auto-calculated from the line items below so reporting stays consistent.
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="min-w-0 rounded-xl border-0 bg-white shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>RFQ Line Items</CardTitle>
              <Button variant="outline" onClick={addLine} className="transition-all hover:-translate-y-0.5">
                <Plus size={16} className="mr-2" /> Add Line
              </Button>
            </CardHeader>
            <CardContent>
              <div className="w-full overflow-x-auto rounded-xl bg-white">
                <table className="min-w-[1020px] w-full text-sm">
                  <thead className="bg-gray-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-3 text-left font-medium">#</th>
                      <th className="px-3 py-3 text-left font-medium">Part / Item</th>
                      <th className="px-3 py-3 text-left font-medium">Description</th>
                      <th className="px-3 py-3 text-left font-medium">Drawing No</th>
                      <th className="px-3 py-3 text-left font-medium">Material</th>
                      <th className="px-3 py-3 text-right font-medium">Qty</th>
                      <th className="px-3 py-3 text-left font-medium">Unit</th>
                      <th className="px-3 py-3 text-right font-medium">Target Price</th>
                      <th className="px-3 py-3 text-right font-medium">Line Value</th>
                      <th className="px-3 py-3 text-left font-medium">Notes</th>
                      <th className="px-3 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRfq.items.map((item, index) => (
                      <tr key={`line-${index}`} className="border-t border-slate-100 align-top hover:bg-gray-50">
                        <td className="px-3 py-3 text-slate-400">{index + 1}</td>
                        <td className="px-3 py-3"><Input value={item.part_name || ''} onChange={(event) => updateLine(index, 'part_name', event.target.value)} placeholder="Part / item name" /></td>
                        <td className="px-3 py-3"><Textarea value={item.item_description || ''} onChange={(event) => updateLine(index, 'item_description', event.target.value)} className="min-h-[88px]" placeholder="Scope, operation, specification..." /></td>
                        <td className="px-3 py-3"><Input value={item.drawing_no || ''} onChange={(event) => updateLine(index, 'drawing_no', event.target.value)} placeholder="Drawing / ref" /></td>
                        <td className="px-3 py-3"><Input value={item.material_grade || ''} onChange={(event) => updateLine(index, 'material_grade', event.target.value)} placeholder="Material / grade" /></td>
                        <td className="px-3 py-3"><Input type="number" min="0" step="0.001" value={item.quantity || ''} onChange={(event) => updateLine(index, 'quantity', event.target.value)} className="text-right" /></td>
                        <td className="px-3 py-3"><Input value={item.unit || ''} onChange={(event) => updateLine(index, 'unit', event.target.value)} placeholder="Nos, Kg..." /></td>
                        <td className="px-3 py-3"><Input type="number" min="0" step="0.01" value={item.estimated_unit_price || ''} onChange={(event) => updateLine(index, 'estimated_unit_price', event.target.value)} className="text-right" /></td>
                        <td className="px-3 py-3 text-right font-semibold text-slate-700">{formatCurrency(item.estimated_line_value || 0, selectedRfq.currency)}</td>
                        <td className="px-3 py-3"><Textarea value={item.notes || ''} onChange={(event) => updateLine(index, 'notes', event.target.value)} className="min-h-[88px]" placeholder="Lead time, assumptions, notes..." /></td>
                        <td className="px-3 py-3 text-right"><Button variant="ghost" onClick={() => removeLine(index)} className="text-red-600 hover:text-red-700">Remove</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-start gap-3">
            <Button
              onClick={() => mode === 'edit' && selectedRfq.id ? openRfq(selectedRfq.id, 'view') : goBackToList()}
              className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"
            >
              <ArrowLeft size={16} className="mr-2" /> {mode === 'edit' ? 'Back to RFQ' : 'Back to RFQs'}
            </Button>
            <Button onClick={handleSave} disabled={saving} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
              {mode === 'create' ? 'Create RFQ' : 'Save Changes'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
