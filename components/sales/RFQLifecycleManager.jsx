'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, FileSpreadsheet, Loader2, RefreshCw, Search, Target, Users2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/components/auth/AuthContext'
import { cn } from '@/lib/utils'
import { toDateInputValue } from '@/lib/date-input'
import {
  API,
  SearchablePicker,
  daysAgoStr,
  formatCurrency,
  formatDate,
  formatDateTime,
  getStatusClasses,
  todayStr
} from './rfqShared'

const VIEW_OPTIONS = [
  { id: 'active', label: 'Open / Active', hint: 'Live RFQs' },
  { id: 'closed_today', label: 'Closed Today', hint: 'Final today' },
  { id: 'historic', label: 'Historic', hint: 'Older closed RFQs' }
]

const POSITIVE_CLOSING_STATUSES = new Set(['PO Received'])
const NEGATIVE_CLOSING_STATUSES = new Set(['Lost', 'Not Feasible / Regret', 'Dropped'])

const DATE_SORT_KEYS = new Set(['created_at', 'next_follow_up_date'])

function SortHeader({ label, sortKey, activeSort, onToggle, align = 'left' }) {
  const isActive = activeSort.key === sortKey
  const Icon = !isActive ? ArrowUpDown : activeSort.direction === 'asc' ? ArrowUp : ArrowDown
  const justifyClass = align === 'right' ? 'justify-end' : 'justify-start'

  return (
    <button
      type="button"
      onClick={() => onToggle(sortKey)}
      className={`flex w-full items-center gap-2 ${justifyClass} text-left transition-colors hover:text-slate-800`}
    >
      <span>{label}</span>
      <Icon size={13} className={isActive ? 'text-slate-700' : 'text-slate-400'} />
    </button>
  )
}

function defaultHistoricFilters() {
  return {
    search: '',
    status: '',
    start_date: daysAgoStr(14),
    end_date: todayStr()
  }
}

function buildStatusForm(rfq) {
  return {
    assigned_to: rfq?.assigned_to || '',
    status: rfq?.status || '',
    note: '',
    next_follow_up_date: toDateInputValue(rfq?.next_follow_up_date),
    linked_work_order_id: rfq?.linked_work_order_id ? String(rfq.linked_work_order_id) : '',
    update_date_time: formatDateTime(new Date())
  }
}

function getClosingStatusTone(status) {
  if (POSITIVE_CLOSING_STATUSES.has(status)) {
    return 'positive'
  }

  if (NEGATIVE_CLOSING_STATUSES.has(status)) {
    return 'negative'
  }

  return 'neutral'
}

function getClosingStatusBannerClasses(status) {
  const tone = getClosingStatusTone(status)

  if (tone === 'positive') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800'
  }

  if (tone === 'negative') {
    return 'border-rose-200 bg-rose-50 text-rose-800'
  }

  return 'border-amber-200 bg-amber-50 text-amber-800'
}

function getStatusOptionClasses(status) {
  if (POSITIVE_CLOSING_STATUSES.has(status)) {
    return 'bg-emerald-50 text-emerald-900 focus:bg-emerald-100 focus:text-emerald-950'
  }

  if (NEGATIVE_CLOSING_STATUSES.has(status)) {
    return 'bg-rose-50 text-rose-900 focus:bg-rose-100 focus:text-rose-950'
  }

  return ''
}

