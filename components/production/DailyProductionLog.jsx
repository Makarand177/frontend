'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  History,
  Loader2,
  PlayCircle,
  Search
} from 'lucide-react'
import { buildApiUrl } from '@/lib/auth-url'
import { formatLocalDate, todayDateInput } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

const API = '/api'

const todayStr = () => todayDateInput()
const currentBrowserLogStamp = () => {
  const now = new Date()
  return {
    logDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    logTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  }
}
const daysAgoStr = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return formatLocalDate(d)
}
const fmtQty = (value) => {
  const num = Number(value || 0)
  return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, '')
}
const normalizeOperatorNames = (value) => {
  const rawList = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : []
  const seen = new Set()
  return rawList
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .filter((item) => {
      const key = item.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
const formatOperatorNames = (value) => normalizeOperatorNames(value).join(', ')
const firstOperatorNames = (...values) => {
  for (const value of values) {
    const names = normalizeOperatorNames(value)
    if (names.length) return names
  }
  return []
}
const normalizeLineItem = (item) => {
  const qty = Number(item?.qty || 0)
  const qtyDelivered = Number(item?.qty_delivered || 0)
  const producedQty = Number(item?.produced_qty || 0)
  const explicitRemaining = item?.remaining_qty

  return {
    ...item,
    qty,
    qty_delivered: qtyDelivered,
    produced_qty: producedQty,
    remaining_qty: explicitRemaining === null || explicitRemaining === undefined
      ? Math.max(0, qty - qtyDelivered - producedQty)
      : Number(explicitRemaining || 0),
    workflow_step_count: Number(item?.workflow_step_count || 0),
    active_schedule_count: Number(item?.active_schedule_count || 0)
  }
}
const clampQtyInput = (rawValue, maxQty) => {
  if (rawValue === '') return ''
  const parsed = Number(rawValue)
  if (!Number.isFinite(parsed)) return rawValue
  const safe = Math.max(0, Math.min(parsed, Number(maxQty || 0)))
  return String(safe)
}
const normalizeDateOnly = (value) => {
  if (!value) return ''
  const raw = String(value).trim()
  const directDateMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (directDateMatch) return raw
  const isoDateMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})T/)
  if (isoDateMatch) return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return raw
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
}
const formatDateTime = (value) => {
  if (!value) return '-'
  const normalized = String(value).trim().replace('T', ' ')
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/)
  if (!match) return normalized
  const [, year, month, day, hours, minutes] = match
  const hourNum = Number(hours)
  const hour12 = hourNum % 12 || 12
  return `${day}/${month}/${year} ${String(hour12).padStart(2, '0')}:${minutes} ${hourNum >= 12 ? 'PM' : 'AM'}`
}
const splitLocalDateTime = (value) => {
  if (!value) return { date: '', time: '' }
  const normalized = String(value).trim().replace(' ', 'T')
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!match) return { date: '', time: '' }
  return {
    date: `${match[1]}-${match[2]}-${match[3]}`,
    time: `${match[4]}:${match[5]}`
  }
}
const shiftLocalDateTimeByMinutes = (value, minuteDelta) => {
  const parts = splitLocalDateTime(value)
  if (!parts.date || !parts.time) return ''
  const parsed = new Date(`${parts.date}T${parts.time}`)
  if (Number.isNaN(parsed.getTime())) return `${parts.date}T${parts.time}`
  parsed.setMinutes(parsed.getMinutes() + Number(minuteDelta || 0), 0, 0)
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}T${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
}
const getScheduleDisplayEndValue = (value) => shiftLocalDateTimeByMinutes(value, -1) || String(value || '')
const combineLocalDateTime = (dateValue, timeValue) => {
  if (!dateValue || !timeValue) return ''
  return `${dateValue}T${timeValue}`
}
const getDurationMinutesFromWindow = (startValue, endValue) => {
  if (!startValue || !endValue) return 0
  const start = new Date(startValue)
  const end = new Date(endValue)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return 0
  return Math.round((end.getTime() - start.getTime()) / 60000)
}
const deriveShiftLabelsFromWindow = (startValue, endValue) => {
  if (!startValue || !endValue) return []
  const start = new Date(startValue)
  const end = new Date(endValue)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return []

  const touched = new Set()
  const dayStart = new Date(start)
  dayStart.setHours(0, 0, 0, 0)
  dayStart.setDate(dayStart.getDate() - 1)

  const cursor = new Date(dayStart)
  const shiftWindows = [
    { key: 'Morning', startMinute: 6 * 60, endMinute: 12 * 60 },
    { key: 'Afternoon', startMinute: 12 * 60, endMinute: 18 * 60 },
    { key: 'Night', startMinute: 18 * 60, endMinute: 24 * 60 },
    { key: 'Night', startMinute: 0, endMinute: 6 * 60 }
  ]

  while (cursor <= end) {
    shiftWindows.forEach((window) => {
      const segmentStart = new Date(cursor)
      segmentStart.setMinutes(window.startMinute, 0, 0)
      const segmentEnd = new Date(cursor)
      segmentEnd.setMinutes(window.endMinute, 0, 0)
      if (start < segmentEnd && end > segmentStart) touched.add(window.key)
    })
    cursor.setDate(cursor.getDate() + 1)
  }

  const ordered = ['Morning', 'Afternoon', 'Night'].filter((label) => touched.has(label))
  if (ordered.length === 1) {
    return ordered[0] === 'Night' ? ['Night'] : ['Day']
  }
  return ordered
}
const formatExecutionWindow = (startValue, endValue) => {
  if (!startValue || !endValue) return '-'
  return `${formatDateTime(startValue)} to ${formatDateTime(endValue)}`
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
  disabled = false,
  allowClear = false,
  clearLabel = 'Clear selection',
  shouldHideSelectedValue = null
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selectedItem = items.find((item) => String(item.id) === String(value))
  const hideSelectedValue = !!(selectedItem && shouldHideSelectedValue?.(selectedItem))
  const normalized = query.trim().toLowerCase()
  const filtered = normalized
    ? items.filter((item) => getSearchText(item).toLowerCase().includes(normalized)).slice(0, 25)
    : items.slice(0, 25)
  const selectedLabel = selectedItem && !hideSelectedValue ? getLabel(selectedItem) : ''
  const displayValue = open ? query : selectedLabel
  const inputPlaceholder = selectedLabel || placeholder

  return (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <Input
        disabled={disabled}
        value={displayValue}
        onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => {
          if (disabled) return
          setQuery(selectedLabel)
          setOpen(true)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={inputPlaceholder}
        className="pl-9 bg-white"
      />
      {open && !disabled && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2 text-[11px] uppercase tracking-wide text-slate-400">
            {searchPlaceholder}
          </div>
          <div className="max-h-56 overflow-y-auto">
            {allowClear && selectedItem && !hideSelectedValue && (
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
                onMouseDown={() => { onSelect(String(item.id), item); setQuery(getLabel(item)); setOpen(false) }}
                className="w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 last:border-b-0"
              >
                <div className="text-sm font-medium text-slate-800">{getLabel(item)}</div>
                {getSubtext && getSubtext(item) && <div className="mt-0.5 text-xs text-slate-400">{getSubtext(item)}</div>}
              </button>
            )) : <div className="px-3 py-3 text-sm text-slate-400">No matches found</div>}
          </div>
        </div>
      )}
    </div>
  )
}

