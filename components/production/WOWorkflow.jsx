'use client'

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  GripVertical,
  History,
  Layers3,
  Loader2,
  Lock,
  Search,
  Trash2,
  Workflow
} from 'lucide-react'
import { buildApiUrl } from '@/lib/auth-url'
import { formatLocalDate, todayDateInput } from '@/lib/date-input'

const API = '/api'

const todayStr = () => todayDateInput()
const daysAgoStr = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return formatLocalDate(d)
}
const fmtQty = (value) => {
  const num = Number(value || 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, '')
}

function SearchablePicker({
  items,
  value,
  placeholder,
  searchPlaceholder,
  onSelect,
  getLabel,
  getSearchText,
  getSubtext,
  allowClear = false,
  clearLabel = 'Clear selection',
  clearOnSelect = false,
  inputClassName = '',
  dropdownClassName = '',
  forceDirection = 'auto'
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [openUpward, setOpenUpward] = useState(false)
  const [menuStyle, setMenuStyle] = useState({ left: 0, top: 0, width: 0, maxHeight: 224 })
  const containerRef = useRef(null)
  const selectedItem = items.find((item) => String(item.id) === String(value))
  const normalized = query.trim().toLowerCase()
  const filtered = normalized
    ? items.filter((item) => getSearchText(item).toLowerCase().includes(normalized)).slice(0, 25)
    : items.slice(0, 25)
  const displayValue = open ? query : (selectedItem ? getLabel(selectedItem) : query)

  const updateOpenDirection = useCallback(() => {
    if (!containerRef.current || typeof window === 'undefined') return
    const rect = containerRef.current.getBoundingClientRect()

    if (forceDirection === 'down') {
      setOpenUpward(false)
      setMenuStyle({
        left: rect.left,
        top: rect.bottom + 4,
        width: rect.width,
        maxHeight: Math.max(160, window.innerHeight - rect.bottom - 16)
      })
      return
    }
    if (forceDirection === 'up') {
      setOpenUpward(true)
      const maxHeight = Math.max(160, rect.top - 16)
      const desiredHeight = Math.min(224, maxHeight)
      setMenuStyle({
        left: rect.left,
        top: Math.max(8, rect.top - desiredHeight - 4),
        width: rect.width,
        maxHeight: desiredHeight
      })
      return
    }
    const spaceBelow = window.innerHeight - rect.bottom
    const spaceAbove = rect.top
    const shouldOpenUpward = spaceBelow < 280 && spaceAbove > spaceBelow
    setOpenUpward(shouldOpenUpward)
    const maxHeight = shouldOpenUpward
      ? Math.max(160, rect.top - 16)
      : Math.max(160, window.innerHeight - rect.bottom - 16)
    const desiredHeight = Math.min(224, maxHeight)
    setMenuStyle({
      left: rect.left,
      top: shouldOpenUpward
        ? Math.max(8, rect.top - desiredHeight - 4)
        : rect.bottom + 4,
      width: rect.width,
      maxHeight: desiredHeight
    })
  }, [forceDirection])

  useEffect(() => {
    if (!open) return

    const update = () => updateOpenDirection()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)

    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, updateOpenDirection])

  return (
    <div ref={containerRef} className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <Input
        value={displayValue}
        onChange={(e) => { updateOpenDirection(); setQuery(e.target.value); setOpen(true) }}
        onFocus={() => { updateOpenDirection(); setQuery(selectedItem ? getLabel(selectedItem) : query); setOpen(true) }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={selectedItem ? getLabel(selectedItem) : placeholder}
        className={`pl-9 bg-white ${inputClassName}`.trim()}
      />
      {open && typeof document !== 'undefined' && createPortal(
        <div
          className={`fixed z-[120] overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg ${dropdownClassName}`.trim()}
          style={{ left: menuStyle.left, top: menuStyle.top, width: menuStyle.width }}
        >
          <div className="border-b border-slate-100 px-3 py-2 text-[11px] uppercase tracking-wide text-slate-400">
            {searchPlaceholder}
          </div>
          <div style={{ maxHeight: menuStyle.maxHeight }} className="overflow-y-auto">
            {allowClear && selectedItem && (
              <button
                type="button"
                onMouseDown={() => { onSelect('', null); setQuery(''); setOpen(false) }}
                className="w-full border-b border-slate-100 px-3 py-2.5 text-left text-sm text-slate-500 hover:bg-slate-50"
              >
                {clearLabel}
              </button>
            )}
            {filtered.length > 0 ? filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={() => {
                  onSelect(String(item.id), item)
                  setQuery(clearOnSelect ? '' : getLabel(item))
                  setOpen(false)
                }}
                className="w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 last:border-b-0"
              >
                <div className="text-sm font-medium text-slate-800">{getLabel(item)}</div>
                {getSubtext && getSubtext(item) && <div className="mt-0.5 text-xs text-slate-400">{getSubtext(item)}</div>}
              </button>
            )) : <div className="px-3 py-3 text-sm text-slate-400">No matches found</div>}
          </div>
        </div>
      , document.body)}
    </div>
  )
}