function SummaryCard({ title, value, helper, tone = 'slate', icon: Icon }) {
  const toneClass = {
    slate: 'border-slate-200 bg-slate-50 text-slate-900',
    blue: 'border-blue-200 bg-blue-50 text-blue-950',
    amber: 'border-amber-200 bg-amber-50 text-amber-950',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-950'
  }[tone] || 'border-slate-200 bg-slate-50 text-slate-900'

  const iconClass = {
    slate: 'bg-slate-900/5 text-slate-600',
    blue: 'bg-blue-600/10 text-blue-700',
    amber: 'bg-amber-500/10 text-amber-700',
    emerald: 'bg-emerald-600/10 text-emerald-700'
  }[tone] || 'bg-slate-900/5 text-slate-600'

  return (
    <div className={`rounded-lg border ${toneClass} px-4 py-3 shadow-sm`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{title}</div>
          <div className="mt-0.5 text-xl font-semibold leading-tight">{value}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">{helper}</div>
        </div>
        {Icon ? (
          <div className={`rounded-lg p-2 ${iconClass}`}>
            <Icon size={14} />
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default function RFQLifecycleManager() {
  const { isAuthenticated } = useAuth()
  const [meta, setMeta] = useState({ statuses: [], priorities: [], final_statuses: [] })
  const [viewMode, setViewMode] = useState('active')
  const [records, setRecords] = useState([])
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' })

  const sortedRecords = useMemo(() => {
    const items = [...records]
    const { key, direction } = sortConfig
    const multiplier = direction === 'asc' ? 1 : -1

    items.sort((a, b) => {
      if (DATE_SORT_KEYS.has(key)) {
        const aRaw = key === 'created_at' ? (a.created_at || a.rfq_date) : a[key]
        const bRaw = key === 'created_at' ? (b.created_at || b.rfq_date) : b[key]
        const aMs = aRaw ? new Date(aRaw).getTime() : NaN
        const bMs = bRaw ? new Date(bRaw).getTime() : NaN
        const aMissing = !Number.isFinite(aMs)
        const bMissing = !Number.isFinite(bMs)
        if (aMissing && bMissing) return 0
        if (aMissing) return 1
        if (bMissing) return -1
        return (aMs - bMs) * multiplier
      }

      const aValue = String(a[key] ?? '').toLowerCase()
      const bValue = String(b[key] ?? '').toLowerCase()
      if (!aValue && bValue) return 1
      if (aValue && !bValue) return -1
      return aValue.localeCompare(bValue, undefined, { numeric: true, sensitivity: 'base' }) * multiplier
    })

    return items
  }, [records, sortConfig])

  const toggleSort = (key) => {
    setSortConfig((prev) => (
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: DATE_SORT_KEYS.has(key) ? 'desc' : 'asc' }
    ))
  }
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [statusTargetId, setStatusTargetId] = useState(null)
  const [error, setError] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [requiresFilters, setRequiresFilters] = useState(false)
  const [histSearched, setHistSearched] = useState(false)
  const [search, setSearch] = useState('')
  const [historicFilters, setHistoricFilters] = useState(defaultHistoricFilters)
  const [statusModalOpen, setStatusModalOpen] = useState(false)
  const [statusSaving, setStatusSaving] = useState(false)
  const [selectedRfq, setSelectedRfq] = useState(null)
  const [workOrderOptions, setWorkOrderOptions] = useState([])
  const [workOrdersLoading, setWorkOrdersLoading] = useState(false)
  const [statusForm, setStatusForm] = useState({
    assigned_to: '',
    status: '',
    note: '',
    next_follow_up_date: '',
    linked_work_order_id: '',
    update_date_time: ''
  })

  const nextStatusIsFinal = useMemo(
    () => meta.final_statuses.includes(statusForm.status),
    [meta.final_statuses, statusForm.status]
  )

  useEffect(() => {
    async function loadMeta() {
      try {
        const response = await fetch(`${API}/sales-rfqs/meta`)
        const data = await response.json()
        if (data.success) {
          setMeta(data.data || { statuses: [], priorities: [], final_statuses: [] })
        }
      } catch (fetchError) {
        console.error(fetchError)
      }
    }

    if (isAuthenticated) {
      loadMeta()
    }
  }, [isAuthenticated])

  useEffect(() => {
    setSavedMsg('')
    setError('')
    setSelectedRfq(null)

    if (viewMode === 'historic') {
      setRecords([])
      setRequiresFilters(true)
      setHistSearched(false)
      setLoading(false)
      return
    }

    setSearch('')

    async function loadLifecycleView() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(`${API}/sales-rfqs/lifecycle?view=${viewMode}`)
        const data = await response.json()
        if (!data.success) throw new Error(data.error || 'Failed to load lifecycle view.')

        setRecords(data.data || [])
        setSummary(data.summary || null)
        setRequiresFilters(!!data.requires_filters)
      } catch (fetchError) {
        console.error(fetchError)
        setRecords([])
        setSummary(null)
        setError(fetchError.message || 'Failed to load RFQ lifecycle.')
      } finally {
        setLoading(false)
      }
    }

    loadLifecycleView()
  }, [viewMode])

  async function fetchLifecycle(filters = {}) {
    try {
      setLoading(true)
      setError('')

      const params = new URLSearchParams({ view: filters.view || viewMode })
      if (filters.search) params.set('search', filters.search)
      if (filters.status) params.set('status', filters.status)
      if (filters.start_date) params.set('start_date', filters.start_date)
      if (filters.end_date) params.set('end_date', filters.end_date)

      const response = await fetch(`${API}/sales-rfqs/lifecycle?${params.toString()}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load lifecycle view.')

      setRecords(data.data || [])
      setSummary(data.summary || null)
      setRequiresFilters(!!data.requires_filters)
    } catch (fetchError) {
      console.error(fetchError)
      setRecords([])
      setSummary(null)
      setError(fetchError.message || 'Failed to load RFQ lifecycle.')
    } finally {
      setLoading(false)
    }
  }

  async function loadRfqDetail(recordId) {
    const response = await fetch(`${API}/sales-rfqs/${recordId}`)
    const data = await response.json()
    if (!data.success) throw new Error(data.error || 'Failed to load RFQ detail.')
    return data.data
  }

  async function openStatusModal(recordId) {
    if (!recordId) return

    try {
      setDetailLoading(true)
      setStatusTargetId(recordId)
      setError('')

      const rfq = await loadRfqDetail(recordId)
      await loadWorkOrderOptions(rfq)
      setSelectedRfq(rfq)
      setStatusForm(buildStatusForm(rfq))
      setError('')
      setStatusModalOpen(true)
    } catch (fetchError) {
      console.error(fetchError)
      setError(fetchError.message || 'Failed to load RFQ detail.')
    } finally {
      setDetailLoading(false)
      setStatusTargetId(null)
    }
  }

  async function loadWorkOrderOptions(rfq) {
    try {
      setWorkOrdersLoading(true)

      const params = new URLSearchParams()
      if (rfq?.customer_id) {
        params.set('customer_id', rfq.customer_id)
      }

      const response = await fetch(`/api/workorders?${params.toString()}`)
      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Failed to load Work Orders.')

      const rows = Array.isArray(data.data) ? data.data : []
      const hasCurrentLinked = rfq?.linked_work_order_id && rows.some((row) => String(row.id) === String(rfq.linked_work_order_id))

      setWorkOrderOptions(
        hasCurrentLinked || !rfq?.linked_work_order_id
          ? rows
          : [
              ...rows,
              {
                id: rfq.linked_work_order_id,
                wo_number: rfq.linked_work_order_number,
                customer_name: rfq.customer_name,
                wo_status: ''
              }
            ]
      )
    } catch (fetchError) {
      console.error(fetchError)
      setWorkOrderOptions([])
      setError(fetchError.message || 'Failed to load Work Orders.')
    } finally {
      setWorkOrdersLoading(false)
    }
  }

  function handleHistoricSearch() {
    const hasSearch = !!historicFilters.search.trim()
    const hasStatus = !!historicFilters.status
    const hasDateRange = !!historicFilters.start_date && !!historicFilters.end_date

    if (!hasSearch && !hasStatus && !hasDateRange) {
      setError('Historic search needs a status, a search term, or a date range before loading data.')
      return
    }

    if (hasDateRange) {
      const startDate = new Date(historicFilters.start_date)
      const endDate = new Date(historicFilters.end_date)
      const diffDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24))

      if (diffDays < 0) {
        setError('Historic end date must be after the start date.')
        return
      }

      if (diffDays > 62) {
        setError('Historic search is limited to 62 days at a time.')
        return
      }
    }

    setHistSearched(true)
    fetchLifecycle({ view: 'historic', ...historicFilters })
  }

  function clearStandardSearch() {
    setSearch('')
    fetchLifecycle({ view: viewMode, search: '' })
  }

  function clearHistoricSearch() {
    setHistoricFilters(defaultHistoricFilters())
    setHistSearched(false)
    setRecords([])
    setRequiresFilters(true)
    setError('')
  }

  function refreshCurrentView() {
    if (viewMode === 'historic') {
      if (histSearched) {
        handleHistoricSearch()
      }
      return
    }

    fetchLifecycle({ view: viewMode, search })
  }

  async function handleStatusSave() {
    if (!selectedRfq) return
    if (!statusForm.status) {
      setError('Please choose the next RFQ status.')
      return
    }

    // Pre-flight: detect "nothing to update" before hitting the network so the user gets a calm,
    // inline message instead of a backend rejection that surfaces as a dev-mode error overlay.
    const trimmedNote = (statusForm.note || '').trim()
    const ownerChanged = (statusForm.assigned_to || '') !== (selectedRfq.assigned_to || '')
    const statusChanged = statusForm.status !== selectedRfq.status
    const followUpChanged = (statusForm.next_follow_up_date || '') !== toDateInputValue(selectedRfq.next_follow_up_date)
    const linkedWoChanged = statusForm.status === 'PO Received'
      && (statusForm.linked_work_order_id || '') !== (selectedRfq.linked_work_order_id ? String(selectedRfq.linked_work_order_id) : '')
    const hasMeaningfulChange = !!trimmedNote || ownerChanged || statusChanged || followUpChanged || linkedWoChanged

    if (!hasMeaningfulChange) {
      setError(`Nothing to update — change the status, owner, follow-up date, or add a note before saving.`)
      return
    }

    try {
      setStatusSaving(true)
      setError('')

      const response = await fetch(`${API}/sales-rfqs/${selectedRfq.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assigned_to: statusForm.assigned_to,
          status: statusForm.status,
          note: statusForm.note,
          next_follow_up_date: nextStatusIsFinal ? null : statusForm.next_follow_up_date || null,
          linked_work_order_id: statusForm.status === 'PO Received' ? statusForm.linked_work_order_id || null : undefined
        })
      })

      const data = await response.json()
      if (!data.success) {
        // Surface backend validation as a calm inline message; do NOT call console.error or throw,
        // which would trigger Next.js dev-mode error overlay.
        setError(data.error || 'Failed to update RFQ status.')
        return
      }

      const nextRfq = data.data || null
      setSelectedRfq(nextRfq)
      setStatusForm(buildStatusForm(nextRfq))
      setStatusModalOpen(false)
      setSavedMsg(data.message || 'RFQ status updated successfully.')

      if (viewMode === 'historic') {
        await fetchLifecycle({ view: 'historic', ...historicFilters })
      } else {
        await fetchLifecycle({ view: viewMode, search })
      }
    } catch (saveError) {
      // Genuine network/parse errors only land here. Show a friendly message; no console.error to
      // avoid Next.js dev overlay.
      setError(saveError?.message || 'Network error while updating RFQ status. Please try again.')
    } finally {
      setStatusSaving(false)
    }
  }

  return (
    <div className="space-y-6 overflow-x-hidden">
      {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {savedMsg && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{savedMsg}</div>}

      <div className="flex flex-col gap-6 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Sales Management</p>
          <h1 className="text-2xl font-semibold text-slate-900">RFQ Lifecycle</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Fast status management for active and closed RFQs without opening the full RFQ detail view.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={refreshCurrentView} disabled={loading || detailLoading || statusSaving} className="transition-all hover:-translate-y-0.5">
            <RefreshCw size={16} className={loading ? 'mr-2 animate-spin' : 'mr-2'} /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Open RFQs" value={summary?.active_rfqs || 0} helper="Still active" tone="blue" icon={Users2} />
        <SummaryCard title="Quote Pending" value={summary?.quote_pending_rfqs || 0} helper="Waiting for quote" tone="amber" icon={Target} />
        <SummaryCard title="Follow-Up Due" value={summary?.follow_up_due_rfqs || 0} helper="Need next touchpoint" tone="slate" icon={Search} />
        <SummaryCard title="Open Pipeline" value={formatCurrency(summary?.active_pipeline_value || 0)} helper={`${summary?.closed_today_rfqs || 0} closed today`} tone="emerald" icon={FileSpreadsheet} />
      </div>

      <Card className="rounded-xl border-0 bg-white shadow-sm">
        <CardHeader className="flex flex-col gap-4 px-6 pb-4 pt-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-lg font-medium">RFQ Queue</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              {viewMode === 'historic'
                ? 'Historic stays unloaded until you run a filtered search.'
                : VIEW_OPTIONS.find((option) => option.id === viewMode)?.hint}
            </p>
          </div>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 xl:justify-end">
            <div className="flex flex-wrap gap-1 rounded-xl bg-gray-50 p-1">
              {VIEW_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setViewMode(option.id)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    viewMode === option.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {viewMode === 'historic' ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 xl:max-w-[920px]">
                <div className="relative min-w-[220px] flex-[1.3]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={historicFilters.search}
                    onChange={(event) => setHistoricFilters((prev) => ({ ...prev, search: event.target.value }))}
                    onKeyDown={(event) => event.key === 'Enter' && handleHistoricSearch()}
                    placeholder="Search RFQ / customer / subject"
                    className="pl-9"
                  />
                </div>
                <div className="min-w-[210px] flex-1 lg:max-w-[240px]">
                  <SearchablePicker
                    items={meta.statuses.map((status) => ({ id: status, label: status }))}
                    value={historicFilters.status}
                    placeholder="Filter final status"
                    searchPlaceholder="Search statuses"
                    onSelect={(value) => setHistoricFilters((prev) => ({ ...prev, status: value }))}
                    allowClear
                    getLabel={(item) => item.label}
                    getSearchText={(item) => item.label}
                  />
                </div>
                <Input
                  type="date"
                  value={historicFilters.start_date}
                  onChange={(event) => setHistoricFilters((prev) => ({ ...prev, start_date: event.target.value }))}
                  className="min-w-[165px] lg:max-w-[180px]"
                />
                <Input
                  type="date"
                  value={historicFilters.end_date}
                  onChange={(event) => setHistoricFilters((prev) => ({ ...prev, end_date: event.target.value }))}
                  className="min-w-[165px] lg:max-w-[180px]"
                />
                <Button onClick={handleHistoricSearch} className="bg-[#88A683] text-white transition-all hover:-translate-y-0.5 hover:bg-[#7A9876]">Search</Button>
                <Button variant="outline" onClick={clearHistoricSearch}>Clear</Button>
              </div>
            ) : (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 xl:max-w-[720px]">
                <div className="relative min-w-[260px] flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && fetchLifecycle({ view: viewMode, search })}
                    className="pl-9"
                    placeholder="Search RFQ, customer, subject, contact person..."
                  />
                </div>
                <Button onClick={() => fetchLifecycle({ view: viewMode, search })} className="bg-[#88A683] text-white transition-all hover:-translate-y-0.5 hover:bg-[#7A9876]">Search</Button>
                <Button variant="outline" onClick={clearStandardSearch}>Clear</Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-8 pt-0">
          {requiresFilters && viewMode === 'historic' && !histSearched ? (
            <div className="rounded-xl bg-gray-50 p-6 text-center text-sm text-muted-foreground">
              Historic lifecycle records stay unloaded until you search or apply filters.
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-14 text-slate-500">
              <Loader2 size={16} className="animate-spin" /> Loading queue...
            </div>
          ) : records.length === 0 ? (
            <div className="rounded-xl bg-gray-50 p-6 text-center text-sm text-muted-foreground">
              No RFQs found for this lifecycle view.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl bg-white">
              <Table>
                <TableHeader>
                  <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                    <TableHead><SortHeader label="RFQ No" sortKey="rfq_number" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="Created On" sortKey="created_at" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="Customer / Prospect" sortKey="customer_name" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="RFQ Subject" sortKey="subject" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="Contact Person" sortKey="contact_person" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="Owner Name" sortKey="assigned_to" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="Next Follow-up" sortKey="next_follow_up_date" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead><SortHeader label="Current Status" sortKey="status" activeSort={sortConfig} onToggle={toggleSort} /></TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100">
                  {sortedRecords.map((record) => (
                    <TableRow key={record.id} className="border-0 align-middle hover:bg-gray-50">
                      <TableCell className="whitespace-nowrap font-mono font-semibold text-[#5A7355]">{record.rfq_number}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDate(record.created_at || record.rfq_date)}</TableCell>
                      <TableCell className="font-medium text-slate-800">{record.customer_name || '-'}</TableCell>
                      <TableCell className="max-w-[340px] text-slate-700">
                        <div className="line-clamp-2">{record.subject || '-'}</div>
                      </TableCell>
                      <TableCell>{record.contact_person || '-'}</TableCell>
                      <TableCell>{record.assigned_to || '-'}</TableCell>
                      <TableCell>{record.next_follow_up_date ? formatDate(record.next_follow_up_date) : '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getStatusClasses(record.status)}>{record.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          className="bg-[#88A683] text-white transition-all hover:-translate-y-0.5 hover:bg-[#7A9876]"
                          onClick={() => openStatusModal(record.id)}
                          disabled={(detailLoading && statusTargetId === record.id) || statusSaving}
                        >
                          {detailLoading && statusTargetId === record.id ? <Loader2 size={14} className="mr-2 animate-spin" /> : null}
                          Update Status
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={statusModalOpen} onOpenChange={(next) => { if (!next) setError(''); setStatusModalOpen(next) }}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Update RFQ Status</DialogTitle>
            <DialogDescription>Manage owner, status, and follow-up updates while keeping the lifecycle history visible below.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[78vh] space-y-5 overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-gray-50 p-6 text-sm text-slate-600">
              <div>
                Current Owner: <span className="font-semibold text-slate-900">{selectedRfq?.assigned_to || 'Unassigned'}</span>
              </div>
              <div>
                Current Status: <Badge variant="outline" className={getStatusClasses(selectedRfq?.status)}>{selectedRfq?.status || '-'}</Badge>
              </div>
            </div>

            <div className="rounded-xl bg-gray-50 p-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label>Owner Name</Label>
                  <Input
                    value={statusForm.assigned_to}
                    onChange={(event) => setStatusForm((prev) => ({ ...prev, assigned_to: event.target.value }))}
                    className="mt-1"
                    placeholder="RFQ owner"
                  />
                </div>

                <div>
                  <Label>New Status</Label>
                  <div className="mt-1">
                    <Select
                      value={statusForm.status}
                      onValueChange={(value) => setStatusForm((prev) => ({ ...prev, status: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select next status" />
                      </SelectTrigger>
                      <SelectContent>
                        {meta.statuses.map((status) => (
                          <SelectItem
                            key={status}
                            value={status}
                            className={getStatusOptionClasses(status)}
                          >
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {nextStatusIsFinal ? (
                    <div className={cn('mt-2 rounded-md border px-3 py-2 text-sm font-medium', getClosingStatusBannerClasses(statusForm.status))}>
                      This status closes the RFQ.
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-6 grid gap-6 md:grid-cols-2">
                {statusForm.status === 'PO Received' ? (
                  <div>
                    <Label>Work Order Number</Label>
                    <div className="mt-1">
                      <SearchablePicker
                        items={workOrderOptions}
                        value={statusForm.linked_work_order_id}
                        placeholder={workOrdersLoading ? 'Loading Work Orders...' : 'Search Work Order'}
                        searchPlaceholder="Search Work Orders"
                        onSelect={(value) => setStatusForm((prev) => ({ ...prev, linked_work_order_id: value }))}
                        allowClear
                        disabled={workOrdersLoading}
                        getLabel={(item) => item.wo_number || '-'}
                        getSearchText={(item) => `${item.wo_number || ''} ${item.customer_name || ''} ${item.customer_po_number || ''}`}
                        getSubtext={(item) => [item.customer_name, item.wo_status].filter(Boolean).join(' | ')}
                      />
                    </div>
                  </div>
                ) : <div />}

                <div className={statusForm.status === 'PO Received' ? '' : 'md:col-start-2'}>
                  <Label>Update Date / Time</Label>
                  <Input
                    value={statusForm.update_date_time}
                    readOnly
                    className="mt-1 bg-white"
                  />
                </div>
              </div>

              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div />

                <div>
                  <Label>Next Follow-up Date</Label>
                  <Input
                    type="date"
                    value={nextStatusIsFinal ? '' : statusForm.next_follow_up_date}
                    onChange={(event) => setStatusForm((prev) => ({ ...prev, next_follow_up_date: event.target.value }))}
                    className="mt-1 bg-white"
                    disabled={nextStatusIsFinal}
                  />
                </div>
              </div>

              <div className="mt-6">
                <Label>Notes / Remarks</Label>
                <Textarea
                  value={statusForm.note}
                  onChange={(event) => setStatusForm((prev) => ({ ...prev, note: event.target.value }))}
                  className="mt-1 min-h-[110px] bg-white"
                  placeholder="What changed in this RFQ stage?"
                />
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {error}
                </div>
              )}

              <DialogFooter className="mt-6">
                <Button variant="outline" onClick={() => { setError(''); setStatusModalOpen(false) }}>Close</Button>
                <Button onClick={handleStatusSave} disabled={statusSaving} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                  {statusSaving ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
                  Save Update
                </Button>
              </DialogFooter>
            </div>

            <div className="rounded-xl bg-white shadow-sm">
              <div className="px-6 pb-6 pt-8">
                <div className="text-base font-semibold text-slate-900">Lifecycle History</div>
                <div className="mt-1 text-sm text-slate-500">Each update records when it happened, who updated it, the chosen status, notes, and the follow-up date saved at that time.</div>
              </div>
              <div className="overflow-hidden rounded-b-xl px-6 pb-6">
                {(selectedRfq?.history || []).length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-500">No status history yet.</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                        <TableHead>When Updated</TableHead>
                        <TableHead>Updated By</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead>Follow-up Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedRfq.history.map((entry) => (
                        <TableRow key={entry.id} className="border-0 align-top hover:bg-gray-50">
                          <TableCell className="whitespace-nowrap text-sm text-slate-600">{formatDateTime(entry.changed_at)}</TableCell>
                          <TableCell className="text-sm font-medium text-slate-800">{entry.changed_by_name || '-'}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={getStatusClasses(entry.to_status)}>{entry.to_status}</Badge>
                          </TableCell>
                          <TableCell className="max-w-[360px] whitespace-pre-wrap text-sm text-slate-600">{entry.note || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-slate-600">{entry.next_follow_up_date ? formatDate(entry.next_follow_up_date) : '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