function MultiOperatorPicker({ items, values, placeholder, searchPlaceholder, onAdd, onRemove, getLabel, getSearchText, getSubtext, disabled = false }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selectedValues = normalizeOperatorNames(values)
  const selectedSet = new Set(selectedValues.map((item) => item.toLowerCase()))
  const normalized = query.trim().toLowerCase()
  const filtered = items
    .filter((item) => !selectedSet.has(String(item.name || '').trim().toLowerCase()))
    .filter((item) => normalized ? getSearchText(item).toLowerCase().includes(normalized) : true)
    .slice(0, 25)

  return (
    <div className="relative">
      <div className={`flex min-h-12 w-full flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm transition ${disabled ? 'cursor-not-allowed opacity-70' : 'hover:border-slate-300'}`}>
        {selectedValues.map((operatorName) => (
          <div key={operatorName} className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800">
            <span>{operatorName}</span>
            {!disabled && (
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  onRemove(operatorName)
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs text-blue-700 shadow-sm hover:bg-blue-100"
              >
                x
              </button>
            )}
          </div>
        ))}
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute left-1 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder={selectedValues.length ? 'Add another operator...' : placeholder}
            disabled={disabled}
            className="h-9 w-full border-0 bg-transparent pl-7 pr-1 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>
      {open && !disabled && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2 text-[11px] uppercase tracking-wide text-slate-400">{searchPlaceholder}</div>
          <div className="max-h-64 overflow-y-auto">
            {filtered.length > 0 ? filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault()
                  onAdd(item.name)
                  setQuery('')
                  setOpen(true)
                }}
                className="w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 last:border-b-0"
              >
                <div className="text-sm font-medium text-slate-800">{getLabel(item)}</div>
                {getSubtext && getSubtext(item) && <div className="mt-0.5 text-xs text-slate-400">{getSubtext(item)}</div>}
              </button>
            )) : <div className="px-3 py-3 text-sm text-slate-400">No matches found</div>}
          </div>
        </div>
      )}
    </div>
  )
}

