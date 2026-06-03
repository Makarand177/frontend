'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AlertCircle, CalendarClock, ChevronDown, ChevronRight, History, ListChecks, Loader2, Lock, Menu, Pencil, Search, XCircle, Zap } from 'lucide-react'
import { buildApiUrl } from '@/lib/auth-url'
import { formatLocalDate, todayDateInput } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

const API = '/api'
const HOURS_IN_DAY = 24
const MINUTES_PER_HOUR = 60
const MINUTES_IN_DAY = HOURS_IN_DAY * MINUTES_PER_HOUR
const MACHINE_UNAVAILABLE_STATUSES = new Set(['Breakdown', 'Under Maintenance'])
const todayStr = () => todayDateInput()
const daysAgoStr = (days) => { const d = new Date(); d.setDate(d.getDate() - days); return formatLocalDate(d) }
const fmtQty = (value) => { const num = Number(value || 0); return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, '') }
const clampQtyInput = (rawValue, maxQty) => { if (rawValue === '') return ''; const parsed = Number(rawValue); if (!Number.isFinite(parsed)) return rawValue; return String(Math.max(0, Math.min(parsed, Number(maxQty || 0)))) }
const buildDefaultDowntimeForm = (overrides = {}) => ({ downtime_start: '', downtime_end: '', reason: '', ...overrides })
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
const buildDefaultForm = (overrides = {}) => ({ editing_schedule_id: null, start_datetime: '', end_datetime: '', planned_qty: '', machine_id: '', planned_operator_name: '', planned_operator_names: [], notes: '', ...overrides })
function getMachineAvailability(machine) {
  if (!machine) return { unavailable: false, label: '', message: '' }

  const machineLabel = [machine.machine_code, machine.machine_name].filter(Boolean).join(' - ') || 'Selected machine'
  if (machine.is_active === false) {
    return {
      unavailable: true,
      label: 'Inactive',
      message: `${machineLabel} is inactive. Scheduling is blocked until this machine is active again.`
    }
  }

  const status = String(machine.machine_status || '').trim()
  if (MACHINE_UNAVAILABLE_STATUSES.has(status)) {
    return {
      unavailable: true,
      label: status,
      message: `${machineLabel} is ${status.toLowerCase()}. New scheduling is blocked. Use Shift Future Schedules if existing jobs need to move.`
    }
  }

  return { unavailable: false, label: status || 'Available', message: '' }
}

function getMachineStatusChipClass(machine) {
  const status = String(machine?.machine_status || '').trim()
  if (machine?.is_active === false) return 'bg-slate-200 text-slate-700'
  if (status === 'Breakdown') return 'bg-red-100 text-red-700'
  if (status === 'Under Maintenance') return 'bg-amber-100 text-amber-800'
  if (status === 'In-Production') return 'bg-blue-100 text-blue-700'
  return 'bg-emerald-100 text-emerald-700'
}
const buildOperatorOverlapPrompt = (conflicts = []) => {
  const lines = conflicts.slice(0, 6).map((conflict) => `- ${conflict.operator_name} is already assigned to ${conflict.wo_number} / ${conflict.item_code} / ${conflict.process_name} on ${conflict.machine_name} from ${conflict.scheduled_start_local_text} to ${conflict.effective_end_local_text}.`)
  const extra = conflicts.length > 6 ? `\n- and ${conflicts.length - 6} more overlap(s)` : ''
  return `Selected operator(s) are already booked for the same time.\n\n${lines.join('\n')}${extra}\n\nDo you still want to save this schedule with operator overlap?`
}
const formatHourLabel = (hour) => {
  const normalized = ((Math.max(0, Number(hour) || 0) % 24) + 24) % 24
  return `${normalized % 12 || 12} ${normalized >= 12 ? 'PM' : 'AM'}`
}

function toLocalInputValue(value) {
  if (!value) return ''
  const raw = String(value).trim()
  const directMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (directMatch && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw)) {
    const [, year, month, day, hours, minutes] = directMatch
    return `${year}-${month}-${day}T${hours}:${minutes}`
  }
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return ''
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}T${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
}

function formatDateTime(value) {
  if (!value) return '-'
  const normalizedInput = toLocalInputValue(value)
  const normalized = (normalizedInput || String(value).trim()).replace('T', ' ')
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/)
  if (!match) return normalized
  const [, year, month, day, hours, minutes] = match
  const hourNum = Number(hours)
  return `${day}/${month}/${year} ${String(hourNum % 12 || 12).padStart(2, '0')}:${minutes} ${hourNum >= 12 ? 'PM' : 'AM'}`
}

function buildLocalDateTime(dateStr, hour) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setHours(hour, 0, 0, 0)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function buildLocalDateTimeFromMinutes(dateStr, totalMinutes) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setMinutes(Number(totalMinutes) || 0, 0, 0)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function shiftLocalDateTimeByMinutes(value, minuteDelta) {
  const localValue = toLocalInputValue(value)
  if (!localValue) return ''
  const parsed = new Date(localValue)
  if (Number.isNaN(parsed.getTime())) return localValue
  parsed.setMinutes(parsed.getMinutes() + Number(minuteDelta || 0), 0, 0)
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}T${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
}

function getScheduleDisplayEndValue(value) {
  return shiftLocalDateTimeByMinutes(value, -1) || toLocalInputValue(value) || String(value || '')
}

function getSelectedRangeForDate(startDateTime, endDateTime, dateStr) {
  const startValue = toLocalInputValue(startDateTime)
  const endValue = toLocalInputValue(endDateTime)
  if (!startValue || !endValue || !dateStr) return null
  const start = new Date(startValue)
  const end = new Date(endValue)
  const dayStart = new Date(`${dateStr}T00:00:00`)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)
  const rangeStart = start < dayStart ? dayStart : start
  const rangeEnd = end > dayEnd ? dayEnd : end
  if (rangeStart >= rangeEnd) return null
  const startMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeStart - dayStart) / 60000)))
  const endMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeEnd - dayStart) / 60000)))
  return {
    startMinute,
    endMinute
  }
}

function hourOverlapsSchedule(row, dateStr, hour) {
  const slotStart = new Date(buildLocalDateTime(dateStr, hour))
  const slotEnd = new Date(buildLocalDateTime(dateStr, hour + 1))
  const rowStart = new Date(toLocalInputValue(row.scheduled_start_local || row.scheduled_start))
  const rowEnd = new Date(toLocalInputValue(row.effective_end_local || row.scheduled_end_local || row.scheduled_end))
  if (Number.isNaN(rowStart.getTime()) || Number.isNaN(rowEnd.getTime())) return false
  return rowStart < slotEnd && rowEnd > slotStart
}

function buildBusyMinuteMap(rows, dateStr) {
  const map = Array.from({ length: 1440 }, () => false)
  rows.forEach((row) => {
    const startValue = toLocalInputValue(row.scheduled_start_local || row.scheduled_start)
    const endValue = toLocalInputValue(row.effective_end_local || row.scheduled_end_local || row.scheduled_end)
    if (!startValue || !endValue) return
    const start = new Date(startValue)
    const end = new Date(endValue)
    const dayStart = new Date(`${dateStr}T00:00:00`)
    const dayEnd = new Date(dayStart)
    dayEnd.setDate(dayEnd.getDate() + 1)
    const rangeStart = start < dayStart ? dayStart : start
    const rangeEnd = end > dayEnd ? dayEnd : end
    if (rangeStart >= rangeEnd) return
    const startMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeStart - dayStart) / 60000)))
    const endMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeEnd - dayStart) / 60000)))
    for (let minute = startMinute; minute < Math.min(endMinute, 1440); minute += 1) {
      map[minute] = true
    }
  })
  return map
}

function buildDowntimeMinuteMap(rows, dateStr) {
  const map = Array.from({ length: 1440 }, () => false)
  rows.forEach((row) => {
    const startValue = toLocalInputValue(row.downtime_start_local || row.downtime_start)
    const endValue = toLocalInputValue(row.downtime_end_local || row.downtime_end)
    if (!startValue || !endValue) return
    const start = new Date(startValue)
    const end = new Date(endValue)
    const dayStart = new Date(`${dateStr}T00:00:00`)
    const dayEnd = new Date(dayStart)
    dayEnd.setDate(dayEnd.getDate() + 1)
    const rangeStart = start < dayStart ? dayStart : start
    const rangeEnd = end > dayEnd ? dayEnd : end
    if (rangeStart >= rangeEnd) return
    const startMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeStart - dayStart) / 60000)))
    const endMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeEnd - dayStart) / 60000)))
    for (let minute = startMinute; minute < Math.min(endMinute, 1440); minute += 1) {
      map[minute] = true
    }
  })
  return map
}

function getFreeSegmentsForHour(hour, busyMinuteMap) {
  const segments = []
  const hourStart = hour * 60
  const hourEnd = hourStart + 60
  let cursor = hourStart
  while (cursor < hourEnd) {
    while (cursor < hourEnd && busyMinuteMap[cursor]) cursor += 1
    if (cursor >= hourEnd) break
    const segmentStart = cursor
    while (cursor < hourEnd && !busyMinuteMap[cursor]) cursor += 1
    segments.push({ startMinute: segmentStart, endMinute: cursor })
  }
  return segments
}

function getContainingFreeSegment(hour, minuteOfDay, busyMinuteMap) {
  return getFreeSegmentsForHour(hour, busyMinuteMap).find((segment) => minuteOfDay >= segment.startMinute && minuteOfDay < segment.endMinute) || null
}

function getClickedFreeSegment(hour, event, busyMinuteMap) {
  const freeSegments = getFreeSegmentsForHour(hour, busyMinuteMap)
  if (!freeSegments.length) return null
  const rect = event.currentTarget.getBoundingClientRect()
  const relativeX = Math.max(0, Math.min(event.clientX - rect.left, rect.width))
  const clickedMinute = (hour * 60) + Math.min(59, Math.floor((relativeX / Math.max(rect.width, 1)) * 60))
  return getContainingFreeSegment(hour, clickedMinute, busyMinuteMap)
}

function buildHourVisualSegments(hour, busyMinuteMap, downtimeMinuteMap, selectedRange) {
  const hourStart = hour * 60
  const hourEnd = hourStart + 60
  const segments = []
  let segmentStart = hourStart
  let currentType = null

  for (let minute = hourStart; minute < hourEnd; minute += 1) {
    const type = selectedRange && minute >= selectedRange.startMinute && minute < selectedRange.endMinute
      ? 'selected'
      : downtimeMinuteMap[minute]
        ? 'downtime'
        : busyMinuteMap[minute]
          ? 'booked'
          : 'free'

    if (currentType === null) {
      currentType = type
      segmentStart = minute
    } else if (type !== currentType) {
      segments.push({ type: currentType, start: segmentStart - hourStart, end: minute - hourStart })
      currentType = type
      segmentStart = minute
    }
  }

  if (currentType !== null) {
    segments.push({ type: currentType, start: segmentStart - hourStart, end: hourEnd - hourStart })
  }

  return segments
}