function normalizeSteps(steps) {
  return JSON.stringify((steps || []).map((step, index) => ({
    process_id: Number(step.process_id || 0),
    assigned_machine_id: step.assigned_machine_id ? Number(step.assigned_machine_id) : null,
    requires_qc: !!step.requires_qc,
    estimated_time_minutes: step.estimated_time_minutes ? Number(step.estimated_time_minutes) : null,
    step_sequence: index + 1
  })))
}

function buildLocalStep(raw, index = 0) {
  return {
    local_id: raw.local_id || `step-${Date.now()}-${Math.random()}`,
    id: raw.id || null,
    process_id: raw.process_id ? Number(raw.process_id) : null,
    process_name: raw.process_name || '',
    process_code: raw.process_code || '',
    category: raw.category || '',
    requires_qc: !!raw.requires_qc,
    estimated_time_minutes: raw.estimated_time_minutes ?? null,
    assigned_machine_id: raw.assigned_machine_id ? String(raw.assigned_machine_id) : '',
    assigned_machine_name: raw.assigned_machine_name || raw.machine_name || '',
    assigned_machine_code: raw.assigned_machine_code || raw.machine_code || '',
    target_qty_snapshot: Number(raw.target_qty_snapshot || 0),
    actual_done_qty: Number(raw.actual_done_qty || 0),
    scheduled_qty_total: Number(raw.scheduled_qty_total || 0),
    open_scheduled_qty: Number(raw.open_scheduled_qty || 0),
    available_to_schedule_qty: Number(raw.available_to_schedule_qty || 0),
    step_sequence: raw.step_sequence || index + 1
  }
}