const formatDuration = (minutesValue) => {
  const totalMinutes = Number(minutesValue || 0)
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '-'
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h`
  return `${minutes}m`
}

const buildExecutionRowKey = (type, id) => `${type}:${id}`

const getExecutionStatusClass = (status) => {
  if (status === 'Completed') return 'bg-green-100 text-green-700'
  if (status === 'Partially Completed') return 'bg-amber-100 text-amber-700'
  if (status === 'Cancelled' || status === 'Voided') return 'bg-slate-100 text-slate-700'
  if (status === 'Unscheduled') return 'bg-violet-100 text-violet-700'
  return 'bg-blue-100 text-blue-700'
}

const buildDefaultForm = () => ({
  actual_start_date: '',
  actual_start_time: '',
  actual_end_date: '',
  actual_end_time: '',
  qty_produced: '',
  machine_id: 'none',
  operator_name: '',
  operator_names: [],
  notes: ''
})

const SHIFT_OPTIONS = ['Day', 'Morning', 'Afternoon', 'Night']

const AUDIT_SORT_DEFAULT = { key: 'when', direction: 'desc' }

function getAuditSortValue(entry, key) {
  if (key === 'when') {
    const dateOnly = normalizeDateOnly(entry.log_date || '')
    return new Date(`${dateOnly}T${String(entry.log_time || '00:00').slice(0, 5) || '00:00'}`).getTime() || 0
  }
  if (key === 'process') return `${entry.process_name || 'Line Item Production'} ${entry.process_code || 'DIRECT'}`.trim().toLowerCase()
  if (key === 'machine') return String(entry.machine_name || '').toLowerCase()
  if (key === 'operator') return String(entry.operator_name || '').toLowerCase()
  if (key === 'qty') return Number(entry.qty_produced || 0)
  if (key === 'time') return Number(entry.actual_duration_minutes || 0)
  if (key === 'status') return String(entry.entry_status || '').toLowerCase()
  return ''
}

function sortAuditEntries(entries, sortConfig) {
  const directionFactor = sortConfig.direction === 'asc' ? 1 : -1
  return [...entries].sort((a, b) => {
    const aValue = getAuditSortValue(a, sortConfig.key)
    const bValue = getAuditSortValue(b, sortConfig.key)

    if (typeof aValue === 'number' && typeof bValue === 'number') {
      if (aValue === bValue) return Number(b.id || 0) - Number(a.id || 0)
      return (aValue - bValue) * directionFactor
    }

    const comparison = String(aValue).localeCompare(String(bValue), undefined, { numeric: true, sensitivity: 'base' })
    if (comparison === 0) return Number(b.id || 0) - Number(a.id || 0)
    return comparison * directionFactor
  })
}

function buildExecutionRows(item, steps, schedules) {
  const scheduleRows = [...(schedules || [])]
    .sort((a, b) => {
      const aStart = new Date(a.scheduled_start_local || a.scheduled_start).getTime()
      const bStart = new Date(b.scheduled_start_local || b.scheduled_start).getTime()
      return aStart - bStart
    })
    .map((row) => {
      const plannedQty = Number(row.planned_qty || 0)
      const balanceQty = Math.max(0, Number(row.remaining_schedule_qty || 0))
      const loggedQty = Math.max(0, plannedQty - balanceQty)

      return {
        ...row,
        row_key: buildExecutionRowKey('schedule', row.id),
        row_type: 'schedule',
        planned_qty_display: plannedQty,
        produced_qty_display: loggedQty,
        balance_qty: balanceQty,
        machine_id: row.machine_id ? String(row.machine_id) : 'none',
        machine_name_display: row.machine_name || '-',
        operator_name_display: row.planned_operator_name || '-',
        is_read_only: ['Completed', 'Cancelled', 'Voided'].includes(row.status)
      }
    })

  const scheduledStepIds = new Set(scheduleRows.map((row) => Number(row.workflow_step_id)).filter(Boolean))
  const workflowDirectRows = (steps || [])
    .filter((step) => !scheduledStepIds.has(Number(step.id)))
    .map((step) => ({
      ...step,
      id: step.id,
      row_key: buildExecutionRowKey('workflow-direct', step.id),
      row_type: 'workflow_direct',
      workflow_step_id: step.id,
      process_name: step.process_name,
      process_code: step.process_code,
      planned_qty_display: Number(step.target_qty || step.target_qty_snapshot || 0),
      produced_qty_display: Number(step.produced_qty || 0),
      balance_qty: Math.max(0, Number(step.remaining_qty || 0)),
      machine_id: step.assigned_machine_id ? String(step.assigned_machine_id) : 'none',
      machine_name_display: step.assigned_machine_name || '-',
      operator_name_display: '-',
      status: Number(step.remaining_qty || 0) <= 0
        ? 'Completed'
        : Number(step.produced_qty || 0) > 0
          ? 'Partially Completed'
          : 'Unscheduled',
      is_read_only: Number(step.remaining_qty || 0) <= 0
    }))

  let combinedRows = []

  if (workflowDirectRows.length > 0) {
    combinedRows = [...scheduleRows, ...workflowDirectRows]
  } else if (scheduleRows.length > 0) {
    combinedRows = scheduleRows
  } else if (!item) {
    combinedRows = []
  } else {
    const targetQty = Math.max(0, Number(item.qty || 0) - Number(item.qty_delivered || 0))
    combinedRows = [{
    id: item.id,
    row_key: buildExecutionRowKey('line-direct', item.id),
    row_type: 'line_item_direct',
    workflow_step_id: null,
    process_name: 'Line Item Production',
    process_code: 'DIRECT',
    planned_qty_display: targetQty,
    produced_qty_display: Number(item.produced_qty || 0),
    balance_qty: Math.max(0, Number(item.remaining_qty || 0)),
    machine_id: 'none',
    machine_name_display: '-',
    operator_name_display: '-',
    status: Number(item.remaining_qty || 0) <= 0
      ? 'Completed'
      : Number(item.produced_qty || 0) > 0
        ? 'Partially Completed'
        : 'Ready',
    is_read_only: Number(item.remaining_qty || 0) <= 0
    }]
  }

  return combinedRows
    .map((row, index) => ({ ...row, display_order_index: index }))
    .sort((a, b) => {
      const aCompletedRank = a.status === 'Completed' ? 1 : 0
      const bCompletedRank = b.status === 'Completed' ? 1 : 0
      if (aCompletedRank !== bCompletedRank) return aCompletedRank - bCompletedRank
      return a.display_order_index - b.display_order_index
    })
}

function getPreferredExecutionRow(rows, preferredKey, viewMode) {
  return rows.find((row) => row.row_key === preferredKey)
    || rows.find((row) => viewMode === 'active' ? !row.is_read_only : true)
    || rows[0]
    || null
}

export default function DailyProductionLog() {
  const [viewMode, setViewMode] = useState('active')
  const [woSearch, setWoSearch] = useState('')
  const [wos, setWos] = useState([])
  const [woLoading, setWoLoading] = useState(true)
  const [expandedWO, setExpandedWO] = useState(null)
  const [lineItems, setLineItems] = useState({})
  const [selectedItem, setSelectedItem] = useState(null)
  const [steps, setSteps] = useState([])
  const [schedules, setSchedules] = useState([])
  const [selectedExecutionKey, setSelectedExecutionKey] = useState(null)
  const [history, setHistory] = useState([])
  const [machines, setMachines] = useState([])
  const [employees, setEmployees] = useState([])
  const [form, setForm] = useState(buildDefaultForm())
  const [panelLoading, setPanelLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [histStart, setHistStart] = useState(daysAgoStr(7))
  const [histEnd, setHistEnd] = useState(todayStr())
  const [histWO, setHistWO] = useState('')
  const [histError, setHistError] = useState('')
  const [histSearched, setHistSearched] = useState(false)
  const [auditSort, setAuditSort] = useState(AUDIT_SORT_DEFAULT)
  const actualWindowRef = useRef(null)
  const actualStartDateRef = useRef(null)
  const actualStartTimeRef = useRef(null)
  const actualEndDateRef = useRef(null)
  const actualEndTimeRef = useRef(null)

  const machineOptions = useMemo(() => [{ id: 'none', machine_name: 'No machine', machine_code: '' }, ...machines], [machines])
  const operatorOptions = useMemo(() => employees.map((employee) => ({ ...employee, id: employee.name })), [employees])
  const filteredWos = useMemo(() => {
    if (viewMode !== 'active' || !woSearch.trim()) return wos
    const q = woSearch.toLowerCase()
    return wos.filter((wo) => wo.wo_number.toLowerCase().includes(q) || wo.customer_name.toLowerCase().includes(q))
  }, [viewMode, woSearch, wos])
  const itemHistory = useMemo(() => sortAuditEntries(history, auditSort), [history, auditSort])
  const executionRows = useMemo(() => buildExecutionRows(selectedItem?.item || null, steps, schedules), [selectedItem, steps, schedules])
  const selectedExecutionRow = useMemo(() => executionRows.find((row) => row.row_key === selectedExecutionKey) || null, [executionRows, selectedExecutionKey])
  const selectedSchedule = selectedExecutionRow?.row_type === 'schedule' ? selectedExecutionRow : null
  const productionReadOnly = viewMode !== 'active' || !selectedExecutionRow || selectedExecutionRow.is_read_only
  const activeQtyLimit = Number(selectedExecutionRow?.balance_qty || 0)
  const actualStartAt = combineLocalDateTime(form.actual_start_date, form.actual_start_time)
  const actualEndAt = combineLocalDateTime(form.actual_end_date, form.actual_end_time)
  const selectedDurationTotal = getDurationMinutesFromWindow(actualStartAt, actualEndAt)
  const autoShiftLabels = deriveShiftLabelsFromWindow(actualStartAt, actualEndAt)
  const isCompletedExecution = selectedExecutionRow?.status === 'Completed'

  const summary = useMemo(() => ({
    rows: schedules.length,
    openRows: schedules.filter((row) => !['Completed', 'Cancelled', 'Voided'].includes(row.status)).length,
    completedRows: schedules.filter((row) => row.status === 'Completed').length,
    selectedBalance: activeQtyLimit
  }), [schedules, activeQtyLimit])

  useEffect(() => {
    fetchMachines()
    fetchEmployees()
  }, [])

  useEffect(() => {
    setSelectedItem(null)
    setExpandedWO(null)
    setLineItems({})
    setSteps([])
    setSchedules([])
    setHistory([])
    setSelectedExecutionKey(null)
    setHistSearched(false)
    setForm(buildDefaultForm())
    if (viewMode !== 'historic') fetchWOs()
  }, [viewMode])

  async function fetchWOs(overrides = {}) {
    try {
      setWoLoading(true)
      const url = new URL(buildApiUrl(`${API}/production-log/active-wos`), window.location.origin)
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

  async function fetchMachines() {
    try {
      const response = await fetch(`${API}/machines`)
      const data = await response.json()
      if (data.success) setMachines(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchEmployees() {
    try {
      const response = await fetch(`${API}/employees?status=Active`)
      const data = await response.json()
      if (data.success) setEmployees(data.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchLineItems(woId) {
    try {
      const response = await fetch(`${API}/production-log/line-items/${woId}`)
      const data = await response.json()
      if (data.success) {
        const nextItems = (data.data || []).map(normalizeLineItem)
        setLineItems((prev) => ({ ...prev, [woId]: nextItems }))
        return nextItems
      }
    } catch (err) {
      console.error(err)
    }
    return []
  }

  function applyExecutionRowToForm(row) {
    const nextForm = buildDefaultForm()
  const shouldPrefillScheduledWindow = row?.row_type === 'schedule' && Number(row.produced_qty_display || 0) <= 0
  if (shouldPrefillScheduledWindow) {
    const startParts = splitLocalDateTime(row.scheduled_start_local || row.scheduled_start)
    const endParts = splitLocalDateTime(getScheduleDisplayEndValue(row.scheduled_end_local || row.scheduled_end))
    nextForm.actual_start_date = startParts.date
    nextForm.actual_start_time = startParts.time
    nextForm.actual_end_date = endParts.date
    nextForm.actual_end_time = endParts.time
    }
    nextForm.machine_id = row?.row_type === 'schedule'
      ? (row.active_entry_machine_id ? String(row.active_entry_machine_id) : (row.machine_id ? String(row.machine_id) : 'none'))
      : (row?.machine_id ? String(row.machine_id) : 'none')
    const operatorNames = row?.row_type === 'schedule'
      ? firstOperatorNames(row.active_entry_operator_names, row.active_entry_operator_name, row.planned_operator_names, row.planned_operator_name)
      : firstOperatorNames(row?.planned_operator_names, row?.planned_operator_name)
    nextForm.operator_names = operatorNames
    nextForm.operator_name = formatOperatorNames(operatorNames)
    nextForm.notes = row?.row_type === 'schedule' ? (row.active_entry_notes || '') : ''
    setForm(nextForm)
    setFormError('')
  }

  async function fetchItemData(wo, rawItem, preferredExecutionKey = null) {
    try {
      setPanelLoading(true)
      const item = normalizeLineItem(rawItem)
      const modeParam = viewMode === 'completed' ? 'done' : viewMode === 'historic' ? 'history' : 'active'
      const [stepsRes, schedulesRes, historyRes] = await Promise.all([
        fetch(`${API}/production-log/steps/${item.id}`),
        fetch(`${API}/production-scheduler/schedules/${item.id}?mode=${modeParam}`),
        fetch(`${API}/production-log/history/${item.id}`)
      ])
      const [stepsData, schedulesData, historyData] = await Promise.all([stepsRes.json(), schedulesRes.json(), historyRes.json()])
      const nextSteps = stepsData.success ? (stepsData.data || []) : []
      const nextSchedules = schedulesData.success ? (schedulesData.data || []) : []
      const nextHistory = historyData.success ? (historyData.data || []) : []
      const nextRows = buildExecutionRows(item, nextSteps, nextSchedules)
      const nextSelected = getPreferredExecutionRow(nextRows, preferredExecutionKey, viewMode)

      setSelectedItem({ wo, item })
      setSteps(nextSteps)
      setSchedules(nextSchedules)
      setHistory(nextHistory)
      setSelectedExecutionKey(nextSelected?.row_key || null)
      if (nextSelected) applyExecutionRowToForm(nextSelected)
      else {
        setForm(buildDefaultForm())
        setFormError('')
      }
    } finally {
      setPanelLoading(false)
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

  function selectExecutionRow(row) {
    setSelectedExecutionKey(row.row_key)
    applyExecutionRowToForm(row)
  }

  function handleActualQtyChange(nextValue) {
    setForm((prev) => ({ ...prev, qty_produced: clampQtyInput(nextValue, activeQtyLimit) }))
  }

  function updateActualWindow(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function buildOverlapConfirmMessage(conflicts = []) {
    const previewLines = conflicts.slice(0, 3).map((conflict) => {
      const machineLabel = conflict.machine_code
        ? `${conflict.machine_code} - ${conflict.machine_name || 'Machine'}`
        : (conflict.machine_name || 'Selected machine')
      return `${conflict.wo_number} / #${conflict.sr_no} / ${conflict.process_name} / ${formatExecutionWindow(conflict.actual_start_local, conflict.actual_end_local)} / ${machineLabel}`
    })
    const extraCount = Math.max(0, conflicts.length - previewLines.length)
    return [
      'The same machine already has production logged in an overlapping time window.',
      '',
      ...previewLines,
      ...(extraCount > 0 ? [`and ${extraCount} more conflict(s)`] : []),
      '',
      'Press OK to save anyway, or Cancel to change the time.'
    ].join('\n')
  }

  function buildOperatorOverlapConfirmMessage(conflicts = []) {
    const previewLines = conflicts.slice(0, 4).map((conflict) => {
      const machineLabel = conflict.machine_code
        ? `${conflict.machine_code} - ${conflict.machine_name || 'Machine'}`
        : (conflict.machine_name || 'Machine')
      return `${conflict.operator_name} / ${conflict.wo_number} / #${conflict.sr_no} / ${conflict.process_name} / ${formatExecutionWindow(conflict.actual_start_local, conflict.actual_end_local)} / ${machineLabel}`
    })
    const extraCount = Math.max(0, conflicts.length - previewLines.length)
    return [
      'Selected operator(s) are already logged in another production entry during the same time window.',
      '',
      ...previewLines,
      ...(extraCount > 0 ? [`and ${extraCount} more conflict(s)`] : []),
      '',
      'Press OK to save anyway, or Cancel to change the operators/time.'
    ].join('\n')
  }

  function addOperator(operatorName) {
    const nextNames = normalizeOperatorNames([...(form.operator_names || []), operatorName])
    setForm((prev) => ({ ...prev, operator_names: nextNames, operator_name: formatOperatorNames(nextNames) }))
    setFormError('')
  }

  function removeOperator(operatorName) {
    const nextNames = normalizeOperatorNames((form.operator_names || []).filter((item) => item !== operatorName))
    setForm((prev) => ({ ...prev, operator_names: nextNames, operator_name: formatOperatorNames(nextNames) }))
  }

  function focusActualWindow(preferredField = 'start_date') {
    const refs = {
      start_date: actualStartDateRef,
      start_time: actualStartTimeRef,
      end_date: actualEndDateRef,
      end_time: actualEndTimeRef
    }
    actualWindowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => refs[preferredField]?.current?.focus(), 250)
  }

  async function saveProduction(allowOverlapOrEvent = false, overrideOperatorOverlap = false) {
    const allowOverlap = typeof allowOverlapOrEvent === 'boolean' ? allowOverlapOrEvent : false
    if (!selectedItem || !selectedExecutionRow) return
    const qty = parseFloat(form.qty_produced || 0)
    if (!qty || qty <= 0) {
      setFormError('Enter a valid actual quantity')
      return
    }
    if (qty > activeQtyLimit) {
      setFormError(`Only ${fmtQty(activeQtyLimit)} quantity can be logged right now`)
      return
    }
    if (!form.actual_start_date || !form.actual_start_time || !form.actual_end_date || !form.actual_end_time) {
      setFormError('Enter actual start date/time and end date/time')
      if (!form.actual_start_date) focusActualWindow('start_date')
      else if (!form.actual_start_time) focusActualWindow('start_time')
      else if (!form.actual_end_date) focusActualWindow('end_date')
      else focusActualWindow('end_time')
      return
    }
    if (selectedDurationTotal <= 0) {
      setFormError('Actual end date/time must be later than actual start date/time')
      focusActualWindow('end_date')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const browserLogStamp = currentBrowserLogStamp()
      const operatorNames = normalizeOperatorNames(form.operator_names || form.operator_name || '')
      const response = await fetch(`${API}/production-log/entry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_order_id: selectedItem.wo.id,
          wo_item_id: selectedItem.item.id,
          workflow_step_id: selectedExecutionRow.workflow_step_id || null,
          schedule_id: selectedSchedule?.id || null,
          log_date: browserLogStamp.logDate,
          log_time: browserLogStamp.logTime,
          qty_produced: qty,
          actual_start_at: actualStartAt,
          actual_end_at: actualEndAt,
          allow_overlap: allowOverlap,
          machine_id: form.machine_id !== 'none' ? Number(form.machine_id) : null,
          operator_name: formatOperatorNames(operatorNames) || null,
          operator_names: operatorNames,
          override_operator_overlap: overrideOperatorOverlap,
          notes: form.notes || null
        })
      })
      const data = await response.json()
      if (!data.success) {
        if (response.status === 409 && data.error_code === 'MACHINE_TIME_OVERLAP' && !allowOverlap) {
          const shouldContinue = await confirm({
            title: 'Machine time overlap',
            message: buildOverlapConfirmMessage(data.conflicts || []),
            danger: false,
            confirmText: 'Continue anyway',
            cancelText: 'Cancel'
          })
          if (shouldContinue) {
            setSaving(false)
            return saveProduction(true, overrideOperatorOverlap)
          }
        }
        if (data.confirm_required && data.error_code === 'OPERATOR_TIME_OVERLAP' && !overrideOperatorOverlap) {
          const shouldContinue = await confirm({
            title: 'Operator time overlap',
            message: buildOperatorOverlapConfirmMessage(data.operator_conflicts || []),
            danger: false,
            confirmText: 'Continue anyway',
            cancelText: 'Cancel'
          })
          if (shouldContinue) {
            setSaving(false)
            return saveProduction(allowOverlap, true)
          }
        }
        setFormError(data.error || 'Unable to save production')
        return
      }
      setSavedMsg('Production saved')
      setTimeout(() => setSavedMsg(''), 2500)
      const preferredExecutionKey = selectedExecutionRow.row_key
      const refreshedItems = await fetchLineItems(selectedItem.wo.id)
      const refreshedItem = refreshedItems.find((item) => Number(item.id) === Number(selectedItem.item.id)) || selectedItem.item
      if (viewMode === 'active' && selectedExecutionRow.row_type === 'line_item_direct' && Number(refreshedItem.remaining_qty || 0) <= 0) {
        setSelectedItem(null)
        setSteps([])
        setSchedules([])
        setHistory([])
        setSelectedExecutionKey(null)
        setForm(buildDefaultForm())
      } else {
        await fetchItemData(selectedItem.wo, refreshedItem, preferredExecutionKey)
      }
    } catch (err) {
      console.error(err)
      setFormError('Network error while saving production')
    } finally {
      setSaving(false)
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

  function toggleAuditSort(key) {
    setAuditSort((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { key, direction: key === 'when' ? 'desc' : 'asc' }
    })
  }

  function getAuditSortIndicator(key) {
    if (auditSort.key !== key) return <ArrowUpDown size={12} className="text-slate-400" />
    return (
      <span className="text-[10px] font-semibold text-slate-600">
        {auditSort.direction === 'asc' ? '^' : 'v'}
      </span>
    )
  }

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 56px)', overflow: 'hidden' }}>
      <div style={{ width: 320, flexShrink: 0, borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <div className="space-y-2 border-b border-slate-200 bg-white p-3">
          <h2 className="text-sm font-semibold text-slate-800">Daily Production Log</h2>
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
                    <div className="text-xs text-slate-400">{wo.total_items || 0} item(s)</div>
                  </div>
                </button>
                {expanded && (
                  <div className="border-t border-slate-100 bg-white">
                    <div className="ml-6 border-l border-slate-200/80 bg-white">
                      {items.length === 0 ? <p className="px-4 py-2 text-xs text-slate-400">Loading...</p> : items
                        .filter((item) => {
                          if (viewMode === 'active') return Number(item.remaining_qty || 0) > 0 || Number(item.active_schedule_count || 0) > 0
                          if (viewMode === 'completed') return Number(item.remaining_qty || 0) <= 0
                          return true
                        })
                        .map((item) => {
                        const selected = Number(selectedItem?.item?.id) === Number(item.id)
                          return (
                            <button key={item.id} type="button" onClick={() => fetchItemData(wo, item)} className={`w-full border-b border-slate-50 py-2.5 pl-6 pr-3 text-left transition-colors last:border-b-0 ${selected ? 'border-l-2 border-l-blue-500 bg-blue-50' : 'hover:bg-slate-50'}`}>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-slate-700">#{item.sr_no} {item.item_code}</span>
                                {Number(item.active_schedule_count || 0) > 0 && <Badge className="bg-blue-100 text-[10px] text-blue-700">Scheduled</Badge>}
                              </div>
                            </button>
                          )
                        })}
                    </div>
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
              <PlayCircle size={52} className="mx-auto mb-4 text-slate-200" />
              <h3 className="font-medium text-slate-500">Select a Work Order Line Item</h3>
              <p className="mt-1 text-sm text-slate-400">Production execution supports schedule rows, unscheduled workflow-step rows, and direct line-item production where no workflow exists.</p>
            </div>
          </div>
        ) : panelLoading ? (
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
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">Schedule Execution</h2>
                {savedMsg && <span className="text-sm font-semibold text-green-600">{savedMsg}</span>}
              </div>
              {formError && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex flex-wrap gap-3">
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Schedule rows: <span className="font-semibold text-slate-900">{summary.rows}</span></div>
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Open rows: <span className="font-semibold text-blue-700">{summary.openRows}</span></div>
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Completed rows: <span className="font-semibold text-green-700">{summary.completedRows}</span></div>
                <div className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">Selected balance: <span className="font-semibold text-amber-700">{fmtQty(summary.selectedBalance)}</span></div>
              </div>

              <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_380px]">
                <div className="rounded-xl bg-white p-6 shadow-sm">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h3 className="text-sm font-semibold text-slate-900">Scheduled Execution Rows</h3>
                    <p className="mt-1 text-xs text-slate-500">This list now includes real schedules plus direct production rows wherever scheduling does not yet exist.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Process</th>
                          <th className="px-4 py-3">Window</th>
                          <th className="px-4 py-3">Machine</th>
                          <th className="px-4 py-3">Operators</th>
                          <th className="px-4 py-3 text-right">Planned</th>
                          <th className="px-4 py-3 text-right">Produced</th>
                          <th className="px-4 py-3 text-right">Balance</th>
                          <th className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {executionRows.length === 0 ? (
                          <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-400">No production rows found for this line item in the current view.</td></tr>
                        ) : executionRows.map((row) => {
                          const selected = row.row_key === selectedExecutionKey
                          const rowToneClass = selected
                            ? 'bg-sky-100 shadow-[inset_0_0_0_1px_rgba(59,130,246,0.35)]'
                            : row.status === 'Completed'
                              ? 'bg-emerald-50 hover:bg-emerald-50'
                              : 'hover:bg-slate-50'
                          const windowLabel = row.row_type === 'schedule'
                            ? `${formatDateTime(row.scheduled_start_local || row.scheduled_start)} to ${formatDateTime(getScheduleDisplayEndValue(row.scheduled_end_local || row.scheduled_end))}`
                            : '-'
                          return (
                            <tr key={row.row_key} onClick={() => selectExecutionRow(row)} className={`cursor-pointer border-t border-slate-100 transition-colors ${rowToneClass}`}>
                              <td className="px-4 py-3"><div className="font-medium text-slate-800">{row.process_name}</div><div className="text-xs text-slate-400">{row.process_code || '-'}</div></td>
                              <td className="px-4 py-3 text-xs text-slate-600">{windowLabel}</td>
                              <td className="px-4 py-3 text-slate-600">{row.machine_name_display}</td>
                              <td className="px-4 py-3 text-slate-600">{row.operator_name_display}</td>
                              <td className="px-4 py-3 text-right text-blue-700">{fmtQty(row.planned_qty_display)}</td>
                              <td className="px-4 py-3 text-right text-green-700">{fmtQty(row.produced_qty_display)}</td>
                              <td className="px-4 py-3 text-right text-amber-700">{fmtQty(row.balance_qty)}</td>
                              <td className="px-4 py-3"><Badge className={getExecutionStatusClass(row.status)}>{row.status}</Badge></td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className={`rounded-2xl border p-5 shadow-sm ${isCompletedExecution ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
                  {selectedExecutionRow ? (
                    <>
                      <div className="mb-4">
                        <div className="text-xs font-mono text-slate-400">{selectedExecutionRow.process_code || 'DIRECT'}</div>
                        <h3 className="text-lg font-semibold text-slate-900">{selectedExecutionRow.process_name || 'Production'}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {selectedExecutionRow.row_type === 'schedule'
                            ? 'Each save creates a new production batch entry for this scheduled row while schedule and workflow totals update automatically.'
                            : selectedExecutionRow.row_type === 'workflow_direct'
                              ? 'This workflow step has no schedule row yet. Production will be logged directly against the process balance.'
                              : 'This line item has no workflow or schedule rows. Production will be logged directly against the line item quantity.'}
                        </p>
                        {productionReadOnly && (
                          <div className={`mt-3 rounded-xl border px-3 py-2 text-xs ${isCompletedExecution ? 'border-emerald-300 bg-emerald-100 text-emerald-900' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                            {viewMode !== 'active'
                              ? 'This view is read-only.'
                              : 'This production row is finalized or has no remaining balance to log.'}
                          </div>
                        )}
                      </div>
                      <div className="space-y-4">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                          Entry timestamp is captured automatically from the browser/system time when you save this production row.
                        </div>
                        <div ref={actualWindowRef} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                          <div className="grid grid-cols-2 gap-3">
                            <div><Label className="text-xs text-slate-600">Start Date</Label><Input ref={actualStartDateRef} disabled={productionReadOnly} type="date" value={form.actual_start_date} onChange={(e) => updateActualWindow('actual_start_date', e.target.value)} className="mt-1" /></div>
                            <div><Label className="text-xs text-slate-600">Start Time</Label><Input ref={actualStartTimeRef} disabled={productionReadOnly} type="time" value={form.actual_start_time} onChange={(e) => updateActualWindow('actual_start_time', e.target.value)} className="mt-1" /></div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><Label className="text-xs text-slate-600">End Date</Label><Input ref={actualEndDateRef} disabled={productionReadOnly} type="date" value={form.actual_end_date} onChange={(e) => updateActualWindow('actual_end_date', e.target.value)} className="mt-1" /></div>
                            <div><Label className="text-xs text-slate-600">End Time</Label><Input ref={actualEndTimeRef} disabled={productionReadOnly} type="time" value={form.actual_end_time} onChange={(e) => updateActualWindow('actual_end_time', e.target.value)} className="mt-1" /></div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-600">Auto Shift</Label>
                            <div className="mt-1 flex flex-wrap gap-2">
                              {SHIFT_OPTIONS.map((shift) => {
                                const active = autoShiftLabels.includes(shift)
                                return (
                                  <div key={shift} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${active ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-400'}`}>
                                    {shift}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                        <div>
                          <Label className="text-xs text-slate-600">Actual Qty</Label>
                          {productionReadOnly && activeQtyLimit <= 0 ? (
                            <div className={`mt-1 rounded-xl border px-3 py-2.5 text-sm ${isCompletedExecution ? 'border-emerald-300 bg-emerald-100 text-emerald-900' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                              No remaining quantity to log
                            </div>
                          ) : (
                            <Input disabled={productionReadOnly} type="number" min="0" max={activeQtyLimit} step="0.001" value={form.qty_produced} onChange={(e) => handleActualQtyChange(e.target.value)} placeholder={`max ${fmtQty(activeQtyLimit)}`} className="mt-1" />
                          )}
                        </div>
                        <div className={`rounded-xl border px-3 py-2 text-xs ${isCompletedExecution ? 'border-emerald-300 bg-emerald-100 text-emerald-900' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>Actual consumed time: <span className="font-semibold text-slate-900">{formatDuration(selectedDurationTotal)}</span></div>
                        <div>
                          <Label className="text-xs text-slate-600">Actual Machine</Label>
                          <div className="mt-1">
                            <SearchablePicker
                              items={machineOptions}
                              value={form.machine_id}
                              placeholder="No machine selected"
                              searchPlaceholder="Search machine"
                              disabled={productionReadOnly}
                              allowClear
                              clearLabel="Use no machine"
                              shouldHideSelectedValue={(machine) => String(machine.id) === 'none'}
                              onSelect={(value) => setForm((prev) => ({ ...prev, machine_id: value || 'none' }))}
                              getLabel={(machine) => machine.id === 'none' ? 'No machine' : `${machine.machine_code ? `${machine.machine_code} - ` : ''}${machine.machine_name}`}
                              getSearchText={(machine) => `${machine.machine_code || ''} ${machine.machine_name || ''} ${machine.location || ''}`}
                              getSubtext={(machine) => machine.location || machine.category || ''}
                            />
                          </div>
                        </div>
                        <div>
                          <Label className="text-xs text-slate-600">Actual Operators</Label>
                          <div className="mt-1">
                            <MultiOperatorPicker
                              items={operatorOptions}
                              values={form.operator_names}
                              placeholder="Search operator..."
                              searchPlaceholder="Search operator"
                              onAdd={addOperator}
                              onRemove={removeOperator}
                              getLabel={(employee) => employee.name}
                              getSearchText={(employee) => `${employee.employee_code || ''} ${employee.name || ''}`}
                              getSubtext={(employee) => employee.employee_code || employee.department || ''}
                              disabled={productionReadOnly}
                            />
                          </div>
                          <div className="mt-2 text-xs text-slate-500">You can assign multiple operators. If the same operator is already logged in another production row for the same time, you will get a save warning before continuing.</div>
                        </div>
                        <div><Label className="text-xs text-slate-600">Notes</Label><Textarea disabled={productionReadOnly} value={form.notes} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} rows={3} className="mt-1" /></div>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <Button onClick={() => saveProduction()} disabled={saving || productionReadOnly} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                          {saving ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <CheckCircle2 size={14} className="mr-1.5" />}
                          {saving ? 'Saving...' : 'Save Production'}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full items-center justify-center text-center text-sm text-slate-400">
                      Choose an execution row to record actual production.
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-white p-6 shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">Production Entry Audit</h3>
                  <p className="mt-1 text-xs text-slate-500">Every saved production batch creates its own audit row, so partial completions like 70, 20, and 10 remain visible separately.</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                        <th className="px-4 py-3">
                          <button type="button" onClick={() => toggleAuditSort('when')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>When</span>{getAuditSortIndicator('when')}
                          </button>
                        </th>
                        <th className="px-4 py-3">
                          <button type="button" onClick={() => toggleAuditSort('process')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>Process</span>{getAuditSortIndicator('process')}
                          </button>
                        </th>
                        <th className="px-4 py-3">
                          <button type="button" onClick={() => toggleAuditSort('machine')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>Machine</span>{getAuditSortIndicator('machine')}
                          </button>
                        </th>
                        <th className="px-4 py-3">
                          <button type="button" onClick={() => toggleAuditSort('operator')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>Operators</span>{getAuditSortIndicator('operator')}
                          </button>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <button type="button" onClick={() => toggleAuditSort('qty')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>Qty</span>{getAuditSortIndicator('qty')}
                          </button>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <button type="button" onClick={() => toggleAuditSort('time')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>Time</span>{getAuditSortIndicator('time')}
                          </button>
                        </th>
                        <th className="px-4 py-3">
                          <button type="button" onClick={() => toggleAuditSort('status')} className="inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-slate-700">
                            <span>Status</span>{getAuditSortIndicator('status')}
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {itemHistory.length === 0 ? (
                        <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-400">No production entry history yet for this line item.</td></tr>
                      ) : itemHistory.map((entry) => (
                        <tr key={entry.id} className="border-t border-slate-100">
                          <td className="px-4 py-3 text-slate-600">{formatDateTime(`${normalizeDateOnly(entry.log_date)} ${String(entry.log_time || '00:00').slice(0, 5)}`)}</td>
                          <td className="px-4 py-3"><div className="font-medium text-slate-800">{entry.process_name || 'Line Item Production'}</div><div className="text-xs text-slate-400">{entry.process_code || 'DIRECT'}</div></td>
                          <td className="px-4 py-3 text-slate-600">{entry.machine_name || '-'}</td>
                          <td className="px-4 py-3 text-slate-600">{formatOperatorNames(entry.operator_names || entry.operator_name || '') || '-'}</td>
                          <td className="px-4 py-3 text-right">{fmtQty(entry.qty_produced)}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{formatDuration(entry.actual_duration_minutes)}</td>
                          <td className="px-4 py-3"><Badge className={entry.entry_status === 'Voided' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'}>{entry.entry_status}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