function formatMinuteRangeLabel(totalMinutes) {
  const normalized = Math.max(0, Number(totalMinutes) || 0)
  const hours = Math.floor(normalized / 60) % 24
  const minutes = normalized % 60
  return `${hours % 12 || 12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''} ${hours >= 12 ? 'PM' : 'AM'}`
}

function formatDurationLabel(totalMinutes) {
  const minutes = Math.max(0, Number(totalMinutes) || 0)
  const hoursPart = Math.floor(minutes / 60)
  const minsPart = minutes % 60
  if (hoursPart > 0 && minsPart > 0) return `${hoursPart}h ${minsPart}m`
  if (hoursPart > 0) return `${hoursPart} hour${hoursPart > 1 ? 's' : ''}`
  return `${minsPart} min`
}

function getDateDisplay(dateStr) {
  if (!dateStr) return '--/--/----'
  const [year, month, day] = String(dateStr).split('-')
  return `${day}/${month}/${year}`
}

function getTimeParts(totalMinutes, dateStr) {
  const normalized = Math.max(0, Number(totalMinutes) || 0)
  const hour24 = Math.floor(normalized / 60) % 24
  return {
    date: getDateDisplay(dateStr),
    hour24,
    hourLabel: String(hour24 % 12 || 12),
    meridian: hour24 >= 12 ? 'PM' : 'AM',
    minute: String(normalized % 60).padStart(2, '0')
  }
}

function TimeToken({ children, className = '' }) {
  return (
    <div className={`flex h-14 min-w-[72px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-center font-semibold text-slate-900 ${className}`}>
      {children}
    </div>
  )
}

function getForwardContinuousFreeEnd(startMinute, busyMinuteMap, maxMinute = MINUTES_IN_DAY) {
  let cursor = Math.max(0, startMinute)
  const limit = Math.min(maxMinute, MINUTES_IN_DAY)
  while (cursor < limit && !busyMinuteMap[cursor]) cursor += 1
  return cursor
}

function getBackwardContinuousFreeStart(endMinute, busyMinuteMap, minMinute = 0) {
  let cursor = Math.min(endMinute - 1, MINUTES_IN_DAY - 1)
  const floor = Math.max(0, minMinute)
  while (cursor >= floor && !busyMinuteMap[cursor]) cursor -= 1
  return cursor + 1
}

function getLineItemScheduleState(item, isSelected) {
  const hasWorkflow = Number(item.workflow_step_count || 0) > 0
  const schedulingStatus = item.scheduling_status

  if (!hasWorkflow) {
    return {
      rowClass: isSelected
        ? 'border-l-4 border-l-sky-300 border-b border-b-slate-200 bg-gradient-to-r from-sky-50 via-white to-slate-50 shadow-sm'
        : 'border-b border-b-slate-200 bg-white hover:bg-slate-50',
      titleClass: 'text-slate-900',
      subtextClass: 'text-slate-500',
      badge: null
    }
  }

  if (isSelected) {
    const selectedBg = schedulingStatus === 'scheduled'
      ? 'border-l-4 border-l-sky-300 border-b border-b-slate-200 bg-gradient-to-r from-sky-50 via-white to-slate-50 shadow-sm'
      : schedulingStatus === 'partially_scheduled'
        ? 'border-l-4 border-l-amber-300 border-b border-b-slate-200 bg-gradient-to-r from-amber-50 via-white to-orange-50 shadow-sm'
        : 'border-l-4 border-l-rose-300 border-b border-b-slate-200 bg-gradient-to-r from-rose-50 via-white to-slate-50 shadow-sm'

    const badgeClass = schedulingStatus === 'scheduled'
      ? 'bg-blue-100 text-[10px] text-blue-700'
      : schedulingStatus === 'partially_scheduled'
        ? 'bg-amber-100 text-[10px] text-amber-700'
        : 'bg-rose-100 text-[10px] text-rose-700'

    const badgeLabel = schedulingStatus === 'scheduled'
      ? 'Scheduled'
      : schedulingStatus === 'partially_scheduled'
        ? 'Partially Scheduled'
        : 'Unscheduled'

    return {
      rowClass: selectedBg,
      titleClass: 'text-slate-900',
      subtextClass: 'text-slate-500',
      badge: { label: badgeLabel, className: badgeClass }
    }
  }

  if (schedulingStatus === 'scheduled') {
    return {
      rowClass: 'border-b border-b-slate-200 bg-white hover:bg-slate-50',
      titleClass: 'text-slate-900',
      subtextClass: 'text-slate-500',
      badge: { label: 'Scheduled', className: 'bg-blue-100 text-[10px] text-blue-700' }
    }
  }

  if (schedulingStatus === 'partially_scheduled') {
    return {
      rowClass: 'border-b border-b-slate-200 bg-gradient-to-r from-amber-50 via-white to-orange-50/80 hover:from-amber-100 hover:to-orange-50',
      titleClass: 'text-slate-900',
      subtextClass: 'text-slate-500',
      badge: { label: 'Partially Scheduled', className: 'bg-amber-100 text-[10px] text-amber-700' }
    }
  }

  return {
    rowClass: 'border-b border-b-slate-200 bg-gradient-to-r from-rose-50 via-white to-slate-50 hover:from-rose-100 hover:to-slate-50',
    titleClass: 'text-slate-900',
    subtextClass: 'text-slate-500',
    badge: { label: 'Unscheduled', className: 'bg-rose-100 text-[10px] text-rose-700' }
  }
}

function getTimelineRangeForDate(startValue, endValue, dateStr) {
  const startLocal = toLocalInputValue(startValue)
  const endLocal = toLocalInputValue(endValue)
  if (!startLocal || !endLocal || !dateStr) return null
  const start = new Date(startLocal)
  const end = new Date(endLocal)
  const dayStart = new Date(`${dateStr}T00:00:00`)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)
  const rangeStart = start < dayStart ? dayStart : start
  const rangeEnd = end > dayEnd ? dayEnd : end
  if (rangeStart >= rangeEnd) return null
  const startMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeStart - dayStart) / 60000)))
  const endMinute = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round((rangeEnd - dayStart) / 60000)))
  return {
    startMinute,
    endMinute,
    left: `${(startMinute / MINUTES_IN_DAY) * 100}%`,
    width: `${Math.max(((endMinute - startMinute) / MINUTES_IN_DAY) * 100, 0.35)}%`
  }
}

function getDayScheduleState(row) {
  const actualQty = Number(row.actual_qty || row.actual_qty_snapshot || 0)
  const hasProductionLog = actualQty > 0 || Number(row.active_log_count || 0) > 0 || row.has_active_entry || row.status === 'Completed'
  if (hasProductionLog) {
    return {
      key: 'logged',
      label: 'Production logged',
      blockClass: 'border-emerald-300 bg-emerald-100 text-emerald-950 shadow-sm',
      pillClass: 'bg-emerald-600 text-white'
    }
  }

  const now = new Date()
  const start = new Date(toLocalInputValue(row.scheduled_start_local || row.scheduled_start))
  const end = new Date(toLocalInputValue(row.effective_end_local || row.scheduled_end_local || row.scheduled_end))
  if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= now && end > now) {
    return {
      key: 'ongoing',
      label: 'Running now',
      blockClass: 'border-orange-300 bg-orange-100 text-orange-950 shadow-sm',
      pillClass: 'bg-orange-500 text-white'
    }
  }

  if (!Number.isNaN(start.getTime()) && start > now) {
    return {
      key: 'future',
      label: 'Future',
      blockClass: 'border-slate-300 bg-slate-100 text-slate-800',
      pillClass: 'bg-slate-600 text-white'
    }
  }

  return {
    key: 'pending',
    label: 'Due',
    blockClass: 'border-amber-300 bg-amber-100 text-amber-950 shadow-sm',
    pillClass: 'bg-amber-500 text-white'
  }
}

function summarizeDayBoard(machines = []) {
  const schedules = machines.flatMap((machine) => machine.schedules || [])
  return schedules.reduce((summary, row) => {
    const state = getDayScheduleState(row).key
    return {
      ...summary,
      total: summary.total + 1,
      logged: summary.logged + (state === 'logged' ? 1 : 0),
      running: summary.running + (state === 'ongoing' ? 1 : 0),
      future: summary.future + (state === 'future' ? 1 : 0),
      downtime: summary.downtime + (Number(row.downtime_minutes || 0) > 0 ? 1 : 0)
    }
  }, { total: 0, logged: 0, running: 0, future: 0, downtime: 0 })
}