export default function WOWorkflow() {
  const [viewMode, setViewMode] = useState('active')
  const [woSearch, setWoSearch] = useState('')
  const [wos, setWos] = useState([])
  const [woLoading, setWoLoading] = useState(true)
  const [expandedWO, setExpandedWO] = useState(null)
  const [lineItems, setLineItems] = useState({})
  const [selectedItem, setSelectedItem] = useState(null)
  const [steps, setSteps] = useState([])
  const [selectedStepId, setSelectedStepId] = useState(null)
  const [meta, setMeta] = useState({ is_locked: false, active_production_logs: 0, voided_production_logs: 0 })
  const [originalSnapshot, setOriginalSnapshot] = useState('[]')
  const [templates, setTemplates] = useState([])
  const [showTemplatePicker, setShowTemplatePicker] = useState(false)
  const [templateMode, setTemplateMode] = useState('replace')
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [machines, setMachines] = useState([])
  const [processes, setProcesses] = useState([])
  const [saving, setSaving] = useState(false)
  const [pageLoading, setPageLoading] = useState(false)
  const [error, setError] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [draggingStepId, setDraggingStepId] = useState(null)
  const [histStart, setHistStart] = useState(daysAgoStr(7))
  const [histEnd, setHistEnd] = useState(todayStr())
  const [histWO, setHistWO] = useState('')
  const [histError, setHistError] = useState('')
  const [histSearched, setHistSearched] = useState(false)

  const hasChanges = useMemo(() => normalizeSteps(steps) !== originalSnapshot, [steps, originalSnapshot])
  const filteredWos = useMemo(() => {
    if (viewMode !== 'active' || !woSearch.trim()) return wos
    const q = woSearch.toLowerCase()
    return wos.filter((wo) => wo.wo_number.toLowerCase().includes(q) || wo.customer_name.toLowerCase().includes(q))
  }, [viewMode, woSearch, wos])
  const isReadOnly = meta.is_locked

  useEffect(() => {
    fetchMachines()
    fetchProcesses()
  }, [])

  useEffect(() => {
    setSelectedItem(null)
    setExpandedWO(null)
    setLineItems({})
    setHistSearched(false)
    if (viewMode !== 'historic') fetchWOs()
  }, [viewMode])

  async function fetchWOs(overrides = {}) {
    try {
      setWoLoading(true)
      const url = new URL(buildApiUrl(`${API}/wo-workflows/eligible-wos`), window.location.origin)
      if (viewMode === 'completed') {
        url.searchParams.set('status', 'completed')
      } else if (viewMode === 'historic') {
        url.searchParams.set('status', 'historic')
        url.searchParams.set('start_date', overrides.start || histStart)
        url.searchParams.set('end_date', overrides.end || histEnd)
        if (overrides.wo || histWO) url.searchParams.set('search', overrides.wo || histWO)
      } else if (woSearch.trim()) {
        url.searchParams.set('search', woSearch)
      }
      const response = await fetch(url.toString())
      const data = await response.json()
      if (data.success) setWos(data.data || [])
      else { setWos([]); setHistError(data.error || 'Failed to load work orders') }
    } catch (err) {
      console.error(err)
      setWos([])
    } finally {
      setWoLoading(false)
    }
  }

  async function fetchLineItems(woId) {
    try {
      const response = await fetch(`${API}/wo-workflows/wo-items/${woId}`)
      const data = await response.json()
      if (data.success) setLineItems((prev) => ({ ...prev, [woId]: data.data || [] }))
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchWorkflow(item, wo) {
    try {
      setPageLoading(true)
      setError('')
      const response = await fetch(`${API}/wo-workflows/line-item/${item.id}`)
      const data = await response.json()
      if (!data.success) {
        setError(data.error || 'Unable to load workflow')
        return
      }
      const localSteps = (data.data || []).map((step, index) => buildLocalStep(step, index))
      setSelectedItem({ wo, item })
      setSteps(localSteps)
      setSelectedStepId(localSteps[0]?.local_id || null)
      setMeta(data.meta || { is_locked: false, active_production_logs: 0, voided_production_logs: 0 })
      setOriginalSnapshot(normalizeSteps(localSteps))
    } catch (err) {
      console.error(err)
      setError('Unable to load workflow')
    } finally {
      setPageLoading(false)
    }
  }

  async function fetchMachines() {
    try {
      const response = await fetch(`${API}/machines`)
      const data = await response.json()
      if (data.success) setMachines(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchProcesses() {
    try {
      const response = await fetch(`${API}/processes`)
      const data = await response.json()
      if (data.success) setProcesses((data.data || []).filter((process) => process.is_active !== false))
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchTemplates() {
    try {
      const response = await fetch(`${API}/workflow-templates`)
      const data = await response.json()
      if (data.success) setTemplates(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function toggleWO(wo) {
    if (expandedWO === wo.id) {
      setExpandedWO(null)
      return
    }
    setExpandedWO(wo.id)
    if (!lineItems[wo.id]) await fetchLineItems(wo.id)
  }

  function pickStep(localId) {
    setSelectedStepId(localId)
  }

  function addProcess(process) {
    const newStep = buildLocalStep({
      process_id: process.id,
      process_name: process.process_name,
      process_code: process.process_code,
      category: process.category,
      // Planned Time stays empty by default; user enters it explicitly per workflow step.
      estimated_time_minutes: null,
      requires_qc: false,
      target_qty_snapshot: Number(selectedItem?.item?.qty || 0),
      scheduled_qty_total: 0
    }, steps.length)
    const next = [...steps, { ...newStep, step_sequence: steps.length + 1 }]
    setSteps(next)
    setSelectedStepId(newStep.local_id)
  }

  function updateStep(localId, patch) {
    setSteps((prev) => prev.map((step) => String(step.local_id) === String(localId) ? { ...step, ...patch } : step))
  }

  function moveStep(localId, direction) {
    setSteps((prev) => {
      const index = prev.findIndex((step) => String(step.local_id) === String(localId))
      if (index < 0) return prev
      const targetIndex = direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(targetIndex, 0, moved)
      return next.map((step, idx) => ({ ...step, step_sequence: idx + 1 }))
    })
  }

  function reorderStep(sourceLocalId, targetLocalId) {
    if (String(sourceLocalId) === String(targetLocalId)) return
    setSteps((prev) => {
      const sourceIndex = prev.findIndex((step) => String(step.local_id) === String(sourceLocalId))
      const targetIndex = prev.findIndex((step) => String(step.local_id) === String(targetLocalId))
      if (sourceIndex < 0 || targetIndex < 0) return prev
      const next = [...prev]
      const [moved] = next.splice(sourceIndex, 1)
      next.splice(targetIndex, 0, moved)
      return next.map((step, idx) => ({ ...step, step_sequence: idx + 1 }))
    })
  }

  function removeStep(localId) {
    const next = steps
      .filter((step) => String(step.local_id) !== String(localId))
      .map((step, index) => ({ ...step, step_sequence: index + 1 }))
    setSteps(next)
    if (String(selectedStepId) === String(localId)) setSelectedStepId(next[0]?.local_id || null)
  }

  async function saveWorkflow() {
    if (!selectedItem) return
    if (steps.some((step) => !step.process_id)) {
      setError('Every workflow row must have a process.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const response = await fetch(`${API}/wo-workflows/line-item/${selectedItem.item.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_order_id: selectedItem.wo.id,
          steps: steps.map((step, index) => ({
            process_id: Number(step.process_id),
            assigned_machine_id: step.assigned_machine_id ? Number(step.assigned_machine_id) : null,
            requires_qc: !!step.requires_qc,
            estimated_time_minutes: step.estimated_time_minutes ? Number(step.estimated_time_minutes) : null,
            step_sequence: index + 1,
            // Material consumption is now managed in the Production WO-BOM module, not per workflow step.
            // We still send an empty list so the backend deletes any legacy rows when the workflow is saved.
            material_lines: []
          })),
          
        })
      })
      const data = await response.json()
      if (!data.success) {
        setError(data.error || 'Unable to save workflow')
        return
      }
      setSavedMsg(data.message || 'Workflow saved')
      setTimeout(() => setSavedMsg(''), 2500)
      await fetchWorkflow(selectedItem.item, selectedItem.wo)
      await fetchLineItems(selectedItem.wo.id)
    } catch (err) {
      console.error(err)
      setError('Network error while saving workflow')
    } finally {
      setSaving(false)
    }
  }

  async function applyTemplate() {
    if (!selectedItem || !selectedTemplateId) return
    try {
      const response = await fetch(`${API}/wo-workflows/apply-template`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_order_id: selectedItem.wo.id,
          wo_item_id: selectedItem.item.id,
          template_id: Number(selectedTemplateId),
          mode: templateMode
        })
      })
      const data = await response.json()
      if (!data.success) {
        setError(data.error || 'Unable to apply template')
        return
      }
      setShowTemplatePicker(false)
      await fetchWorkflow(selectedItem.item, selectedItem.wo)
      await fetchLineItems(selectedItem.wo.id)
    } catch (err) {
      console.error(err)
      setError('Network error while applying template')
    }
  }

  function handleHistoricSearch() {
    const start = new Date(histStart)
    const end = new Date(histEnd)
    const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24))
    setHistError('')
    if (diffDays < 0) { setHistError('End date must be after start date.'); return }
    if (diffDays > 31) { setHistError('Max date range is 1 month (31 days).'); return }
    setHistSearched(true)
    fetchWOs({ start: histStart, end: histEnd, wo: histWO })
  }

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 56px)', overflow: 'hidden' }}>
      <div style={{ width: 320, flexShrink: 0, borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <div className="space-y-2 border-b border-slate-200 bg-white p-3">
          <h2 className="text-sm font-semibold text-slate-800">WO Workflow</h2>
          <div className="flex gap-0.5 rounded-lg bg-slate-100 p-0.5">
            <button type="button" onClick={() => setViewMode('active')} className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium ${viewMode === 'active' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>Active</button>
            <button type="button" onClick={() => setViewMode('completed')} className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium ${viewMode === 'completed' ? 'bg-white text-green-700 shadow-sm' : 'text-slate-500'}`}>Done</button>
            <button type="button" onClick={() => setViewMode('historic')} className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium ${viewMode === 'historic' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'}`}>History</button>
          </div>
          {viewMode === 'active' && (
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input value={woSearch} onChange={(e) => setWoSearch(e.target.value)} placeholder="Search..." className="h-8 pl-8 text-xs" />
            </div>
          )}
          {viewMode === 'historic' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <div><Label className="text-xs text-slate-500">Start</Label><Input type="date" value={histStart} onChange={(e) => setHistStart(e.target.value)} className="mt-0.5 h-8 text-xs" /></div>
                <div><Label className="text-xs text-slate-500">End</Label><Input type="date" value={histEnd} onChange={(e) => setHistEnd(e.target.value)} className="mt-0.5 h-8 text-xs" /></div>
              </div>
              <Input value={histWO} onChange={(e) => setHistWO(e.target.value)} placeholder="WO number (optional)" className="h-8 text-xs" />
              {histError && <div className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-600">{histError}</div>}
              <Button onClick={handleHistoricSearch} className="h-8 w-full bg-slate-900 text-xs text-white transition-all hover:bg-slate-800">Search</Button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {viewMode === 'historic' && !histSearched ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-slate-400">
              <History size={24} className="text-slate-200" />
              <p className="text-center text-xs">Choose a date range and click search.</p>
            </div>
          ) : woLoading ? (
            <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-slate-300" /></div>
          ) : filteredWos.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No work orders found</p>
          ) : filteredWos.map((wo) => {
            const expanded = expandedWO === wo.id
            const items = lineItems[wo.id] || []
            return (
              <div key={wo.id} className="border-b border-slate-100">
                <button type="button" onClick={() => toggleWO(wo)} className={`flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-slate-100 ${expanded ? 'bg-slate-100' : 'bg-white'}`}>
                  {expanded ? <ChevronDown size={13} className="mt-0.5 flex-shrink-0 text-slate-500" /> : <ChevronRight size={13} className="mt-0.5 flex-shrink-0 text-slate-400" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800">{wo.wo_number}</div>
                    <div className="truncate text-xs text-slate-500">{wo.customer_name}</div>
                    <div className="text-xs text-slate-400">{wo.total_line_items || wo.total_items || 0} item(s)</div>
                  </div>
                </button>
                {expanded && (
                  <div className="border-t border-slate-100 bg-white">
                    {items.length === 0 ? <p className="px-4 py-2 text-xs text-slate-400">Loading...</p> : items.map((item) => {
                      const selected = Number(selectedItem?.item?.id) === Number(item.id)
                      return (
                        <button key={item.id} type="button" onClick={() => fetchWorkflow(item, wo)} className={`w-full border-b border-slate-50 py-2.5 pl-8 pr-3 text-left transition-colors last:border-b-0 ${selected ? 'border-l-2 border-l-blue-500 bg-blue-50' : 'hover:bg-slate-50'}`}>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-700">#{item.sr_no} {item.item_code}</span>
                            {Number(item.active_production_logs || 0) > 0 && <Badge className="bg-amber-100 text-[10px] text-amber-700">Locked</Badge>}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400">Workflow: {item.workflow_step_count || 0} steps</div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex-1 overflow-hidden bg-white">
        {!selectedItem ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <Workflow size={52} className="mx-auto mb-4 text-slate-200" />
              <h3 className="font-medium text-slate-500">Select a Line Item</h3>
              <p className="mt-1 text-sm text-slate-400">Choose a work order item to define its process summary workflow.</p>
            </div>
          </div>
        ) : pageLoading ? (
          <div className="flex h-full items-center justify-center"><Loader2 size={28} className="animate-spin text-slate-400" /></div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-400">
                <span>{selectedItem.wo.wo_number}</span>
                <ChevronRight size={11} />
                <span className="font-medium text-slate-600">#{selectedItem.item.sr_no} {selectedItem.item.item_code}</span>
                {selectedItem.item.operation && <><ChevronRight size={11} /><span>{selectedItem.item.operation}</span></>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">Workflow Process Summary</h2>
                    {savedMsg && <span className="text-sm font-semibold text-green-600">{savedMsg}</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">Line item qty: <b>{fmtQty(selectedItem.item.qty)}</b> {selectedItem.item.unit || 'Nos'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {meta.is_locked && <Badge className="bg-amber-100 text-amber-700"><Lock size={12} className="mr-1" />Production started</Badge>}
                  <Button type="button" variant="outline" onClick={async () => { await fetchTemplates(); setShowTemplatePicker(true) }}>Apply Template</Button>
                  <Button onClick={saveWorkflow} disabled={saving || isReadOnly} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{saving ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : null}Save Workflow</Button>
                </div>
              </div>
              {meta.is_locked && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={16} className="mt-0.5" />
                    <div>
                      <p>This workflow is locked because production has already started for this work order item. Editing is disabled to protect scheduler rows, production history, and inventory-linked execution data.</p>
                    </div>
                  </div>
                </div>
              )}
              {error && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex flex-wrap gap-3">
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Process rows: <span className="font-semibold text-slate-900">{steps.length}</span></div>
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Line item qty: <span className="font-semibold text-slate-900">{fmtQty(selectedItem.item.qty)}</span> {selectedItem.item.unit || 'Nos'}</div>
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Active production rows: <span className="font-semibold text-amber-700">{meta.active_production_logs || 0}</span></div>
              </div>

              <div className="mt-5 rounded-xl bg-white p-6 shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">Workflow Process Summary</h3>
                  <p className="mt-1 text-xs text-slate-500">One row per process. Target, scheduled, and produced values come from workflow-level totals maintained in the database.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Seq</th>
                        <th className="px-4 py-3">Process</th>
                        <th className="px-4 py-3">Default Machine</th>
                        <th className="px-4 py-3 text-right">Target</th>
                        <th className="px-4 py-3 text-right">Scheduled</th>
                        <th className="px-4 py-3 text-right">Produced</th>
                        <th className="px-4 py-3 text-right">Available</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {steps.length === 0 ? (
                        <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-400">No workflow rows yet. Add a process below or apply a template.</td></tr>
                      ) : steps.map((step, index) => {
                        const selected = String(step.local_id) === String(selectedStepId)
                        return (
                          <Fragment key={step.local_id}>
                            <tr
                              key={`${step.local_id}-row`}
                              draggable={!isReadOnly}
                              onDragStart={() => setDraggingStepId(step.local_id)}
                              onDragEnd={() => setDraggingStepId(null)}
                              onDragOver={(e) => { if (!isReadOnly) e.preventDefault() }}
                              onDrop={() => { if (!isReadOnly && draggingStepId) reorderStep(draggingStepId, step.local_id); setDraggingStepId(null) }}
                              className={`border-t border-slate-100 ${selected ? 'bg-blue-50' : 'hover:bg-slate-50'} ${draggingStepId === step.local_id ? 'opacity-60' : ''}`}
                            >
                              <td className="px-4 py-3 font-semibold text-slate-600">
                                <div className="flex items-center gap-2">
                                  <GripVertical size={15} className={`text-slate-300 ${isReadOnly ? 'opacity-40' : 'cursor-grab'}`} />
                                  <span>{index + 1}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 cursor-pointer" onClick={() => pickStep(step.local_id)}>
                                <div className="font-medium text-slate-800">{step.process_name}</div>
                                <div className="text-xs text-slate-400">{step.process_code} {step.category ? `| ${step.category}` : ''}</div>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{step.assigned_machine_name ? `${step.assigned_machine_code ? `${step.assigned_machine_code} - ` : ''}${step.assigned_machine_name}` : '-'}</td>
                              <td className="px-4 py-3 text-right">{fmtQty(step.target_qty_snapshot || selectedItem.item.qty)}</td>
                              <td className="px-4 py-3 text-right text-blue-700">{fmtQty(step.scheduled_qty_total)}</td>
                              <td className="px-4 py-3 text-right text-green-700">{fmtQty(step.actual_done_qty)}</td>
                              <td className="px-4 py-3 text-right text-amber-700">{fmtQty(step.available_to_schedule_qty)}</td>
                              <td className="px-4 py-3">
                                <div className="flex justify-end gap-1">
                                  <Button type="button" size="sm" variant="outline" onClick={() => moveStep(step.local_id, 'up')} disabled={index === 0 || isReadOnly}>Up</Button>
                                  <Button type="button" size="sm" variant="outline" onClick={() => moveStep(step.local_id, 'down')} disabled={index === steps.length - 1 || isReadOnly}>Down</Button>
                                  <Button type="button" size="icon" variant="outline" className="text-red-600" onClick={() => removeStep(step.local_id)} disabled={isReadOnly}>
                                    <Trash2 size={14} />
                                  </Button>
                                </div>
                              </td>
                            </tr>

                            {selected && (
                              <tr key={`${step.local_id}-editor`} className="border-t border-slate-100 bg-slate-50/60">
                                <td colSpan={8} className="px-4 py-4">
                                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                      <div>
                                        <div className="text-xs font-mono text-slate-400">{step.process_code}</div>
                                        <h3 className="text-lg font-semibold text-slate-900">{step.process_name}</h3>
                                        <p className="mt-1 text-xs text-slate-500">Set the default machine, QC requirement, and planned execution time for this workflow step.</p>
                                      </div>
                                      <Badge className={step.requires_qc ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}>
                                        {step.requires_qc ? 'QC required' : 'QC optional'}
                                      </Badge>
                                    </div>

                                    <div className="mt-5 grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
                                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <div>
                                          <Label className="text-xs text-slate-600">Default Machine</Label>
                                          <div className="mt-1">
                                            <SearchablePicker
                                              key={step.local_id}
                                              items={machines}
                                              value={step.assigned_machine_id}
                                              placeholder="Search machine..."
                                              searchPlaceholder="Search machine"
                                              allowClear
                                              clearLabel="Clear machine"
                                              onSelect={(value, machine) => updateStep(step.local_id, {
                                                assigned_machine_id: value,
                                                assigned_machine_name: machine?.machine_name || '',
                                                assigned_machine_code: machine?.machine_code || ''
                                              })}
                                              getLabel={(machine) => `${machine.machine_code ? `${machine.machine_code} - ` : ''}${machine.machine_name}`}
                                              getSearchText={(machine) => `${machine.machine_code || ''} ${machine.machine_name || ''} ${machine.location || ''}`}
                                              getSubtext={(machine) => machine.location || machine.category || ''}
                                            />
                                          </div>
                                        </div>
                                        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                                          <div>
                                            <div className="text-xs uppercase tracking-wide text-slate-400">QC</div>
                                            <div className="text-sm font-medium text-slate-700">{step.requires_qc ? 'Enabled' : 'Not required'}</div>
                                          </div>
                                          <button type="button" onClick={() => updateStep(step.local_id, { requires_qc: !step.requires_qc })} disabled={isReadOnly} className={`relative h-6 w-11 rounded-full transition ${step.requires_qc ? 'bg-amber-500' : 'bg-slate-300'}`}>
                                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${step.requires_qc ? 'left-5' : 'left-0.5'}`} />
                                          </button>
                                        </div>
                                      </div>

                                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
                                        <div>
                                          <Label className="text-xs text-slate-600">Planned Time (mins)</Label>
                                          <p className="mt-1 text-xs text-slate-500">Auto-fills the end time when this step is scheduled. Operators can still override the end time in the Scheduler.</p>
                                          <Input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={step.estimated_time_minutes ?? ''}
                                            onChange={(e) => updateStep(step.local_id, { estimated_time_minutes: e.target.value === '' ? null : Number(e.target.value) })}
                                            disabled={isReadOnly}
                                            placeholder="100"
                                            className="mt-2 max-w-[180px]"
                                          />
                                        </div>
                                        <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                                          <div><div className="text-[11px] uppercase tracking-wide text-slate-400">Target</div><div className="mt-1 font-semibold text-slate-800">{fmtQty(step.target_qty_snapshot || selectedItem.item.qty)}</div></div>
                                          <div><div className="text-[11px] uppercase tracking-wide text-slate-400">Scheduled</div><div className="mt-1 font-semibold text-blue-700">{fmtQty(step.scheduled_qty_total)}</div></div>
                                          <div><div className="text-[11px] uppercase tracking-wide text-slate-400">Produced</div><div className="mt-1 font-semibold text-green-700">{fmtQty(step.actual_done_qty)}</div></div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <Layers3 size={16} className="text-slate-400" />
                  <h3 className="text-sm font-semibold text-slate-900">Append Process Row</h3>
                </div>
                <SearchablePicker
                  items={processes}
                  value=""
                  placeholder="Search and append a process to the workflow..."
                  searchPlaceholder="Search process"
                  clearOnSelect
                  onSelect={(_value, process) => process && addProcess(process)}
                  getLabel={(process) => `${process.process_code ? `${process.process_code} - ` : ''}${process.process_name}`}
                  getSearchText={(process) => `${process.process_code || ''} ${process.process_name || ''} ${process.category || ''}`}
                  getSubtext={(process) => `${process.category || 'Process'}${process.default_estimated_time_minutes ? ` | ${process.default_estimated_time_minutes} min` : ''}`}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {showTemplatePicker && (
        <div className="fixed inset-0 z-[70] bg-slate-900/30 p-6">
          <div className="mx-auto max-w-2xl rounded-3xl bg-white shadow-2xl">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-lg font-semibold text-slate-900">Apply Workflow Template</h3>
              <p className="mt-1 text-sm text-slate-500">Choose a template and decide whether to replace the current workflow rows or append to them.</p>
            </div>
            <div className="space-y-4 px-6 py-5">
              <div>
                <Label className="text-xs text-slate-600">Template</Label>
                <div className="mt-1">
                  <SearchablePicker
                    items={templates}
                    value={selectedTemplateId}
                    placeholder="Search template..."
                    searchPlaceholder="Search template"
                    onSelect={(value) => setSelectedTemplateId(value)}
                    getLabel={(template) => template.template_name}
                    getSearchText={(template) => `${template.template_name || ''} ${template.description || ''}`}
                    getSubtext={(template) => `${template.step_count || 0} steps`}
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs text-slate-600">Mode</Label>
                <div className="mt-1 flex gap-2">
                  <Button type="button" variant={templateMode === 'replace' ? 'default' : 'outline'} onClick={() => setTemplateMode('replace')}>Replace</Button>
                  <Button type="button" variant={templateMode === 'append' ? 'default' : 'outline'} onClick={() => setTemplateMode('append')}>Append</Button>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
              <Button type="button" variant="outline" onClick={() => setShowTemplatePicker(false)}>Cancel</Button>
              <Button type="button" onClick={applyTemplate} disabled={!selectedTemplateId} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Apply Template</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

