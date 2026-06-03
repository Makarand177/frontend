'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Clock3, Pencil, Save, Search, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { API, MONTHS, currentMonth, currentYear, formatCurrency, formatDate, SearchablePicker, StatCard, todayStr, yearOptions } from './hrShared'
import { toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

const MINUTES_IN_DAY = 24 * 60

function buildForm(seed = {}) {
    return {
        id: seed.id || null,
        employee_id: seed.employee_id ? String(seed.employee_id) : '',
        ot_date: seed.ot_date ? toDateInputValue(seed.ot_date) : todayStr(),
        start_time: seed.start_time ? String(seed.start_time).slice(0, 5) : '',
        end_time: seed.end_time ? String(seed.end_time).slice(0, 5) : '',
        ot_rate: seed.ot_rate || '',
        ot_amount: seed.ot_amount === 0 || seed.ot_amount ? String(seed.ot_amount) : '',
        remarks: seed.remarks || ''
    }
}

function timeToMinutes(value) {
    const match = String(value || '').match(/^(\d{2}):(\d{2})/)
    if (!match) return null
    return (Number(match[1]) * 60) + Number(match[2])
}

function minutesToTime(minutes) {
    const normalized = ((Math.max(0, Number(minutes) || 0) % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY
    return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`
}

function buildSegments(startTime, endTime, overrideMinutes = null) {
    const startMinute = timeToMinutes(startTime)
    if (startMinute === null) return []
    const override = Number(overrideMinutes)
    if (Number.isFinite(override) && override > 0) {
        const safeDuration = Math.min(Math.round(override), MINUTES_IN_DAY)
        const rawEnd = startMinute + safeDuration
        if (rawEnd <= MINUTES_IN_DAY) return [{ startMinute, endMinute: rawEnd }]
        return [
            { startMinute, endMinute: MINUTES_IN_DAY },
            { startMinute: 0, endMinute: rawEnd - MINUTES_IN_DAY }
        ]
    }
    const endMinute = timeToMinutes(endTime)
    if (endMinute === null || startMinute === endMinute) return []
    if (endMinute > startMinute) return [{ startMinute, endMinute }]
    return [
        { startMinute, endMinute: MINUTES_IN_DAY },
        { startMinute: 0, endMinute }
    ]
}

function getDurationMinutes(startTime, endTime, overrideMinutes = null) {
    return buildSegments(startTime, endTime, overrideMinutes).reduce((acc, segment) => acc + (segment.endMinute - segment.startMinute), 0)
}

function buildBusyMinuteMap(segments) {
    const map = Array.from({ length: MINUTES_IN_DAY }, () => false)
    segments.forEach((segment) => {
        for (let minute = segment.startMinute; minute < Math.min(segment.endMinute, MINUTES_IN_DAY); minute += 1) {
            map[minute] = true
        }
    })
    return map
}

function getFreeSegmentsForHour(hour, occupiedMap) {
    const hourStart = hour * 60
    const hourEnd = hourStart + 60
    const segments = []
    let cursor = hourStart
    while (cursor < hourEnd) {
        while (cursor < hourEnd && occupiedMap[cursor]) cursor += 1
        if (cursor >= hourEnd) break
        const segmentStart = cursor
        while (cursor < hourEnd && !occupiedMap[cursor]) cursor += 1
        segments.push({ startMinute: segmentStart, endMinute: cursor })
    }
    return segments
}

function getClickedFreeSegment(hour, event, occupiedMap) {
    const freeSegments = getFreeSegmentsForHour(hour, occupiedMap)
    if (!freeSegments.length) return null
    const rect = event.currentTarget.getBoundingClientRect()
    const relativeX = Math.max(0, Math.min(event.clientX - rect.left, rect.width))
    const clickedMinute = (hour * 60) + Math.min(59, Math.floor((relativeX / Math.max(rect.width, 1)) * 60))
    return freeSegments.find((segment) => clickedMinute >= segment.startMinute && clickedMinute < segment.endMinute) || null
}

function getForwardContinuousFreeEnd(startMinute, occupiedMap) {
    let cursor = Math.max(0, startMinute)
    while (cursor < MINUTES_IN_DAY && !occupiedMap[cursor]) cursor += 1
    return cursor
}

function getBackwardContinuousFreeStart(endMinute, occupiedMap) {
    let cursor = Math.min(endMinute - 1, MINUTES_IN_DAY - 1)
    while (cursor >= 0 && !occupiedMap[cursor]) cursor -= 1
    return cursor + 1
}

function buildSelectedRange(startTime, endTime, overrideMinutes = null) {
    const segments = buildSegments(startTime, endTime, overrideMinutes)
    if (!segments.length) return null
    if (segments.length === 1) return segments[0]
    return null
}

function buildHourVisualSegments(hour, shiftMap, otMap, selectedRange) {
    const hourStart = hour * 60
    const hourEnd = hourStart + 60
    const segments = []
    let currentType = null
    let segmentStart = hourStart

    for (let minute = hourStart; minute < hourEnd; minute += 1) {
        const type = selectedRange && minute >= selectedRange.startMinute && minute < selectedRange.endMinute
            ? 'selected'
            : otMap[minute]
                ? 'ot'
                : shiftMap[minute]
                    ? 'shift'
                    : 'free'
        if (currentType === null) {
            currentType = type
            segmentStart = minute
        } else if (currentType !== type) {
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

function formatHourLabel(hour) {
    const normalized = ((hour % 24) + 24) % 24
    return `${normalized % 12 || 12} ${normalized >= 12 ? 'PM' : 'AM'}`
}

function formatDuration(startTime, endTime, overrideMinutes = null) {
    const totalMinutes = getDurationMinutes(startTime, endTime, overrideMinutes)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    if (!totalMinutes) return '0 min'
    if (hours && minutes) return `${hours}h ${minutes}m`
    if (hours) return `${hours} hour${hours > 1 ? 's' : ''}`
    return `${minutes} min`
}

function roundCurrency(value) {
    const number = Number(value)
    if (!Number.isFinite(number)) return 0
    return Math.round(number * 100) / 100
}

function calculateOtAmount(startTime, endTime, otRate, overrideMinutes = null) {
    const totalMinutes = getDurationMinutes(startTime, endTime, overrideMinutes)
    const rate = Number(otRate)
    if (!totalMinutes || !Number.isFinite(rate)) return ''
    return String(roundCurrency((totalMinutes / 60) * rate))
}

function getIsoDate(value) {
    // Use the timezone-aware helper so date columns (which arrive as midnight-local JS Dates
    // and serialize to one-day-back UTC ISO) come back as the user's local YYYY-MM-DD.
    return toDateInputValue(value)
}

export default function OvertimeGrid() {
    const [employees, setEmployees] = useState([])
    const [records, setRecords] = useState([])
    const [summary, setSummary] = useState({ total_entries: 0, total_hours: 0, total_amount: 0 })
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [dayBoardLoading, setDayBoardLoading] = useState(false)
    const [month, setMonth] = useState(String(currentMonth()))
    const [year, setYear] = useState(String(currentYear()))
    const [search, setSearch] = useState('')
    const [form, setForm] = useState(buildForm())
    const [dayBoard, setDayBoard] = useState(null)
    const [selectionAnchor, setSelectionAnchor] = useState(null)
    const [editGlow, setEditGlow] = useState(false)
    const [amountManualOverride, setAmountManualOverride] = useState(false)
    const [selectedMinutesOverride, setSelectedMinutesOverride] = useState(null)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)
    const formCardRef = useRef(null)
    const startTimeInputRef = useRef(null)

    useEffect(() => {
        fetchEmployees()
    }, [])

    useEffect(() => {
        if (!form.employee_id || !form.ot_date) {
            setDayBoard(null)
            return
        }
        loadDayBoard(form.employee_id, form.ot_date)
    }, [form.employee_id, form.ot_date])

    useEffect(() => {
        if (amountManualOverride) return
        const nextAmount = calculateOtAmount(form.start_time, form.end_time, form.ot_rate, selectedMinutesOverride)
        setForm((prev) => (prev.ot_amount === nextAmount ? prev : { ...prev, ot_amount: nextAmount }))
    }, [amountManualOverride, form.start_time, form.end_time, form.ot_rate, selectedMinutesOverride])

    async function fetchEmployees() {
        try {
            const response = await fetch(`${API}/employees?status=Active`)
            const data = await response.json()
            if (data.success) setEmployees((data.data || []).map((employee) => ({ ...employee, id: String(employee.id) })))
        } catch (error) {
            console.error(error)
        }
    }

    const fetchRegister = useCallback(async (nextSearch = search) => {
        try {
            setLoading(true)
            const params = new URLSearchParams({ month, year })
            if (nextSearch) params.set('search', nextSearch)
            const response = await fetch(`${API}/overtime/register?${params.toString()}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load OT register.')
            setRecords(data.data || [])
            setSummary(data.summary || { total_entries: 0, total_hours: 0, total_amount: 0 })
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }, [month, search, year])

    useEffect(() => {
        fetchRegister()
    }, [fetchRegister])

    useEffect(() => {
        if (!form.id) return undefined
        formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        setEditGlow(true)
        const focusTimer = setTimeout(() => {
            startTimeInputRef.current?.focus()
            startTimeInputRef.current?.select?.()
        }, 320)
        const glowTimer = setTimeout(() => setEditGlow(false), 1800)
        return () => {
            clearTimeout(focusTimer)
            clearTimeout(glowTimer)
        }
    }, [form.id])

    async function loadDayBoard(employeeId, otDate) {
        try {
            setDayBoardLoading(true)
            const response = await fetch(`${API}/overtime/day-board?employee_id=${employeeId}&ot_date=${otDate}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load OT day board.')
            setDayBoard(data.data)
        } catch (error) {
            console.error(error)
            setDayBoard(null)
        } finally {
            setDayBoardLoading(false)
        }
    }

    function handleEmployeeSelect(value, item) {
        setSelectionAnchor(null)
        setAmountManualOverride(false)
        setSelectedMinutesOverride(null)
        setForm((prev) => ({
            ...prev,
            employee_id: value,
            ot_rate: item?.ot_rate_per_hour || prev.ot_rate,
            start_time: '',
            end_time: ''
        }))
    }

    function clearSelection() {
        setSelectionAnchor(null)
        setAmountManualOverride(false)
        setSelectedMinutesOverride(null)
        setForm((prev) => ({ ...prev, start_time: '', end_time: '', ot_amount: '' }))
    }

    function resetForm() {
        setSelectionAnchor(null)
        setEditGlow(false)
        setAmountManualOverride(false)
        setSelectedMinutesOverride(null)
        setForm(buildForm({ employee_id: form.employee_id, ot_date: form.ot_date, ot_rate: form.ot_rate }))
    }

    function applyMinuteRange(startMinute, endMinute) {
        setSelectedMinutesOverride(Math.max(0, endMinute - startMinute))
        setForm((prev) => ({
            ...prev,
            start_time: minutesToTime(startMinute),
            end_time: minutesToTime(Math.max(startMinute, endMinute - 1))
        }))
    }

    async function openAuditTrail(record) {
        if (!record?.id) return
        try {
            const response = await fetch(`${API}/audit-log?table_name=hr_overtime_entries&record_id=${record.id}`)
            const data = await response.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditTrail(true)
            }
        } catch (error) {
            console.error(error)
        }
    }

    function handleHourClick(hour, event) {
        const clickedSegment = getClickedFreeSegment(hour, event, occupiedMap)
        if (!clickedSegment) return

        if (!selectionAnchor) {
            setSelectionAnchor(clickedSegment)
            applyMinuteRange(clickedSegment.startMinute, clickedSegment.endMinute)
            return
        }

        if (clickedSegment.startMinute >= selectionAnchor.startMinute) {
            const maxEnd = getForwardContinuousFreeEnd(selectionAnchor.startMinute, occupiedMap)
            applyMinuteRange(selectionAnchor.startMinute, Math.min(clickedSegment.endMinute, maxEnd))
        } else {
            const minStart = getBackwardContinuousFreeStart(selectionAnchor.endMinute, occupiedMap)
            applyMinuteRange(Math.max(clickedSegment.startMinute, minStart), selectionAnchor.endMinute)
        }
        setSelectionAnchor(null)
    }

    async function submitOtEntry(allowAttendanceOverride = false) {
        const response = await fetch(form.id ? `${API}/overtime/register/${form.id}` : `${API}/overtime/register`, {
            method: form.id ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...form,
                employee_id: Number(form.employee_id),
                allow_attendance_override: allowAttendanceOverride,
                allow_ot_override: allowAttendanceOverride,
                ot_minutes_override: selectedMinutesOverride
            })
        })
        const data = await response.json()

        if (!data.success && data.code === 'OT_CONFIRM_REQUIRED') {
            const proceed = await confirm({
                title: 'Confirm OT entry',
                message: data.warning?.message || data.error || 'This OT entry needs confirmation before saving. Do you still want to continue?',
                danger: false,
                confirmText: 'Continue',
                cancelText: 'Cancel'
            })
            if (!proceed) return { cancelled: true }
            return submitOtEntry(true)
        }

        return { data }
    }

    async function saveEntry(event) {
        event.preventDefault()
        if (!form.employee_id) {
            toast.warning('Select an employee first.')
            return
        }
        const employeeJoiningDate = getIsoDate(selectedEmployee?.joining_date)
        const employeeExitDate = getIsoDate(selectedEmployee?.exit_date)
        if (employeeJoiningDate && form.ot_date < employeeJoiningDate) {
            toast.warning(`OT date cannot be before joining date (${employeeJoiningDate}).`)
            return
        }
        if (employeeExitDate && form.ot_date > employeeExitDate) {
            toast.warning(`OT date cannot be after exit date (${employeeExitDate}).`)
            return
        }
        if (!form.start_time || !form.end_time) {
            toast.warning('Select or enter OT start and end time.')
            return
        }

        try {
            setSaving(true)
            const { data, cancelled } = await submitOtEntry(false)
            if (cancelled) return
            if (!data.success) throw new Error(data.error || 'Failed to save OT entry.')
            const employeeId = form.employee_id
            const otDate = form.ot_date
            setEditGlow(false)
            setAmountManualOverride(false)
            setSelectedMinutesOverride(null)
            setForm(buildForm({ employee_id: employeeId, ot_date: otDate, ot_rate: form.ot_rate }))
            setSelectionAnchor(null)
            await loadDayBoard(employeeId, otDate)
            await fetchRegister()
        } catch (error) {
            toast.error(error.message || 'Failed to save OT entry.')
        } finally {
            setSaving(false)
        }
    }

    const selectedRange = useMemo(() => buildSelectedRange(form.start_time, form.end_time, selectedMinutesOverride), [form.start_time, form.end_time, selectedMinutesOverride])
    const shiftSegments = useMemo(() => (dayBoard?.blocked_segments || []).filter(Boolean), [dayBoard])
    const otSegments = useMemo(() => {
        const entries = dayBoard?.entries || []
        return entries
            .filter((entry) => String(entry.id) !== String(form.id))
            .flatMap((entry) => buildSegments(entry.start_time, entry.end_time, entry.ot_minutes))
    }, [dayBoard, form.id])
    const shiftMap = useMemo(() => buildBusyMinuteMap(shiftSegments), [shiftSegments])
    const otMap = useMemo(() => buildBusyMinuteMap(otSegments), [otSegments])
    const occupiedMap = useMemo(() => shiftMap.map((value, index) => value || otMap[index]), [shiftMap, otMap])
    const selectedDuration = useMemo(() => formatDuration(form.start_time, form.end_time, selectedMinutesOverride), [form.start_time, form.end_time, selectedMinutesOverride])
    const selectedEmployee = employees.find((employee) => String(employee.id) === String(form.employee_id))
    const selectedJoiningDate = getIsoDate(selectedEmployee?.joining_date)
    const selectedExitDate = getIsoDate(selectedEmployee?.exit_date)

    function clearFilters() {
        setSearch('')
        setMonth(String(currentMonth()))
        setYear(String(currentYear()))
        fetchRegister('')
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Overtime Register</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Employee-day OT scheduler board with normal shift blocking, existing OT highlighting, and exact start/end capture.
                    </p>
                </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <StatCard title="Entries" value={summary.total_entries} helper="Rows in current period" tone="slate" />
                <StatCard title="OT Hours" value={summary.total_hours} helper="Current month OT" tone="amber" />
                <StatCard title="OT Amount" value={formatCurrency(summary.total_amount)} helper="Payroll-linked value" tone="emerald" />
            </div>

            <Card
                ref={formCardRef}
                className={`border-slate-200 transition-all duration-300 ${editGlow ? 'ring-2 ring-amber-300 ring-offset-2 shadow-lg shadow-amber-100/60' : ''}`}
            >
                <CardHeader><CardTitle>{form.id ? 'Edit OT Entry' : 'Plan OT Entry'}</CardTitle></CardHeader>
                <CardContent className="space-y-5">
                    {form.id ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                            Editing OT entry #{form.id}. Update it here or cancel edit to return to new entry mode.
                        </div>
                    ) : null}
                    <form onSubmit={saveEntry} className="grid gap-4 xl:grid-cols-7">
                        <div className="xl:col-span-2">
                            <Label>Employee</Label>
                            <div className="mt-1">
                                <SearchablePicker
                                    items={employees}
                                    value={form.employee_id}
                                    placeholder="Search employee..."
                                    searchPlaceholder="Search employees"
                                    onSelect={handleEmployeeSelect}
                                    getLabel={(item) => item.name}
                                    getSearchText={(item) => `${item.name} ${item.employee_code || ''} ${item.department || ''}`}
                                    getSubtext={(item) => [item.employee_code, item.department, item.default_shift_label].filter(Boolean).join(' • ')}
                                />
                            </div>
                        </div>
                        <div>
                            <Label>Date</Label>
                            <Input type="date" min={selectedJoiningDate || undefined} max={selectedExitDate || undefined} value={form.ot_date} onChange={(event) => { setSelectionAnchor(null); setForm((prev) => ({ ...prev, ot_date: event.target.value, start_time: '', end_time: '' })) }} className="mt-1" />
                            {selectedJoiningDate ? <div className="mt-1 text-xs text-slate-500">Joining date: {selectedJoiningDate}</div> : null}
                        </div>
                        <div>
                            <Label>Start Time</Label>
                            <Input
                                ref={startTimeInputRef}
                                type="time"
                                value={form.start_time}
                                onChange={(event) => {
                                    setSelectedMinutesOverride(null)
                                    setForm((prev) => ({ ...prev, start_time: event.target.value }))
                                }}
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label>End Time</Label>
                            <Input
                                type="time"
                                value={form.end_time}
                                onChange={(event) => {
                                    setSelectedMinutesOverride(null)
                                    setForm((prev) => ({ ...prev, end_time: event.target.value }))
                                }}
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label>OT Rate</Label>
                            <Input
                                type="number"
                                step="0.01"
                                value={form.ot_rate}
                                onChange={(event) => {
                                    setForm((prev) => ({ ...prev, ot_rate: event.target.value }))
                                }}
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label>OT Amount</Label>
                            <Input
                                type="number"
                                step="0.01"
                                value={form.ot_amount}
                                onChange={(event) => {
                                    setAmountManualOverride(true)
                                    setForm((prev) => ({ ...prev, ot_amount: event.target.value }))
                                }}
                                className="mt-1"
                            />
                        </div>
                        <div className="xl:col-span-5">
                            <Label>Remarks</Label>
                            <Textarea value={form.remarks} onChange={(event) => setForm((prev) => ({ ...prev, remarks: event.target.value }))} className="mt-1 min-h-[92px]" placeholder="Month-end rush, dispatch loading, breakdown recovery, or shift extension note..." />
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 xl:col-span-2">
                            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Selected Window</div>
                            <div className="mt-2 text-lg font-semibold text-slate-900">{form.start_time && form.end_time ? `${form.start_time} - ${form.end_time}` : 'No time selected'}</div>
                            <div className="mt-1 text-sm text-slate-500">{selectedDuration}</div>
                            <div className="mt-3 text-sm text-slate-600">
                                Auto calc: <span className="font-semibold text-slate-900">{formatCurrency(calculateOtAmount(form.start_time, form.end_time, form.ot_rate, selectedMinutesOverride) || 0)}</span>
                                {amountManualOverride ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">Manual override</span> : null}
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                                {form.id ? <Button type="button" variant="outline" onClick={resetForm}>Cancel Edit</Button> : null}
                                <Button type="button" variant="outline" onClick={clearSelection}>Clear Selection</Button>
                                <Button type="submit" disabled={saving}>
                                    <Save size={16} className="mr-2" /> {saving ? 'Saving...' : (form.id ? 'Update OT' : 'Save OT')}
                                </Button>
                            </div>
                        </div>
                    </form>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        {dayBoardLoading ? (
                            <div className="text-sm text-slate-500">Loading employee-day OT board...</div>
                        ) : !form.employee_id ? (
                            <div className="text-sm text-slate-500">Select an employee to open the OT day board.</div>
                        ) : dayBoard ? (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                    <div className="rounded-full bg-white px-3 py-1.5 font-medium text-slate-700">{dayBoard.employee?.name || selectedEmployee?.name}</div>
                                    <div className="rounded-full bg-blue-50 px-3 py-1.5 font-medium text-blue-700">Attendance: {dayBoard.attendance?.attendance_code || '-'}</div>
                                    <div className="rounded-full bg-amber-50 px-3 py-1.5 font-medium text-amber-700">Shift: {dayBoard.effective_shift ? `${dayBoard.effective_shift.shift_name} (${dayBoard.effective_shift.start_time} - ${dayBoard.effective_shift.end_time})` : 'No normal shift block'}</div>
                                    <div className="rounded-full bg-emerald-50 px-3 py-1.5 font-medium text-emerald-700">Current selection: {selectedDuration}</div>
                                </div>
                                {dayBoard.ot_requires_confirmation ? (
                                    <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                        <AlertCircle size={16} />
                                        {dayBoard.ot_warning_message || 'This date has an attendance warning. OT can still be saved after confirmation.'}
                                    </div>
                                ) : dayBoard.attendance?.attendance_code === 'HD' ? (
                                    <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                                        <AlertCircle size={16} />
                                        Half Day does not have an exact work window yet, so normal hours are not auto-blocked for this row. Please save carefully.
                                    </div>
                                ) : null}
                            </div>
                        ) : (
                            <div className="text-sm text-slate-500">OT board could not be loaded for this employee/date.</div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Employee Day Board</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-2 text-xs font-medium">
                        <div className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">White = Free</div>
                        <div className="rounded-full bg-slate-300 px-3 py-1.5 text-slate-700">Grey = Normal Shift</div>
                        <div className="rounded-full bg-slate-900 px-3 py-1.5 text-white">Black = Existing OT</div>
                        <div className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-700">Green = Selected OT</div>
                    </div>
                    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(8, minmax(0, 1fr))' }}>
                        {Array.from({ length: 24 }, (_, hour) => {
                            const visualSegments = buildHourVisualSegments(hour, shiftMap, otMap, selectedRange)
                            const hasFree = getFreeSegmentsForHour(hour, occupiedMap).length > 0
                            const disabled = !form.employee_id || !hasFree
                            return (
                                <button
                                    key={hour}
                                    type="button"
                                    disabled={disabled}
                                    onClick={(event) => handleHourClick(hour, event)}
                                    className={`relative aspect-square overflow-hidden rounded-2xl border ${disabled ? 'border-slate-200 bg-slate-100' : 'border-slate-200 bg-white hover:border-slate-400'} transition`}
                                >
                                    <div className="absolute inset-0 bg-white" />
                                    {visualSegments.map((segment, index) => {
                                        const bgClass = segment.type === 'selected'
                                            ? 'bg-emerald-500'
                                            : segment.type === 'ot'
                                                ? 'bg-slate-900'
                                                : segment.type === 'shift'
                                                    ? 'bg-slate-300'
                                                    : 'bg-white'
                                        return (
                                            <div
                                                key={`${hour}-${index}`}
                                                className={`absolute inset-y-0 ${bgClass}`}
                                                style={{ left: `${(segment.start / 60) * 100}%`, width: `${((segment.end - segment.start) / 60) * 100}%` }}
                                            />
                                        )
                                    })}
                                    <div className="absolute inset-x-1 top-1 rounded-full bg-white/85 px-1 py-0.5 text-center text-[10px] font-bold text-slate-700">{formatHourLabel(hour)}</div>
                                </button>
                            )
                        })}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Clock3 size={15} />
                        Click once to anchor a free OT slot, then click again to stretch the range through continuous free time only.
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader className="pb-3">
                    <CardTitle className="text-xl">Filter OT Entries</CardTitle>
                    <p className="text-sm text-slate-500">
                        Narrow OT history by employee, department, month, and year before reviewing or editing rows.
                    </p>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,2.1fr)_180px_140px_auto_auto]">
                        <div>
                            <Label>Search Employee / Department</Label>
                            <div className="mt-1">
                                <Input
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    onKeyDown={(event) => event.key === 'Enter' && fetchRegister(event.currentTarget.value)}
                                    placeholder="Search employee or department..."
                                />
                            </div>
                        </div>
                        <div>
                            <Label>Month</Label>
                            <Select value={month} onValueChange={setMonth}>
                                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                <SelectContent>{MONTHS.map((label, index) => <SelectItem key={label} value={String(index + 1)}>{label}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label>Year</Label>
                            <Select value={year} onValueChange={setYear}>
                                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                <SelectContent>{yearOptions().map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-end">
                            <Button variant="outline" onClick={() => fetchRegister(search)} className="w-full">
                                <Search size={16} className="mr-2" /> Search
                            </Button>
                        </div>
                        <div className="flex items-end">
                            <Button variant="ghost" onClick={clearFilters} className="w-full text-slate-600">
                                Clear Filters
                            </Button>
                        </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                        Current OT list view: <span className="font-medium text-slate-900">{MONTHS[Number(month) - 1]} {year}</span>
                        {search ? <span className="text-slate-500"> • Search: &quot;{search}&quot;</span> : null}
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>OT Entries</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? (
                        <div className="py-14 text-center text-sm text-slate-500">Loading OT register...</div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-gray-50">
                                    <TableHead>Date</TableHead>
                                    <TableHead>Employee</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Time Window</TableHead>
                                    <TableHead className="text-right">Hours</TableHead>
                                    <TableHead className="text-right">Rate</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                    <TableHead>Remarks</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {records.length === 0 ? (
                                    <TableRow><TableCell colSpan={9} className="py-14 text-center text-slate-500">No OT entries found for this period.</TableCell></TableRow>
                                ) : records.map((record) => (
                                    <TableRow key={record.id}>
                                        <TableCell>{formatDate(record.ot_date)}</TableCell>
                                        <TableCell>
                                            <div className="font-medium text-slate-900">{record.employee_name}</div>
                                            <div className="text-xs text-slate-500">{record.employee_code}</div>
                                        </TableCell>
                                        <TableCell>{record.department || '-'}</TableCell>
                                        <TableCell>{record.start_time && record.end_time ? `${String(record.start_time).slice(0, 5)} - ${String(record.end_time).slice(0, 5)}` : '-'}</TableCell>
                                        <TableCell className="text-right font-medium">{record.ot_hours}</TableCell>
                                        <TableCell className="text-right">{formatCurrency(record.effective_ot_rate)}</TableCell>
                                        <TableCell className="text-right font-semibold">{formatCurrency(record.ot_amount)}</TableCell>
                                        <TableCell>{record.remarks || '-'}</TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => openAuditTrail(record)}
                                                >
                                                    <History size={14} className="mr-2" /> Audit
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSelectionAnchor(null)
                                                        setEditGlow(false)
                                                        const seededForm = buildForm({
                                                            ...record,
                                                            employee_id: String(record.employee_id),
                                                            ot_rate: record.effective_ot_rate || record.ot_rate,
                                                            ot_amount: record.ot_amount
                                                        })
                                                        const computedAmount = calculateOtAmount(
                                                            seededForm.start_time,
                                                            seededForm.end_time,
                                                            seededForm.ot_rate,
                                                            record.ot_minutes
                                                        )
                                                        const exactMinutes = getDurationMinutes(seededForm.start_time, seededForm.end_time)
                                                        const inferredMinutesOverride = Number(record.ot_minutes) > 0 && Number(record.ot_minutes) !== exactMinutes
                                                            ? Number(record.ot_minutes)
                                                            : null
                                                        setSelectedMinutesOverride(inferredMinutesOverride)
                                                        setAmountManualOverride(
                                                            seededForm.ot_amount !== '' &&
                                                            roundCurrency(seededForm.ot_amount) !== roundCurrency(computedAmount || 0)
                                                        )
                                                        setForm(buildForm({
                                                            ...record,
                                                            employee_id: String(record.employee_id),
                                                            ot_rate: record.effective_ot_rate || record.ot_rate,
                                                            ot_amount: record.ot_amount
                                                        }))
                                                    }}
                                                >
                                                    <Pencil size={14} className="mr-2" /> Edit
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title="Overtime Audit Trail"
                auditTrail={auditTrail}
            />
        </div>
    )
}