function SearchablePicker({ items, value, placeholder, searchPlaceholder, onSelect, getLabel, getSearchText, getSubtext, disabled = false, renderSelectedAsChip = false, onClear = null }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selectedItem = items.find((item) => String(item.id) === String(value))
  const displayValue = open ? query : (selectedItem ? getLabel(selectedItem) : query)
  const normalized = query.trim().toLowerCase()
  const filtered = normalized ? items.filter((item) => getSearchText(item).toLowerCase().includes(normalized)).slice(0, 25) : items.slice(0, 25)
  return (
    <div className="relative">
      {renderSelectedAsChip && selectedItem && !open ? (
        <button
          type="button"
          onClick={() => !disabled && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          className={`flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm transition ${disabled ? 'cursor-not-allowed opacity-70' : 'hover:border-slate-300'}`}
          disabled={disabled}
        >
          <div className="max-w-full rounded-lg bg-blue-50 px-3 py-2 pr-2 text-sm font-medium text-blue-800">
            <div className="flex items-center gap-2">
              <span className="truncate">{getLabel(selectedItem)}</span>
              {onClear && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onClear()
                    setQuery('')
                    setOpen(false)
                  }}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs text-blue-700 shadow-sm hover:bg-blue-100"
                >
                  x
                </span>
              )}
            </div>
          </div>
        </button>
      ) : (
        <>
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={displayValue} onChange={(e) => { setQuery(e.target.value); setOpen(true) }} onFocus={() => { setQuery(selectedItem ? getLabel(selectedItem) : query); setOpen(true) }} onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder={selectedItem ? getLabel(selectedItem) : placeholder} className="pl-9 bg-white" disabled={disabled} />
        </>
      )}
      {open && !disabled && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-3 py-2 text-[11px] uppercase tracking-wide text-slate-400">{searchPlaceholder}</div>
          <div className="max-h-64 overflow-y-auto">
            {filtered.length > 0 ? filtered.map((item) => (
              <button key={item.id} type="button" onMouseDown={() => { onSelect(String(item.id), item); setQuery(getLabel(item)); setOpen(false) }} className="w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 last:border-b-0">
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

export default function ProductionScheduler({ sidebarCollapsed = false, onToggleSidebar = () => {} }) {
  const [viewMode, setViewMode] = useState('active')
  const [wos, setWos] = useState([])
  const [woSearch, setWoSearch] = useState('')
  const [expandedWO, setExpandedWO] = useState(null)
  const [lineItems, setLineItems] = useState({})
  const [woLoading, setWoLoading] = useState(true)
  const [histStart, setHistStart] = useState(daysAgoStr(7))
  const [histEnd, setHistEnd] = useState(todayStr())
  const [histWO, setHistWO] = useState('')
  const [histError, setHistError] = useState('')
  const [histSearched, setHistSearched] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)
  const [steps, setSteps] = useState([])
  const [schedules, setSchedules] = useState([])
  const [machines, setMachines] = useState([])
  const [employees, setEmployees] = useState([])
  const [activeStepId, setActiveStepId] = useState(null)
  const [panelLoading, setPanelLoading] = useState(false)
  const [form, setForm] = useState(buildDefaultForm())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [showDowntimeForm, setShowDowntimeForm] = useState(false)
  const [downtimeForm, setDowntimeForm] = useState(buildDefaultDowntimeForm())
  const [downtimeSaving, setDowntimeSaving] = useState(false)
  const [downtimeError, setDowntimeError] = useState('')
  const [downtimeNotice, setDowntimeNotice] = useState('')
  const [schedulerDate, setSchedulerDate] = useState(todayStr())
  const [occupancyRows, setOccupancyRows] = useState([])
  const [occupancyLoading, setOccupancyLoading] = useState(false)
  const [showDayBoard, setShowDayBoard] = useState(false)
  const [dayBoardDate, setDayBoardDate] = useState(todayStr())
  const [dayBoardMachines, setDayBoardMachines] = useState([])
  const [dayBoardLoading, setDayBoardLoading] = useState(false)
  const [dayBoardError, setDayBoardError] = useState('')
  const [selectionAnchor, setSelectionAnchor] = useState(null)
  const [lastSelectedMachineId, setLastSelectedMachineId] = useState('')
  const [startMinuteDraft, setStartMinuteDraft] = useState(null)
  const [endMinuteDraft, setEndMinuteDraft] = useState(null)
  const bookingCardRef = useRef(null)
  const startMinuteInputRef = useRef(null)

  useEffect(() => { fetchMachines(); fetchEmployees() }, [])
  useEffect(() => {
    setSelectedItem(null); setExpandedWO(null); setLineItems({}); setHistSearched(false); setSteps([]); setSchedules([]); setForm(buildDefaultForm())
    if (viewMode !== 'historic') fetchWOs()
  }, [viewMode])
  useEffect(() => { setSelectionAnchor(null) }, [activeStepId, schedulerDate, form.machine_id, form.editing_schedule_id])
  useEffect(() => {
    if (!selectedStep || !form.machine_id) { setOccupancyRows([]); return }
    fetchMachineOccupancy(form.machine_id, schedulerDate, form.editing_schedule_id)
  }, [form.machine_id, schedulerDate, form.editing_schedule_id, activeStepId])
  useEffect(() => {
    setShowDowntimeForm(false)
    setDowntimeForm(buildDefaultDowntimeForm())
    setDowntimeError('')
    setDowntimeNotice('')
  }, [form.machine_id])
  useEffect(() => {
    if (!form.editing_schedule_id) return undefined
    bookingCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const timerId = setTimeout(() => {
      startMinuteInputRef.current?.focus?.()
      startMinuteInputRef.current?.select?.()
    }, 250)
    return () => clearTimeout(timerId)
  }, [form.editing_schedule_id])
  useEffect(() => {
    if (showDayBoard) fetchDayBoard(dayBoardDate)
  }, [showDayBoard, dayBoardDate])

  const filteredWos = useMemo(() => {
    if (viewMode !== 'active' || !woSearch.trim()) return wos
    const q = woSearch.toLowerCase()
    return wos.filter((wo) => wo.wo_number.toLowerCase().includes(q) || wo.customer_name.toLowerCase().includes(q))
  }, [viewMode, woSearch, wos])
  const operatorOptions = useMemo(() => employees.map((employee) => ({ ...employee, id: employee.name })), [employees])
  const selectedStep = steps.find((step) => Number(step.id) === Number(activeStepId)) || null
  const activeStepSchedules = useMemo(() => schedules.filter((row) => Number(row.workflow_step_id) === Number(activeStepId)).sort((a, b) => String(toLocalInputValue(a.scheduled_start_local || a.scheduled_start)).localeCompare(String(toLocalInputValue(b.scheduled_start_local || b.scheduled_start)))), [activeStepId, schedules])
  const lineItemSchedules = useMemo(() => [...schedules].sort((a, b) => String(toLocalInputValue(a.scheduled_start_local || a.scheduled_start)).localeCompare(String(toLocalInputValue(b.scheduled_start_local || b.scheduled_start)))), [schedules])
  const editableMaxQty = selectedStep ? (form.editing_schedule_id ? Number(selectedStep.schedulable_qty || 0) + Number(activeStepSchedules.find((row) => Number(row.id) === Number(form.editing_schedule_id))?.planned_qty || 0) : Number(selectedStep.schedulable_qty || 0)) : 0
  const selectedRange = useMemo(() => getSelectedRangeForDate(form.start_datetime, form.end_datetime, schedulerDate), [form.start_datetime, form.end_datetime, schedulerDate])
  const selectedHours = useMemo(() => {
    if (!selectedRange) return []
    const startHour = Math.floor(selectedRange.startMinute / 60)
    const lastMinute = Math.max(selectedRange.startMinute, selectedRange.endMinute - 1)
    const endHour = Math.floor(lastMinute / 60)
    return Array.from({ length: endHour - startHour + 1 }, (_, index) => startHour + index)
  }, [selectedRange])
  const bookedRowsByHour = useMemo(() => {
    const map = new Map()
    Array.from({ length: 24 }, (_, hour) => hour).forEach((hour) => {
      const rows = occupancyRows.filter((row) => hourOverlapsSchedule(row, schedulerDate, hour))
      if (rows.length > 0) map.set(hour, rows)
    })
    return map
  }, [occupancyRows, schedulerDate])
  const busyMinuteMap = useMemo(() => buildBusyMinuteMap(occupancyRows, schedulerDate), [occupancyRows, schedulerDate])
  const downtimeMinuteMap = useMemo(() => buildDowntimeMinuteMap(occupancyRows, schedulerDate), [occupancyRows, schedulerDate])
  const downtimeHoursForDay = useMemo(() => {
    const downtimeMinutes = downtimeMinuteMap.filter(Boolean).length
    return Math.ceil(downtimeMinutes / 60)
  }, [downtimeMinuteMap])
  const dayBoardSummary = useMemo(() => summarizeDayBoard(dayBoardMachines), [dayBoardMachines])
  const selectedMachine = useMemo(() => machines.find((machine) => String(machine.id) === String(form.machine_id)) || null, [form.machine_id, machines])
  const selectedMachineAvailability = useMemo(() => getMachineAvailability(selectedMachine), [selectedMachine])
  const isSelectedMachineUnavailable = selectedMachineAvailability.unavailable
  const isReadOnlyBoard = viewMode !== 'active'
  const selectedDisplayEndMinute = selectedRange ? Math.max(selectedRange.startMinute, selectedRange.endMinute - 1) : null
  const selectedRangeLabel = selectedRange ? `${formatMinuteRangeLabel(selectedRange.startMinute)} - ${formatMinuteRangeLabel(selectedDisplayEndMinute)}` : 'No time selected'
  const selectedDurationLabel = selectedRange ? formatDurationLabel(selectedRange.endMinute - selectedRange.startMinute) : 'Pick blocks'
  const selectedStartParts = selectedRange ? getTimeParts(selectedRange.startMinute, schedulerDate) : null
  const selectedEndParts = selectedRange ? getTimeParts(selectedDisplayEndMinute, schedulerDate) : null
  const minuteEditorBounds = useMemo(() => {
    if (!selectedRange) return null
    const startHour = Math.floor(selectedRange.startMinute / 60)
    const endDisplayMinute = Math.max(selectedRange.startMinute, selectedRange.endMinute - 1)
    const endHour = Math.floor(endDisplayMinute / 60)
    const startSegment = getContainingFreeSegment(startHour, selectedRange.startMinute, busyMinuteMap)
    const endSegment = getContainingFreeSegment(endHour, endDisplayMinute, busyMinuteMap)
    if (!startSegment || !endSegment) return null
    return {
      startHour,
      endHour,
      startMin: startSegment.startMinute % 60,
      startMax: startHour === endHour ? endDisplayMinute % 60 : (startSegment.endMinute - 1) % 60,
      endMin: startHour === endHour ? selectedRange.startMinute % 60 : endSegment.startMinute % 60,
      endMax: (endSegment.endMinute - 1) % 60
    }
  }, [busyMinuteMap, selectedRange])

  async function fetchMachines() { try { const response = await fetch(`${API}/machines`); const data = await response.json(); if (data.success) setMachines(data.data || []) } catch (error) { console.error(error) } }
  async function fetchEmployees() { try { const response = await fetch(`${API}/employees?status=Active`); const data = await response.json(); if (data.success) setEmployees(data.data || []) } catch (error) { console.error(error) } }
  async function fetchWOs(overrides = {}) {
    try {
      setWoLoading(true)
      const url = new URL(buildApiUrl(`${API}/production-scheduler/work-orders`), window.location.origin)
      if (viewMode === 'completed') url.searchParams.set('status', 'completed')
      else if (viewMode === 'historic') {
        url.searchParams.set('status', 'historic')
        url.searchParams.set('start_date', overrides.start || histStart)
        url.searchParams.set('end_date', overrides.end || histEnd)
        if (overrides.wo || histWO) url.searchParams.set('search', overrides.wo || histWO)
      } else if (woSearch) url.searchParams.set('search', woSearch)
      const response = await fetch(url.toString())
      const data = await response.json()
      if (data.success) setWos(data.data || [])
      else { setWos([]); setHistError(data.error || 'Failed to load work orders') }
    } catch (error) { console.error(error); setWos([]) } finally { setWoLoading(false) }
  }
  async function fetchLineItems(woId) { try { const response = await fetch(`${API}/production-scheduler/line-items/${woId}`); const data = await response.json(); if (data.success) setLineItems((prev) => ({ ...prev, [woId]: data.data || [] })) } catch (error) { console.error(error) } }
  async function fetchMachineOccupancy(machineId, date, excludeScheduleId = null) {
    try {
      setOccupancyLoading(true)
      const url = new URL(buildApiUrl(`${API}/production-scheduler/machine-occupancy`), window.location.origin)
      url.searchParams.set('machine_id', machineId)
      url.searchParams.set('date', date)
      if (excludeScheduleId) url.searchParams.set('exclude_schedule_id', excludeScheduleId)
      const response = await fetch(url.toString())
      const data = await response.json()
      if (data.success) setOccupancyRows(data.data || [])
      else setOccupancyRows([])
    } catch (error) { console.error(error); setOccupancyRows([]) } finally { setOccupancyLoading(false) }
  }
  async function fetchDayBoard(date = dayBoardDate) {
    try {
      setDayBoardLoading(true)
      setDayBoardError('')
      const url = new URL(buildApiUrl(`${API}/production-scheduler/day-schedules`), window.location.origin)
      url.searchParams.set('date', date)
      const response = await fetch(url.toString())
      const data = await response.json()
      if (data.success) {
        setDayBoardMachines(data.data?.machines || [])
      } else {
        setDayBoardMachines([])
        setDayBoardError(data.error || 'Unable to load all day schedules.')
      }
    } catch (error) {
      console.error(error)
      setDayBoardMachines([])
      setDayBoardError('Network error while loading all day schedules.')
    } finally {
      setDayBoardLoading(false)
    }
  }
  function openDayBoard() {
    setDayBoardDate(schedulerDate || todayStr())
    setShowDayBoard(true)
  }
  function applyStepDefaults(step, overrides = {}) {
    const machineToUse = overrides.machine_id || (step?.assigned_machine_id
      ? String(step.assigned_machine_id)
      : (lastSelectedMachineId || ''))
    if (machineToUse) setLastSelectedMachineId(String(machineToUse))
    setForm(buildDefaultForm({ machine_id: machineToUse, planned_qty: step ? fmtQty(step.schedulable_qty) : '', ...overrides }))
    setSelectionAnchor(null)
    setStartMinuteDraft(null)
    setEndMinuteDraft(null)
    setFormError('')
  }
  async function fetchStepsAndSchedules(itemId, options = {}) {
    const [stepRes, schedRes] = await Promise.all([fetch(`${API}/production-scheduler/steps/${itemId}`), fetch(`${API}/production-scheduler/schedules/${itemId}`)])
    const [stepData, schedData] = await Promise.all([stepRes.json(), schedRes.json()])
    const nextSteps = stepData.success ? (stepData.data || []) : []
    const nextSchedules = schedData.success ? (schedData.data || []) : []
    setSteps(nextSteps); setSchedules(nextSchedules)
    let nextActive = options.preferredStepId || activeStepId
    if (!nextSteps.some((step) => Number(step.id) === Number(nextActive))) nextActive = nextSteps[0]?.id || null
    setActiveStepId(nextActive || null)
    if (options.preferredScheduleId) {
      const saved = nextSchedules.find((row) => Number(row.id) === Number(options.preferredScheduleId))
      if (saved) { beginEditSchedule(saved); return { nextSteps, nextSchedules, nextStep: nextSteps.find((step) => Number(step.id) === Number(nextActive)) || null } }
    }
    const nextStep = nextSteps.find((step) => Number(step.id) === Number(nextActive))
    if (nextStep && !options.keepCurrentForm) applyStepDefaults(nextStep)
    return { nextSteps, nextSchedules, nextStep: nextStep || null }
  }
  async function toggleWO(wo) { if (expandedWO === wo.id) { setExpandedWO(null); return } setExpandedWO(wo.id); if (!lineItems[wo.id]) await fetchLineItems(wo.id) }
  async function selectItem(wo, item) { setSelectedItem({ wo, item }); setSteps([]); setSchedules([]); setPanelLoading(true); setForm(buildDefaultForm()); setSelectionAnchor(null); setStartMinuteDraft(null); setEndMinuteDraft(null); setFormError(''); setSchedulerDate(todayStr()); try { await fetchStepsAndSchedules(item.id, { preferredStepId: null }) } finally { setPanelLoading(false) } }
  function handleHistoricSearch() {
    const start = new Date(histStart); const end = new Date(histEnd); const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24))
    setHistError('')
    if (diffDays < 0) { setHistError('End date must be after start date.'); return }
    if (diffDays > 31) { setHistError('Max date range is 1 month (31 days).'); return }
    setHistSearched(true); fetchWOs({ start: histStart, end: histEnd, wo: histWO })
  }
  function selectStep(step) { setActiveStepId(step.id); applyStepDefaults(step); setSelectionAnchor(null) }
  function beginEditSchedule(schedule) {
    const startValue = toLocalInputValue(schedule.scheduled_start_local || schedule.scheduled_start)
    const endValue = toLocalInputValue(schedule.scheduled_end_local || schedule.scheduled_end)
    const plannedOperatorNames = normalizeOperatorNames(schedule.planned_operator_names || schedule.planned_operator_name || '')
    setActiveStepId(schedule.workflow_step_id)
    setSchedulerDate(startValue ? startValue.slice(0, 10) : todayStr())
    if (schedule.machine_id) setLastSelectedMachineId(String(schedule.machine_id))
    setForm(buildDefaultForm({
      editing_schedule_id: schedule.id,
      start_datetime: startValue,
      end_datetime: endValue,
      planned_qty: fmtQty(schedule.planned_qty),
      machine_id: schedule.machine_id ? String(schedule.machine_id) : '',
      planned_operator_name: formatOperatorNames(plannedOperatorNames),
      planned_operator_names: plannedOperatorNames,
      notes: schedule.notes || ''
    }))
    setSelectionAnchor(null); setFormError('')
  }
  function cancelEdit() { if (selectedStep) applyStepDefaults(selectedStep); setSelectionAnchor(null) }
  function handlePlannedQtyChange(nextValue) { setForm((prev) => ({ ...prev, planned_qty: clampQtyInput(nextValue, editableMaxQty) })) }
  function handleSchedulerDateChange(nextDate) { setSchedulerDate(nextDate); setSelectionAnchor(null); setForm((prev) => ({ ...prev, start_datetime: '', end_datetime: '' })); setFormError('') }
  function handleMachineSelect(nextMachineId) {
    if (nextMachineId) setLastSelectedMachineId(String(nextMachineId))
    setSelectionAnchor(null)
    setForm((prev) => ({ ...prev, machine_id: nextMachineId, ...(prev.editing_schedule_id ? {} : { start_datetime: '', end_datetime: '' }) }))
    setStartMinuteDraft(null)
    setEndMinuteDraft(null)
    setFormError('')
  }
  function openDowntimeForm() {
    if (!selectedMachine) return
    setShowDowntimeForm(true)
    setDowntimeError('')
    setDowntimeNotice('')
    setDowntimeForm(buildDefaultDowntimeForm())
  }
  function closeDowntimeForm() {
    setShowDowntimeForm(false)
    setDowntimeError('')
    setDowntimeForm(buildDefaultDowntimeForm())
  }
  function setMinuteRange(startMinute, endMinute) {
    setStartMinuteDraft(null)
    setEndMinuteDraft(null)
    setForm((prev) => ({
      ...prev,
      start_datetime: buildLocalDateTimeFromMinutes(schedulerDate, startMinute),
      end_datetime: buildLocalDateTimeFromMinutes(schedulerDate, endMinute)
    }))
  }
  function handleHourClick(hour, event) {
    if (isReadOnlyBoard) return
    if (!selectedStep) { setFormError('Select a process first.'); return }
    if (!form.machine_id) { setFormError('Search and select a machine first.'); return }
    if (isSelectedMachineUnavailable) { setFormError(selectedMachineAvailability.message); return }
    const clickedSegment = getClickedFreeSegment(hour, event, busyMinuteMap)
    if (!clickedSegment) return
    if (editableMaxQty <= 0 && !form.editing_schedule_id) { setFormError('This process has no available quantity left to schedule.'); return }
    if (!selectionAnchor) {
      setSelectionAnchor({ startMinute: clickedSegment.startMinute, endMinute: clickedSegment.endMinute })
      // Auto-fill end from the step's Planned Time (mins) when set. Caps at the clicked free segment
      // so we don't silently cross a busy block — user can still click another hour to extend.
      const plannedMinutes = Number(selectedStep?.estimated_time_minutes)
      const autoEndMinute = (Number.isFinite(plannedMinutes) && plannedMinutes > 0)
        ? Math.min(clickedSegment.startMinute + plannedMinutes, clickedSegment.endMinute)
        : clickedSegment.endMinute
      setMinuteRange(clickedSegment.startMinute, autoEndMinute)
      setFormError('')
      return
    }

    const anchorStartMinute = selectionAnchor.startMinute
    const anchorEndMinute = selectionAnchor.endMinute
    const anchorHour = Math.floor(anchorStartMinute / 60)
    let startMinute = anchorStartMinute
    let endMinute = anchorEndMinute

    if (hour < anchorHour) {
      endMinute = anchorStartMinute
      startMinute = Math.max(clickedSegment.startMinute, getBackwardContinuousFreeStart(anchorStartMinute, busyMinuteMap, clickedSegment.startMinute))
      if (startMinute >= endMinute) {
        setFormError('That block does not connect to the anchor through a free time window.')
        return
      }
    } else if (hour > anchorHour) {
      startMinute = anchorStartMinute
      endMinute = Math.min(clickedSegment.endMinute, getForwardContinuousFreeEnd(anchorStartMinute, busyMinuteMap, clickedSegment.endMinute))
      if (endMinute <= anchorEndMinute) {
        setFormError('That block is separated by booked time and cannot be joined to the current anchor.')
        return
      }
    } else {
      startMinute = clickedSegment.startMinute
      endMinute = clickedSegment.endMinute
    }

    if (endMinute <= startMinute) {
      setFormError('That block does not connect to a usable free time window.')
      return
    }

    setMinuteRange(startMinute, endMinute)
    setSelectionAnchor(null)
    setFormError('')
  }
  function clearSelectedHours() { setSelectionAnchor(null); setStartMinuteDraft(null); setEndMinuteDraft(null); setForm((prev) => ({ ...prev, start_datetime: '', end_datetime: '' })) }
  function addOperator(operatorName) {
    const nextNames = normalizeOperatorNames([...(form.planned_operator_names || []), operatorName])
    if (!form.start_datetime || !form.end_datetime) setSelectionAnchor(null)
    setForm((prev) => ({ ...prev, planned_operator_names: nextNames, planned_operator_name: formatOperatorNames(nextNames) }))
    setFormError('')
  }
  function removeOperator(operatorName) {
    const nextNames = normalizeOperatorNames((form.planned_operator_names || []).filter((item) => item !== operatorName))
    if (!form.start_datetime || !form.end_datetime) setSelectionAnchor(null)
    setForm((prev) => ({ ...prev, planned_operator_names: nextNames, planned_operator_name: formatOperatorNames(nextNames) }))
  }
  function clampMinuteInput(rawValue, minValue, maxValue) {
    if (rawValue === '') return String(minValue).padStart(2, '0')
    const parsed = Number(rawValue)
    if (!Number.isFinite(parsed)) return String(minValue).padStart(2, '0')
    return String(Math.max(minValue, Math.min(parsed, maxValue, 59))).padStart(2, '0')
  }
  function getNormalizedMinuteRange(startRaw = startMinuteDraft, endRaw = endMinuteDraft) {
    if (!selectedRange || !minuteEditorBounds) return null
    const nextStartMinute = startRaw === null
      ? selectedRange.startMinute
      : (minuteEditorBounds.startHour * 60) + Number(clampMinuteInput(startRaw, minuteEditorBounds.startMin, minuteEditorBounds.startMax))
    const nextEndMinute = endRaw === null
      ? selectedRange.endMinute
      : (minuteEditorBounds.endHour * 60) + Number(clampMinuteInput(endRaw, minuteEditorBounds.endMin, minuteEditorBounds.endMax)) + 1
    return {
      startMinute: nextStartMinute,
      endMinute: nextEndMinute,
      startDateTime: buildLocalDateTimeFromMinutes(schedulerDate, nextStartMinute),
      endDateTime: buildLocalDateTimeFromMinutes(schedulerDate, nextEndMinute)
    }
  }
  function commitStartMinute(rawValue = startMinuteDraft || selectedStartParts?.minute || '') {
    const normalized = getNormalizedMinuteRange(rawValue, null)
    if (!normalized) return
    setMinuteRange(normalized.startMinute, normalized.endMinute)
    setSelectionAnchor(null)
  }
  function commitEndMinute(rawValue = endMinuteDraft || selectedEndParts?.minute || '') {
    const normalized = getNormalizedMinuteRange(null, rawValue)
    if (!normalized) return
    setMinuteRange(normalized.startMinute, normalized.endMinute)
    setSelectionAnchor(null)
  }
  function handleStartMinuteChange(rawValue) { setStartMinuteDraft(String(rawValue).replace(/\D/g, '').slice(0, 2)) }
  function handleEndMinuteChange(rawValue) { setEndMinuteDraft(String(rawValue).replace(/\D/g, '').slice(0, 2)) }
  async function saveSchedule(overrideOperatorOverlapOrEvent = false) {
    const overrideOperatorOverlap = typeof overrideOperatorOverlapOrEvent === 'boolean' ? overrideOperatorOverlapOrEvent : false
    if (!selectedItem || !selectedStep) return
    const normalizedMinuteRange = getNormalizedMinuteRange()
    const qty = parseFloat(form.planned_qty || 0)
    const plannedOperatorNames = normalizeOperatorNames(form.planned_operator_names || form.planned_operator_name || '')
    if (!form.machine_id) { setFormError('Select a machine'); return }
    if (isSelectedMachineUnavailable) { setFormError(selectedMachineAvailability.message); return }
    if (!qty || qty <= 0) { setFormError('Enter a valid planned quantity'); return }
    if ((!form.start_datetime || !form.end_datetime || !selectedRange) && !normalizedMinuteRange) { setFormError('Select an available time range on the machine board.'); return }
    setSaving(true); setFormError('')
    try {
      const isEditing = !!form.editing_schedule_id
      const startDateTime = normalizedMinuteRange?.startDateTime || form.start_datetime
      const endDateTime = normalizedMinuteRange?.endDateTime || form.end_datetime
      const response = await fetch(`${API}/production-scheduler/schedules${isEditing ? `/${form.editing_schedule_id}` : ''}`, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_order_id: selectedItem.wo.id,
          wo_item_id: selectedItem.item.id,
          workflow_step_id: selectedStep.id,
          machine_id: Number(form.machine_id),
          start_datetime: startDateTime,
          end_datetime: endDateTime,
          planned_qty: qty,
          planned_operator_name: formatOperatorNames(plannedOperatorNames) || null,
          planned_operator_names: plannedOperatorNames,
          override_operator_overlap: overrideOperatorOverlap,
          notes: form.notes || null
        })
      })
      const data = await response.json()
      if (!data.success) {
        if (data.confirm_required && !overrideOperatorOverlap) {
          const confirmed = await confirm({
            title: 'Operator overlap',
            message: buildOperatorOverlapPrompt(data.operator_conflicts || []),
            danger: false,
            confirmText: 'Continue anyway',
            cancelText: 'Cancel'
          })
          if (confirmed) {
            setSaving(false)
            await saveSchedule(true)
            return
          }
        }
        setFormError(data.error || `Unable to ${isEditing ? 'update' : 'create'} schedule`)
        return
      }
      setSavedMsg(isEditing ? 'Schedule updated' : 'Schedule created'); setTimeout(() => setSavedMsg(''), 2500)
      if (isEditing) {
        const refreshed = await fetchStepsAndSchedules(selectedItem.item.id, { preferredStepId: selectedStep.id })
        if (refreshed?.nextStep) applyStepDefaults(refreshed.nextStep)
      } else {
        const refreshed = await fetchStepsAndSchedules(selectedItem.item.id, { preferredStepId: selectedStep.id, keepCurrentForm: true })
        if (refreshed?.nextStep) applyStepDefaults(refreshed.nextStep)
      }
      await fetchLineItems(selectedItem.wo.id)
      await fetchMachineOccupancy(form.machine_id, schedulerDate, null)
    } catch (error) { console.error(error); setFormError('Network error') } finally { setSaving(false) }
  }
  async function cancelSchedule(schedule) {
    const ok = await confirm({
      title: 'Cancel schedule?',
      message: `This will cancel the schedule for ${schedule.process_name} on ${schedule.machine_name}.`,
      danger: true,
      confirmText: 'Cancel schedule',
      cancelText: 'Keep schedule'
    })
    if (!ok) return
    const response = await fetch(`${API}/production-scheduler/schedules/${schedule.id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'Cancelled from Production Scheduler' }) })
    const data = await response.json()
    if (!data.success) { toast.error(data.error || 'Unable to cancel schedule'); return }
    await fetchStepsAndSchedules(selectedItem.item.id, { preferredStepId: activeStepId }); await fetchLineItems(selectedItem.wo.id)
    if (form.machine_id) await fetchMachineOccupancy(form.machine_id, schedulerDate, form.editing_schedule_id || null)
  }
  async function applyMachineDowntimeShift() {
    if (!selectedMachine || !form.machine_id) { setDowntimeError('Select a machine first.'); return }
    const downtimeStart = toLocalInputValue(downtimeForm.downtime_start)
    const downtimeEnd = toLocalInputValue(downtimeForm.downtime_end)
    if (!downtimeStart || !downtimeEnd) { setDowntimeError('Enter both downtime start and downtime end.'); return }
    if (new Date(downtimeStart) >= new Date(downtimeEnd)) { setDowntimeError('Downtime end must be after downtime start.'); return }
    setDowntimeSaving(true)
    setDowntimeError('')
    setDowntimeNotice('')
    try {
      const previewResponse = await fetch(`${API}/production-scheduler/machine-downtime-shift`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machine_id: Number(form.machine_id),
          downtime_start: downtimeStart,
          downtime_end: downtimeEnd,
          reason: downtimeForm.reason || null,
          preview_only: true
        })
      })
      const previewData = await previewResponse.json()
      if (!previewData.success) { setDowntimeError(previewData.error || 'Unable to preview this downtime shift.'); return }
      const previewMessage = previewData.data?.preview_message || 'Unable to preview this downtime shift.'
      if (!previewData.data?.shifted_count) {
        setDowntimeNotice(previewMessage)
        return
      }
      const confirmed = await confirm({
        title: 'Apply downtime shift?',
        message: previewMessage,
        danger: false,
        confirmText: 'Continue',
        cancelText: 'Cancel'
      })
      if (!confirmed) return

      const response = await fetch(`${API}/production-scheduler/machine-downtime-shift`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machine_id: Number(form.machine_id),
          downtime_start: downtimeStart,
          downtime_end: downtimeEnd,
          reason: downtimeForm.reason || null
        })
      })
      const data = await response.json()
      if (!data.success) { setDowntimeError(data.error || 'Unable to shift schedules for this downtime.'); return }
      const notice = data.data?.message || 'Machine schedules shifted.'
      setDowntimeNotice(notice)
      setShowDowntimeForm(false)
      setDowntimeForm(buildDefaultDowntimeForm())
      setFormError('')
      if (selectedItem) {
        const refreshed = await fetchStepsAndSchedules(selectedItem.item.id, { preferredStepId: activeStepId })
        if (refreshed?.nextStep) applyStepDefaults(refreshed.nextStep)
        await fetchLineItems(selectedItem.wo.id)
      }
      await fetchMachineOccupancy(form.machine_id, schedulerDate, null)
    } catch (error) {
      console.error(error)
      setDowntimeError('Network error while shifting machine schedules.')
    } finally {
      setDowntimeSaving(false)
    }
  }

  const topSummary = selectedItem ? `${selectedItem.wo.wo_number} - #${selectedItem.item.sr_no} ${selectedItem.item.item_code}` : 'Pick a work order line item to start scheduling'

  return (
    <div className="flex h-full overflow-hidden bg-slate-50">
      <div className="w-[320px] flex-shrink-0 border-r border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 bg-gradient-to-r from-white via-slate-50 to-slate-100/70 p-4">
          <div className="flex items-center justify-between">
            <div><h2 className="text-sm font-semibold text-slate-900">Production Scheduler</h2><p className="mt-0.5 text-xs text-slate-500">Choose a WO line item, then book machine hours.</p></div>
            {viewMode !== 'historic' && <button type="button" onClick={() => fetchWOs()} className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"><CalendarClock size={13} /></button>}
          </div>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            <button type="button" onClick={() => setViewMode('active')} className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition ${viewMode === 'active' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><Zap size={11} className="mr-1 inline" />Active</button>
            <button type="button" onClick={() => setViewMode('completed')} className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition ${viewMode === 'completed' ? 'bg-white text-green-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><ListChecks size={11} className="mr-1 inline" />Done</button>
            <button type="button" onClick={() => setViewMode('historic')} className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition ${viewMode === 'historic' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><History size={11} className="mr-1 inline" />History</button>
          </div>
          {viewMode === 'active' && <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input value={woSearch} onChange={(e) => setWoSearch(e.target.value)} placeholder="Search WO or customer..." className="border-white/10 bg-white/92 pl-9" /></div>}
          {viewMode === 'historic' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2"><div><Label className="text-xs text-slate-500">Start</Label><Input type="date" value={histStart} onChange={(e) => setHistStart(e.target.value)} className="mt-1" /></div><div><Label className="text-xs text-slate-500">End</Label><Input type="date" value={histEnd} onChange={(e) => setHistEnd(e.target.value)} className="mt-1" /></div></div>
              <Input value={histWO} onChange={(e) => setHistWO(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleHistoricSearch()} placeholder="WO number (optional)" className="border-white/10 bg-white/92" />
              {histError && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">{histError}</div>}
              <Button onClick={handleHistoricSearch} disabled={woLoading} className="w-full bg-slate-900 text-white transition-all hover:bg-slate-800">Search</Button>
            </div>
          )}
        </div>
        <div className="h-[calc(100%-186px)] overflow-y-auto bg-white">
          {viewMode === 'historic' && !histSearched ? <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center text-sm text-slate-500"><History size={28} className="text-slate-300" /><p>Choose a date range and search to load historical schedule items.</p></div> : woLoading ? <div className="flex justify-center py-10"><Loader2 size={20} className="animate-spin text-slate-400" /></div> : filteredWos.length === 0 ? <p className="px-6 py-10 text-center text-sm text-slate-500">No work orders found.</p> : filteredWos.map((wo) => {
            const expanded = expandedWO === wo.id; const items = lineItems[wo.id] || []
            return (
              <div key={wo.id} className="border-b border-slate-200">
                <button type="button" onClick={() => toggleWO(wo)} className={`flex w-full items-start gap-2 px-4 py-3 text-left transition hover:bg-slate-50 ${expanded ? 'bg-slate-50' : 'bg-transparent'}`}>{expanded ? <ChevronDown size={14} className="mt-0.5 flex-shrink-0 text-slate-500" /> : <ChevronRight size={14} className="mt-0.5 flex-shrink-0 text-slate-400" />}<div className="min-w-0 flex-1"><div className="text-sm font-bold text-slate-900">{wo.wo_number}</div><div className="truncate text-sm text-slate-600">{wo.customer_name}</div><div className="mt-1 text-xs text-slate-400">{wo.total_items} item{wo.total_items !== '1' ? 's' : ''}</div></div></button>
                {expanded && <div className="border-t border-white/8 bg-white/96 backdrop-blur-sm"><div className="ml-6 border-l border-slate-200/80 bg-white/95">{items.length === 0 ? <p className="px-5 py-3 text-xs text-slate-500">Loading items...</p> : items.map((item) => { const selected = Number(selectedItem?.item?.id) === Number(item.id); const uiState = getLineItemScheduleState(item, selected); return <button key={item.id} type="button" onClick={() => selectItem(wo, item)} className={`w-full py-3 pl-6 pr-4 text-left transition last:border-b-0 ${uiState.rowClass}`}><div className="flex items-center gap-2"><span className={`text-sm font-semibold ${uiState.titleClass}`}>#{item.sr_no} {item.item_code}</span>{uiState.badge ? <Badge className={uiState.badge.className}>{uiState.badge.label}</Badge> : null}</div>{item.operation && <div className={`truncate text-xs ${uiState.subtextClass}`}>{item.operation}</div>}<div className="mt-1 text-xs text-slate-400">Workflow: {item.workflow_step_count || 0} steps</div></button> })}</div></div>}
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1"><div className="text-xs font-medium uppercase tracking-[0.28em] text-slate-400">Production Scheduler</div><h1 className="mt-1 text-2xl font-semibold text-slate-950">{topSummary}</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Search a machine, pick a date, then choose a free slot board and fine-tune only the minute boxes below.</p></div>
            <Button type="button" onClick={openDayBoard} variant="outline" className="ml-auto min-h-12 rounded-xl border-slate-300 bg-white px-4 text-slate-900 shadow-sm transition hover:border-slate-900 hover:bg-slate-50">
              <CalendarClock size={16} className="mr-2" />
              Show All Day Schedules
            </Button>
          </div>
          <div className="mt-4 grid gap-3 xl:grid-cols-[minmax(0,1fr)_220px]">
            <div><Label className="text-xs uppercase tracking-[0.28em] text-slate-400">Machine Search</Label><div className="mt-2"><SearchablePicker key={`scheduler-machine-${activeStepId || 'none'}-${form.machine_id || 'empty'}`} items={machines} value={form.machine_id} placeholder="Search machine to view the 24-hour board..." searchPlaceholder="Search machine" onSelect={(value) => handleMachineSelect(value)} getLabel={(machine) => `${machine.machine_code ? `${machine.machine_code} - ` : ''}${machine.machine_name}`} getSearchText={(machine) => `${machine.machine_code || ''} ${machine.machine_name || ''} ${machine.location || ''} ${machine.machine_status || ''}`} getSubtext={(machine) => [machine.machine_status && machine.machine_status !== 'Available' ? machine.machine_status : '', machine.location || machine.category || ''].filter(Boolean).join(' | ')} disabled={!selectedItem} renderSelectedAsChip onClear={() => handleMachineSelect('')} /></div></div>
            <div><Label className="text-xs uppercase tracking-[0.28em] text-slate-400">Scheduler Date</Label><Input type="date" value={schedulerDate} onChange={(e) => handleSchedulerDateChange(e.target.value)} className="mt-2 bg-white" disabled={!selectedItem} /></div>
          </div>
        </div>
        {!selectedItem ? <div className="flex flex-1 items-center justify-center"><div className="text-center"><CalendarClock size={56} className="mx-auto mb-4 text-slate-200" /><h3 className="text-xl font-semibold text-slate-700">Select a Work Order Line Item</h3><p className="mt-2 text-sm text-slate-500">The process list and machine-day scheduler board will load here.</p></div></div> : panelLoading ? <div className="flex flex-1 items-center justify-center"><Loader2 size={28} className="animate-spin text-slate-400" /></div> : (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
              <div className="space-y-5">
                <div className="rounded-3xl border border-sky-100 bg-gradient-to-br from-white via-sky-50 to-cyan-50 p-5 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                  <div className="text-xs uppercase tracking-[0.28em] text-slate-400">Selected line item</div>
                  <div className="mt-2 text-xl font-semibold text-slate-900">#{selectedItem.item.sr_no} {selectedItem.item.item_code}</div>
                  {selectedItem.item.operation && <div className="mt-1 text-sm text-slate-500">{selectedItem.item.operation}</div>}
                  <div className="mt-4 flex flex-wrap gap-2"><Badge className="bg-white/90 text-slate-700 shadow-sm">Qty {fmtQty(selectedItem.item.qty)} {selectedItem.item.unit || 'Nos'}</Badge><Badge className="bg-blue-100 text-blue-700 shadow-sm">Workflow {steps.length}</Badge><Badge className="bg-white/90 text-slate-600 shadow-sm">Schedules {schedules.length}</Badge></div>
                </div>
                <div className="rounded-3xl border border-slate-200 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                  <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-sky-50/70 px-5 py-4"><h3 className="text-base font-semibold text-slate-900">Processes</h3><p className="mt-1 text-sm text-slate-500">Choose the step you want to schedule.</p></div>
                  <div className="max-h-[calc(100vh-360px)] space-y-2 overflow-y-auto p-3">
                    {steps.length > 0 ? steps.map((step) => { const active = Number(step.id) === Number(activeStepId); const availableQty = Number(step.schedulable_qty || 0); const fullyScheduled = availableQty <= 0; return <button key={step.id} type="button" onClick={() => selectStep(step)} className={`w-full rounded-2xl border px-4 py-4 text-left transition ${active ? (fullyScheduled ? 'border-slate-300 bg-gradient-to-br from-slate-200 via-slate-100 to-white shadow-sm' : 'border-cyan-300 bg-gradient-to-br from-cyan-100 via-sky-50 to-white shadow-sm') : fullyScheduled ? 'border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white hover:border-slate-300 hover:from-slate-100 hover:to-slate-50' : 'border-amber-200/80 bg-gradient-to-br from-amber-50 via-orange-50/70 to-white hover:border-amber-300 hover:from-amber-100 hover:to-white'}`}><div className="flex items-center justify-between gap-3"><div><div className="text-xs font-mono text-slate-400">{step.process_code}</div><div className={`mt-1 text-base font-semibold ${fullyScheduled && !active ? 'text-slate-700' : 'text-slate-900'}`}>{step.process_name}</div><div className={`mt-1 text-sm ${fullyScheduled && !active ? 'text-slate-500' : 'text-slate-500'}`}>{step.assigned_machine_name || 'No machine default linked yet'}</div></div><div className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? (fullyScheduled ? 'bg-slate-700 text-white' : 'bg-blue-600 text-white') : fullyScheduled ? 'bg-slate-200 text-slate-600' : 'bg-amber-100 text-amber-700'}`}>Seq {step.step_sequence}</div></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className={`rounded-xl px-3 py-2 ${fullyScheduled ? 'bg-white/70 text-slate-600' : 'bg-white/80 text-slate-600 shadow-sm'}`}>Target <span className="ml-1 font-semibold text-slate-900">{fmtQty(step.target_qty_snapshot || step.target_qty || 0)}</span></div><div className={`rounded-xl px-3 py-2 ${fullyScheduled ? 'bg-slate-200 text-slate-600' : 'bg-blue-100/80 text-blue-700'}`}>Scheduled <span className="ml-1 font-semibold">{fmtQty(step.scheduled_qty_total || 0)}</span></div><div className={`rounded-xl px-3 py-2 ${fullyScheduled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100/80 text-emerald-700'}`}>Produced <span className="ml-1 font-semibold">{fmtQty(step.produced_qty || 0)}</span></div><div className={`rounded-xl px-3 py-2 ${fullyScheduled ? 'bg-slate-200 text-slate-600' : 'bg-amber-100/80 text-amber-700'}`}>Available <span className="ml-1 font-semibold">{fmtQty(step.schedulable_qty || 0)}</span></div></div></button> }) : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-400">No workflow steps found for this line item.</div>}
                  </div>
                </div>
                {selectedStep && <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-semibold text-slate-900">Machine Day Bookings</h3><p className="mt-1 text-sm text-slate-500">This shows how the selected machine is already used on the chosen date.</p></div>
                  <div className="min-h-[460px] max-h-[560px] overflow-y-auto px-5 py-4">
                    {selectedMachine ? occupancyRows.length > 0 ? <div className="space-y-3">{occupancyRows.map((row) => <div key={row.id} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="text-sm font-semibold text-slate-900">{row.wo_number} - {row.process_name}</div><Badge className="bg-slate-900 text-white">{row.status}</Badge></div><div className="mt-1 text-sm text-slate-500">{row.item_code}</div><div className="mt-2 text-xs text-slate-500">{formatDateTime(row.scheduled_start_local)} - {formatDateTime(row.status === 'Completed' && row.actual_end_local ? row.actual_end_local : getScheduleDisplayEndValue(row.effective_end_local || row.scheduled_end_local || row.scheduled_end))}</div></div>)}</div> : isSelectedMachineUnavailable ? <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-10 text-center text-sm text-amber-800">{selectedMachineAvailability.message}</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">This machine is free for the whole selected date.</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">Search a machine to load its day occupancy.</div>}
                  </div>
                </div>}
              </div>

              <div className="space-y-5">
                <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
                    <div><div className="text-xs uppercase tracking-[0.28em] text-slate-400">Machine Day Board</div><h3 className="mt-1 text-xl font-semibold text-slate-900">{selectedStep ? selectedStep.process_name : 'Choose a process'}</h3><p className="mt-1 text-sm text-slate-500">{selectedMachine ? `${selectedMachine.machine_name} on ${schedulerDate.split('-').reverse().join('/')}` : 'Search a machine above to see the machine-day board.'}</p></div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {selectedMachine && <Badge className={getMachineStatusChipClass(selectedMachine)}>{selectedMachineAvailability.label || selectedMachine.machine_status || 'Available'}</Badge>}
                      {!isReadOnlyBoard && <Button type="button" variant="outline" size="sm" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={showDowntimeForm ? closeDowntimeForm : openDowntimeForm} disabled={!selectedMachine || downtimeSaving}>{showDowntimeForm ? 'Close Downtime Shift' : 'Shift Future Schedules'}</Button>}
                      <div className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">Grey = Available</div>
                      <div className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-medium text-emerald-700">Green = Selected</div>
                      <div className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">Black = Booked</div>
                      <div className="rounded-full bg-red-100 px-3 py-1.5 text-xs font-medium text-red-700">Red = Downtime</div>
                    </div>
                  </div>
                  <div className="space-y-5 px-5 py-5">
                    {downtimeNotice && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{downtimeNotice}</div>}
                    {isSelectedMachineUnavailable && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <AlertCircle size={16} className="text-amber-700" />
                            <span>{selectedMachineAvailability.message}</span>
                          </div>
                          {!showDowntimeForm && !isReadOnlyBoard && (
                            <Button type="button" size="sm" variant="outline" className="border-amber-300 bg-white text-amber-800 hover:bg-amber-100" onClick={openDowntimeForm}>
                              Shift Future Schedules
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    {showDowntimeForm && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h4 className="text-sm font-semibold text-slate-900">Machine Breakdown / Downtime Shift</h4>
                            <p className="mt-1 text-xs text-slate-600">Schedules already in progress keep the same start and extend the end. Schedules starting at or after the downtime start move fully by the same duration.</p>
                          </div>
                          {selectedMachine && <Badge className="bg-white text-slate-700 shadow-sm">{selectedMachine.machine_code ? `${selectedMachine.machine_code} - ` : ''}{selectedMachine.machine_name}</Badge>}
                        </div>
                        <div className="mt-4 grid gap-4 lg:grid-cols-3">
                          <div>
                            <Label className="text-xs uppercase tracking-[0.28em] text-slate-500">Downtime Start</Label>
                            <Input type="datetime-local" value={downtimeForm.downtime_start} onChange={(e) => setDowntimeForm((prev) => ({ ...prev, downtime_start: e.target.value }))} className="mt-2 bg-white" disabled={downtimeSaving} />
                          </div>
                          <div>
                            <Label className="text-xs uppercase tracking-[0.28em] text-slate-500">Downtime End</Label>
                            <Input type="datetime-local" value={downtimeForm.downtime_end} onChange={(e) => setDowntimeForm((prev) => ({ ...prev, downtime_end: e.target.value }))} className="mt-2 bg-white" disabled={downtimeSaving} />
                          </div>
                          <div>
                            <Label className="text-xs uppercase tracking-[0.28em] text-slate-500">Reason (Optional)</Label>
                            <Input value={downtimeForm.reason} onChange={(e) => setDowntimeForm((prev) => ({ ...prev, reason: e.target.value }))} placeholder="Breakdown, power issue, maintenance..." className="mt-2 bg-white" disabled={downtimeSaving} />
                          </div>
                        </div>
                        {downtimeError && <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{downtimeError}</div>}
                        <div className="mt-4 flex flex-wrap justify-end gap-2">
                          <Button type="button" variant="outline" onClick={closeDowntimeForm} disabled={downtimeSaving}>Cancel</Button>
                          <Button type="button" onClick={applyMachineDowntimeShift} disabled={downtimeSaving || !selectedMachine}>
                            {downtimeSaving ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <CalendarClock size={14} className="mr-1.5" />}
                            {downtimeSaving ? 'Shifting...' : 'Apply Downtime Shift'}
                          </Button>
                        </div>
                      </div>
                    )}
                    <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-300 via-slate-200 to-slate-50 px-3 py-3 shadow-sm">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <Badge className="bg-slate-900 text-white shadow-sm">Selection: {selectedRangeLabel}</Badge>
                        <Badge className="bg-emerald-100 text-emerald-800 shadow-sm">{selectedDurationLabel}</Badge>
                        <Badge className="bg-slate-700 text-white shadow-sm">Booked Hours {bookedRowsByHour.size}</Badge>
                        {downtimeHoursForDay > 0 && <Badge className="bg-red-100 text-red-700 shadow-sm">Downtime Hours {downtimeHoursForDay}</Badge>}
                        {selectionAnchor && <Badge className="bg-amber-100 text-amber-800 shadow-sm">Anchor {formatMinuteRangeLabel(selectionAnchor.startMinute)}</Badge>}
                      </div>
                    </div>
                    {selectedStep ? (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        {!selectedMachine ? (
                          <div className="text-sm text-slate-500">Pick a machine above, then click one block to start and another block to finish the booking range.</div>
                        ) : occupancyLoading ? (
                          <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-slate-400" /></div>
                        ) : (
                          <>
                            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(8, minmax(0, 1fr))' }}>
                              {Array.from({ length: 24 }, (_, hour) => {
                                const rows = bookedRowsByHour.get(hour) || []
                                const freeSegments = getFreeSegmentsForHour(hour, busyMinuteMap)
                                const hasAnyFree = freeSegments.length > 0
                                const visualSegments = buildHourVisualSegments(hour, busyMinuteMap, downtimeMinuteMap, selectedRange)
                                const disabled = isReadOnlyBoard || !selectedStep || !selectedMachine || isSelectedMachineUnavailable || !hasAnyFree
                                const tooltip = rows.length > 0
                                  ? rows.map((row) => `${row.wo_number} - ${row.process_name} - ${formatDateTime(row.scheduled_start_local)} - ${formatDateTime(row.status === 'Completed' && row.actual_end_local ? row.actual_end_local : getScheduleDisplayEndValue(row.effective_end_local || row.scheduled_end_local || row.scheduled_end))}`).join('\n')
                                  : `${formatHourLabel(hour)} - ${formatHourLabel((hour + 1) % 24)}`

                                return (
                                  <button
                                    key={hour}
                                    type="button"
                                    title={tooltip}
                                    disabled={disabled}
                                    onClick={(event) => handleHourClick(hour, event)}
                                    className={`relative aspect-square w-full overflow-hidden rounded-2xl border ${disabled ? 'border-slate-200 bg-slate-100' : 'border-slate-200 bg-white hover:border-slate-400'} transition`}
                                  >
                                    <div className="absolute inset-0 bg-slate-100" />
                                    {visualSegments.map((segment, index) => {
                                      const bgClass = segment.type === 'booked' ? 'bg-slate-900' : segment.type === 'downtime' ? 'bg-red-500' : segment.type === 'selected' ? 'bg-emerald-500' : 'bg-white'
                                      return <div key={`${hour}-${index}`} className={`absolute inset-y-0 ${bgClass}`} style={{ left: `${(segment.start / 60) * 100}%`, width: `${((segment.end - segment.start) / 60) * 100}%` }} />
                                    })}
                                    <div className="absolute inset-x-1 top-1 rounded-full bg-white/85 px-1 py-0.5 text-center text-[10px] font-bold text-slate-700">{formatHourLabel(hour)}</div>
                                  </button>
                                )
                              })}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm text-slate-500">
                              <p>Click a slot to pick the first free window, then another slot to stretch the range through available time only.</p>
                              <Button
                                type="button"
                                variant="outline"
                                onClick={clearSelectedHours}
                                disabled={!selectedRange || isReadOnlyBoard}
                                className={!selectedRange || isReadOnlyBoard ? '' : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 hover:text-white'}
                              >
                                Clear Selection
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    ) : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">Select a workflow process to open the machine-day booking board.</div>}
                    {formError && <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"><AlertCircle size={15} /> {formError}</div>}
                  </div>
                </div>
                {selectedStep && <div>
                  <div className="hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-semibold text-slate-900">Machine Day Bookings</h3><p className="mt-1 text-sm text-slate-500">This shows how the selected machine is already used on the chosen date.</p></div>
                    <div className="max-h-[340px] overflow-y-auto px-5 py-4">
                      {selectedMachine ? occupancyRows.length > 0 ? <div className="space-y-3">{occupancyRows.map((row) => <div key={row.id} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="text-sm font-semibold text-slate-900">{row.wo_number} - {row.process_name}</div><Badge className="bg-slate-900 text-white">{row.status}</Badge></div><div className="mt-1 text-sm text-slate-500">{row.item_code}</div><div className="mt-2 text-xs text-slate-500">{formatDateTime(row.scheduled_start_local)} - {formatDateTime(row.status === 'Completed' && row.actual_end_local ? row.actual_end_local : getScheduleDisplayEndValue(row.effective_end_local || row.scheduled_end_local || row.scheduled_end))}</div></div>)}</div> : isSelectedMachineUnavailable ? <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-10 text-center text-sm text-amber-800">{selectedMachineAvailability.message}</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">This machine is free for the whole selected date.</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">Search a machine to load its day occupancy.</div>}
                    </div>
                  </div>
                  <div ref={bookingCardRef} className="rounded-3xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-semibold text-slate-900">{form.editing_schedule_id ? 'Edit Booking' : 'Save Booking'}</h3><p className="mt-1 text-sm text-slate-500">Hours and dates are locked from the selected blocks. Only the minute boxes are editable, and they clamp to the latest available white window.</p></div>
                    <div className="space-y-4 px-5 py-5">
                      <div className="rounded-2xl bg-slate-50 px-4 py-4">
                        <div className="text-xs uppercase tracking-[0.28em] text-slate-400">Selected Time</div>
                        {selectedRange && selectedStartParts && selectedEndParts ? (
                          <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_32px_minmax(0,1fr)]">
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <TimeToken className="text-lg">{selectedStartParts.hourLabel}</TimeToken>
                                <span className="text-xl font-semibold text-slate-400">:</span>
                                <Input ref={startMinuteInputRef} value={startMinuteDraft || selectedStartParts.minute} onChange={(e) => handleStartMinuteChange(e.target.value)} onBlur={() => commitStartMinute()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitStartMinute() } }} className="h-14 w-24 text-center text-lg font-semibold" inputMode="numeric" disabled={isReadOnlyBoard || !minuteEditorBounds} />
                                <TimeToken className="min-w-[76px] text-sm text-slate-600">{selectedStartParts.meridian}</TimeToken>
                              </div>
                              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-center text-sm font-medium text-slate-600">{selectedStartParts.date}</div>
                            </div>
                            <div className="flex items-center justify-center text-2xl font-semibold text-slate-300">-</div>
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <TimeToken className="text-lg">{selectedEndParts.hourLabel}</TimeToken>
                                <span className="text-xl font-semibold text-slate-400">:</span>
                                <Input value={endMinuteDraft || selectedEndParts.minute} onChange={(e) => handleEndMinuteChange(e.target.value)} onBlur={() => commitEndMinute()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitEndMinute() } }} className="h-14 w-24 text-center text-lg font-semibold" inputMode="numeric" disabled={isReadOnlyBoard || !minuteEditorBounds} />
                                <TimeToken className="min-w-[76px] text-sm text-slate-600">{selectedEndParts.meridian}</TimeToken>
                              </div>
                              <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-center text-sm font-medium text-slate-600">{selectedEndParts.date}</div>
                            </div>
                          </div>
                        ) : <div className="mt-3 text-sm text-slate-500">Pick slot blocks above to load the locked date/hour boxes and editable minute fields.</div>}
                      </div>
                      <div>
                        <Label className="text-xs uppercase tracking-[0.28em] text-slate-400">Planned Operators</Label>
                        <div className="mt-2">
                          <MultiOperatorPicker
                            items={operatorOptions}
                            values={form.planned_operator_names}
                            placeholder="Search operator..."
                            searchPlaceholder="Search operator"
                            onAdd={addOperator}
                            onRemove={removeOperator}
                            getLabel={(employee) => employee.name}
                            getSearchText={(employee) => `${employee.employee_code || ''} ${employee.name || ''}`}
                            getSubtext={(employee) => employee.employee_code || employee.department || ''}
                            disabled={isReadOnlyBoard}
                          />
                        </div>
                        <div className="mt-2 text-xs text-slate-500">You can assign multiple operators. The same operator can still be saved on overlapping jobs after confirmation.</div>
                      </div>
                      <div><Label className="text-xs uppercase tracking-[0.28em] text-slate-400">Planned Qty</Label><Input type="number" min="0" max={editableMaxQty || 0} step="0.001" value={form.planned_qty} onChange={(e) => handlePlannedQtyChange(e.target.value)} placeholder={`max ${fmtQty(editableMaxQty)}`} className="mt-2" disabled={isReadOnlyBoard} /></div>
                      <div><Label className="text-xs uppercase tracking-[0.28em] text-slate-400">Notes</Label><Textarea value={form.notes} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} rows={4} placeholder="Shift remarks, setup notes, material readiness..." className="mt-2" disabled={isReadOnlyBoard} /></div>
                      {!isReadOnlyBoard && <div className="flex flex-wrap justify-end gap-2">{form.editing_schedule_id && <Button type="button" variant="outline" onClick={cancelEdit} disabled={saving}>Cancel Edit</Button>}<Button type="button" onClick={saveSchedule} disabled={saving || isSelectedMachineUnavailable} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{saving ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <CalendarClock size={14} className="mr-1.5" />}{saving ? (form.editing_schedule_id ? 'Updating...' : 'Scheduling...') : (form.editing_schedule_id ? 'Update Schedule' : 'Create Schedule')}</Button></div>}
                    </div>
                  </div>
                </div>}
                {selectedStep && <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-semibold text-slate-900">All Schedule Rows for This Line Item</h3><p className="mt-1 text-sm text-slate-500">This register now stays standard and shows every schedule row for the selected line item, no matter which process card is active above.</p></div>
                  <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Process</th><th className="px-4 py-3">Start</th><th className="px-4 py-3">End</th><th className="px-4 py-3">Machine</th><th className="px-4 py-3">Operators</th><th className="px-4 py-3 text-right">Planned</th><th className="px-4 py-3 text-right">Produced</th><th className="px-4 py-3 text-right">Balance</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody>{lineItemSchedules.length > 0 ? lineItemSchedules.map((schedule) => <tr key={schedule.id} className={`border-t border-slate-100 ${Number(form.editing_schedule_id) === Number(schedule.id) ? 'bg-blue-50' : ''}`}><td className="px-4 py-3"><div className="font-medium text-slate-800">{schedule.process_name}</div><div className="text-xs text-slate-400">{schedule.process_code || '-'}</div></td><td className="px-4 py-3 text-slate-700">{formatDateTime(schedule.scheduled_start_local || schedule.scheduled_start)}</td><td className="px-4 py-3 text-slate-700">{formatDateTime(getScheduleDisplayEndValue(schedule.scheduled_end_local || schedule.scheduled_end))}</td><td className="px-4 py-3">{schedule.machine_name}</td><td className="px-4 py-3">{formatOperatorNames(schedule.planned_operator_names || schedule.planned_operator_name || '') || '-'}</td><td className="px-4 py-3 text-right text-slate-700">{fmtQty(schedule.planned_qty)}</td><td className="px-4 py-3 text-right text-green-700">{fmtQty(schedule.actual_qty)}</td><td className="px-4 py-3 text-right text-amber-700">{fmtQty(schedule.remaining_schedule_qty)}</td><td className="px-4 py-3"><div className="flex items-center gap-2"><Badge className={schedule.status === 'Completed' ? 'bg-green-100 text-green-700' : schedule.status === 'Partially Completed' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}>{schedule.status}</Badge>{schedule.is_locked && <Badge className="bg-slate-100 text-slate-700"><Lock size={11} className="mr-1" />Started</Badge>}</div></td><td className="px-4 py-3"><div className="flex justify-end gap-2">{!isReadOnlyBoard && !schedule.is_locked && !['Cancelled', 'Voided'].includes(schedule.status) && <Button type="button" size="sm" variant="outline" onClick={() => beginEditSchedule(schedule)}><Pencil size={13} className="mr-1" />Edit</Button>}{!isReadOnlyBoard && Number(schedule.actual_qty || 0) <= 0 && !['Cancelled', 'Voided'].includes(schedule.status) && <Button type="button" size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => cancelSchedule(schedule)}><XCircle size={13} className="mr-1" />Cancel</Button>}</div></td></tr>) : <tr><td colSpan="10" className="px-4 py-8 text-center text-sm text-slate-400">No schedule rows created for this line item yet.</td></tr>}</tbody></table></div>
                </div>}
              </div>
            </div>
          </div>
        )}
      </div>

      {showDayBoard && (
        <div className="fixed inset-0 z-40 bg-slate-950/35 px-4 py-5 backdrop-blur-sm">
          <div className="mx-auto flex h-full max-w-[1500px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="border-b border-slate-200 bg-white px-5 py-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium uppercase tracking-[0.28em] text-slate-400">Production Day Board</div>
                  <h2 className="mt-1 text-2xl font-semibold text-slate-950">All Machine Schedules</h2>
                  <p className="mt-1 text-sm text-slate-500">A full-day view of every machine, current running work, future plans, logged production, and downtime marks.</p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <Label className="text-xs uppercase tracking-[0.28em] text-slate-400">Schedule Date</Label>
                    <Input type="date" value={dayBoardDate} onChange={(event) => setDayBoardDate(event.target.value)} className="mt-2 w-[190px] bg-white" />
                  </div>
                  <Button type="button" variant="outline" onClick={() => setShowDayBoard(false)} className="mb-0.5 min-h-11 border-slate-300 bg-white text-slate-900">
                    <XCircle size={16} className="mr-2" />
                    Close
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_180px]">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Schedules</div>
                  <div className="mt-1 text-2xl font-semibold text-slate-950">{dayBoardSummary.total}</div>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.18em] text-emerald-700">Logged</div>
                  <div className="mt-1 text-2xl font-semibold text-emerald-800">{dayBoardSummary.logged}</div>
                </div>
                <div className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.18em] text-orange-700">Running</div>
                  <div className="mt-1 text-2xl font-semibold text-orange-800">{dayBoardSummary.running}</div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Future</div>
                  <div className="mt-1 text-2xl font-semibold text-slate-700">{dayBoardSummary.future}</div>
                </div>
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.18em] text-red-700">Downtime</div>
                  <div className="mt-1 text-2xl font-semibold text-red-800">{dayBoardSummary.downtime}</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium">
                <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">Green = Production logged</span>
                <span className="rounded-full bg-orange-100 px-3 py-1.5 text-orange-800">Orange = Running / due</span>
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">Grey = Future</span>
                <span className="rounded-full bg-red-100 px-3 py-1.5 text-red-700">Red line = Downtime</span>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-slate-50">
              {dayBoardLoading ? (
                <div className="flex h-full items-center justify-center text-slate-500">
                  <Loader2 size={22} className="mr-2 animate-spin" />
                  Loading all machine schedules...
                </div>
              ) : dayBoardError ? (
                <div className="m-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{dayBoardError}</div>
              ) : (
                <div className="min-w-[1180px] p-5">
                  <div className="sticky top-0 z-10 grid grid-cols-[250px_minmax(900px,1fr)] border-b border-slate-200 bg-slate-50 pb-2">
                    <div className="px-3 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Machine</div>
                    <div className="grid overflow-hidden rounded-xl border border-slate-200 bg-white" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
                      {Array.from({ length: 24 }, (_, hour) => (
                        <div key={hour} className="border-r border-slate-100 px-1 py-2 text-center text-[10px] font-semibold text-slate-500 last:border-r-0">{formatHourLabel(hour)}</div>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-slate-200">
                    {dayBoardMachines.length > 0 ? dayBoardMachines.map((machine) => {
                      const machineSchedules = machine.schedules || []
                      const machineAvailability = getMachineAvailability(machine)
                      return (
                        <div key={machine.id} className="grid grid-cols-[250px_minmax(900px,1fr)] bg-white/80">
                          <div className="border-r border-slate-200 px-3 py-4">
                            <div className="truncate text-sm font-semibold text-slate-950">{machine.machine_code ? `${machine.machine_code} - ` : ''}{machine.machine_name}</div>
                            <div className="mt-1 truncate text-xs text-slate-500">{machine.category || machine.location || 'Machine'}</div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${getMachineStatusChipClass(machine)}`}>{machineAvailability.label || 'Available'}</span>
                              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{machineSchedules.length} schedule{machineSchedules.length === 1 ? '' : 's'}</span>
                            </div>
                          </div>
                          <div className="relative min-h-[86px] bg-white">
                            <div className="absolute inset-0 grid" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
                              {Array.from({ length: 24 }, (_, hour) => <div key={hour} className="border-r border-slate-100 last:border-r-0" />)}
                            </div>
                            {machineSchedules.length === 0 ? (
                              <div className="relative flex h-[86px] items-center px-4 text-sm text-slate-400">No schedules for this date.</div>
                            ) : machineSchedules.map((schedule) => {
                              const range = getTimelineRangeForDate(schedule.scheduled_start_local || schedule.scheduled_start, schedule.effective_end_local || schedule.scheduled_end_local || schedule.scheduled_end, dayBoardDate)
                              if (!range) return null
                              const state = getDayScheduleState(schedule)
                              const downtimeRange = getTimelineRangeForDate(schedule.downtime_start_local || schedule.downtime_start, schedule.downtime_end_local || schedule.downtime_end, dayBoardDate)
                              const title = `${schedule.wo_number} / #${schedule.sr_no} ${schedule.item_code} / ${schedule.process_name}\n${formatDateTime(schedule.scheduled_start_local || schedule.scheduled_start)} - ${formatDateTime(getScheduleDisplayEndValue(schedule.effective_end_local || schedule.scheduled_end_local || schedule.scheduled_end))}\nPlanned ${fmtQty(schedule.planned_qty)} | Produced ${fmtQty(schedule.actual_qty)}`
                              return (
                                <div key={schedule.id}>
                                  <div
                                    title={title}
                                    className={`absolute top-4 h-[54px] overflow-hidden rounded-xl border px-3 py-2 ${state.blockClass}`}
                                    style={{ left: range.left, width: range.width }}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${state.pillClass}`}>{state.label}</span>
                                      <span className="truncate text-xs font-semibold">{schedule.wo_number}</span>
                                    </div>
                                    <div className="mt-1 truncate text-xs">{schedule.process_name} / #{schedule.sr_no} {schedule.item_code}</div>
                                    <div className="mt-0.5 truncate text-[10px] opacity-75">{formatDateTime(schedule.scheduled_start_local || schedule.scheduled_start)} - {formatDateTime(getScheduleDisplayEndValue(schedule.effective_end_local || schedule.scheduled_end_local || schedule.scheduled_end))}</div>
                                  </div>
                                  {downtimeRange && (
                                    <div
                                      title={`Downtime: ${formatDateTime(schedule.downtime_start_local || schedule.downtime_start)} - ${formatDateTime(schedule.downtime_end_local || schedule.downtime_end)}${schedule.downtime_reason ? `\n${schedule.downtime_reason}` : ''}`}
                                      className="absolute top-1 h-2 rounded-full bg-red-500"
                                      style={{ left: downtimeRange.left, width: downtimeRange.width }}
                                    />
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    }) : (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-400">No machines found.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
