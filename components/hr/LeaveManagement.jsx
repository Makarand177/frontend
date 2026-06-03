'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock3, Pencil, Plus, Save, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { API, currentMonth, currentYear, formatDate, SearchablePicker, SHIFT_OPTIONS, StatCard, ToggleChipGroup, WEEKDAY_OPTIONS } from './hrShared'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

const LEAVE_PAYROLL_OPTIONS = [
    { value: 'PL', label: 'Paid Leave', helper: 'Does not reduce salary' },
    { value: 'LWP', label: 'Leave Without Pay', helper: 'Reduces salary' }
]

const ATTENDANCE_LEAVE_REFERENCE = [
    { code: 'A', label: 'Absent', impact: 'Reduces salary', helper: 'Attendance-only code. Not tracked as leave balance.' },
    { code: 'PL', label: 'Paid Leave', impact: 'No salary cut', helper: 'Use this payroll bucket for paid leave balances.' },
    { code: 'LWP', label: 'Leave Without Pay', impact: 'Reduces salary', helper: 'Use this payroll bucket for unpaid leave balances.' }
]

function buildTypeForm(seed = {}) {
    const payrollCode = seed.payroll_code || (seed.is_paid === false ? 'LWP' : 'PL')
    return {
        id: seed.id || null,
        leave_code: seed.leave_code || '',
        leave_name: seed.leave_name || '',
        payroll_code: payrollCode,
        yearly_allowance: seed.yearly_allowance || '',
        carry_forward_limit: seed.carry_forward_limit || '',
        color_hex: seed.color_hex || '#0f766e',
        is_paid: payrollCode !== 'LWP',
        is_active: seed.is_active !== false
    }
}

function buildLedgerForm(seed = {}) {
    return {
        id: seed.id || null,
        employee_id: seed.employee_id || '',
        leave_type_id: seed.leave_type_id || '',
        entry_date: normalizeDateInputValue(seed.entry_date) || todayDateInput(),
        entry_kind: seed.entry_kind || 'Used',
        quantity: seed.quantity || '',
        remarks: seed.remarks || ''
    }
}

function normalizeLedgerQuantityInput(rawValue) {
    if (rawValue === '' || rawValue === null || typeof rawValue === 'undefined') return ''
    const numeric = Number(rawValue)
    if (!Number.isFinite(numeric) || numeric <= 0) return ''
    if (numeric >= 1) return '1'
    return '0.5'
}

function buildLedgerFilters(seed = {}) {
    return {
        employee_id: seed.employee_id || '',
        leave_type_id: seed.leave_type_id || 'all',
        entry_kind: seed.entry_kind || 'all',
        month: seed.month || 'all',
        year: seed.year || String(currentYear()),
        page: seed.page || 1,
        page_size: seed.page_size || 20
    }
}

function normalizeDateInputValue(value) {
    if (!value) return ''
    const text = String(value)
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (match) return `${match[1]}-${match[2]}-${match[3]}`
    return ''
}

function getIsoDate(value) {
    // Use the timezone-aware helper so date columns (which arrive as midnight-local JS Dates
    // and serialize to one-day-back UTC ISO) come back as the user's local YYYY-MM-DD.
    return toDateInputValue(value)
}

function buildDefaultShiftSettings() {
    return {
        weekly_off_days: 'Sunday',
        shifts: SHIFT_OPTIONS.map((item, index) => ({
            shift_code: item.value,
            shift_name: item.label,
            start_time: index === 0 ? '09:00' : index === 1 ? '14:00' : '22:00',
            end_time: index === 0 ? '18:00' : index === 1 ? '22:00' : '06:00'
        }))
    }
}

function normalizeShiftSettings(seed = {}) {
    const defaults = buildDefaultShiftSettings()
    const incomingShifts = Array.isArray(seed.shifts) ? seed.shifts : []

    return {
        weekly_off_days: seed.weekly_off_days || defaults.weekly_off_days,
        shifts: defaults.shifts.map((defaultShift) => {
            const savedShift = incomingShifts.find((item) => item.shift_code === defaultShift.shift_code)
            return savedShift
                ? {
                    ...defaultShift,
                    ...savedShift,
                    shift_name: savedShift.shift_name || defaultShift.shift_name,
                    start_time: savedShift.start_time || defaultShift.start_time,
                    end_time: savedShift.end_time || defaultShift.end_time
                }
                : defaultShift
        })
    }
}

export default function LeaveManagement() {
    const [tab, setTab] = useState('setup')
    const [setup, setSetup] = useState({ leaveTypes: [], employees: [] })
    const [ledgerRows, setLedgerRows] = useState([])
    const [ledgerBalances, setLedgerBalances] = useState([])
    const [holidays, setHolidays] = useState([])
    const [shiftSettings, setShiftSettings] = useState(buildDefaultShiftSettings())
    const [typeForm, setTypeForm] = useState(buildTypeForm())
    const [ledgerForm, setLedgerForm] = useState(buildLedgerForm())
    const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
    const [ledgerFilters, setLedgerFilters] = useState(buildLedgerFilters())
    const [ledgerPagination, setLedgerPagination] = useState({ page: 1, page_size: 20, total: 0, total_pages: 1 })
    const [ledgerMode, setLedgerMode] = useState('create')
    const [holidayForm, setHolidayForm] = useState({ holiday_date: '', holiday_name: '', holiday_type: 'Company' })
    const [savingShiftSettings, setSavingShiftSettings] = useState(false)
    const [shiftSettingsDirty, setShiftSettingsDirty] = useState(false)
    const [shiftSettingsNotice, setShiftSettingsNotice] = useState(null)
    const [ledgerErrors, setLedgerErrors] = useState({})
    const [ledgerNotice, setLedgerNotice] = useState(null)
    const [ledgerEditHighlight, setLedgerEditHighlight] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)
    const ledgerFormCardRef = useRef(null)
    const ledgerQuantityInputRef = useRef(null)

    useEffect(() => {
        loadSetup()
        loadHolidays()
        loadShiftSettings()
    }, [])

    async function loadSetup() {
        const response = await fetch(`${API}/leave/setup`)
        const data = await response.json()
        if (data.success) setSetup(data.data)
    }

    const loadLedger = useCallback(async (filters = ledgerFilters) => {
        const params = new URLSearchParams()
        if (filters.employee_id) params.set('employee_id', filters.employee_id)
        if (filters.leave_type_id && filters.leave_type_id !== 'all') params.set('leave_type_id', filters.leave_type_id)
        if (filters.entry_kind && filters.entry_kind !== 'all') params.set('entry_kind', filters.entry_kind)
        if (filters.month && filters.month !== 'all') params.set('month', filters.month)
        if (filters.year && filters.year !== 'all') params.set('year', filters.year)
        params.set('page', String(filters.page || 1))
        params.set('page_size', String(filters.page_size || 20))

        const response = await fetch(`${API}/leave/ledger?${params.toString()}`)
        const data = await response.json()
        if (data.success) {
            setLedgerRows(data.data || [])
            setLedgerBalances(data.balances || [])
            setLedgerPagination(data.pagination || { page: 1, page_size: 20, total: 0, total_pages: 1 })
        }
    }, [ledgerFilters])

    useEffect(() => {
        loadLedger(ledgerFilters)
    }, [loadLedger, ledgerFilters])

    useEffect(() => {
        if (ledgerMode !== 'edit' || !ledgerForm.id) {
            setLedgerEditHighlight(false)
            return
        }

        setLedgerEditHighlight(true)
        ledgerFormCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

        const focusTimer = window.setTimeout(() => {
            ledgerQuantityInputRef.current?.focus()
            ledgerQuantityInputRef.current?.select?.()
        }, 350)

        const highlightTimer = window.setTimeout(() => {
            setLedgerEditHighlight(false)
        }, 1800)

        return () => {
            window.clearTimeout(focusTimer)
            window.clearTimeout(highlightTimer)
        }
    }, [ledgerMode, ledgerForm.id])

    async function loadHolidays() {
        const response = await fetch(`${API}/holidays?year=${currentYear()}`)
        const data = await response.json()
        if (data.success) setHolidays(data.data || [])
    }

    async function loadShiftSettings() {
        const response = await fetch(`${API}/shift-settings`)
        const data = await response.json()
        if (data.success) {
            setShiftSettings(normalizeShiftSettings(data.data))
            setShiftSettingsDirty(false)
        }
    }

    function patchShiftSettings(updater) {
        setShiftSettings((prev) => updater(prev))
        setShiftSettingsDirty(true)
        setShiftSettingsNotice(null)
    }

    async function saveType(event) {
        event.preventDefault()
        const response = await fetch(typeForm.id ? `${API}/leave/types/${typeForm.id}` : `${API}/leave/types`, {
            method: typeForm.id ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(typeForm)
        })
        const data = await response.json()
        if (data.success) {
            setTypeForm(buildTypeForm())
            loadSetup()
        } else toast.error(data.error || 'Failed to save leave type.')
    }

    async function saveLedgerEntry(event) {
        event.preventDefault()
        const nextErrors = {}
        if (!ledgerForm.employee_id) nextErrors.employee_id = 'Select an employee.'
        if (!ledgerForm.leave_type_id) nextErrors.leave_type_id = 'Select a leave type.'
        if (!ledgerForm.entry_date) nextErrors.entry_date = 'Select a date.'
        const selectedEmployee = (setup.employees || []).find((employee) => String(employee.id) === String(ledgerForm.employee_id))
        const joiningDate = getIsoDate(selectedEmployee?.joining_date)
        const exitDate = getIsoDate(selectedEmployee?.exit_date)
        if (joiningDate && ledgerForm.entry_date && ledgerForm.entry_date < joiningDate) nextErrors.entry_date = `Date cannot be before joining date (${joiningDate}).`
        if (exitDate && ledgerForm.entry_date && ledgerForm.entry_date > exitDate) nextErrors.entry_date = `Date cannot be after exit date (${exitDate}).`
        if (!['0.5', '1'].includes(String(ledgerForm.quantity))) nextErrors.quantity = 'Quantity must be either 0.5 or 1.'

        setLedgerErrors(nextErrors)
        setLedgerNotice(null)
        if (Object.keys(nextErrors).length) return

        const isEditing = ledgerMode === 'edit' && ledgerForm.id
        const response = await fetch(isEditing ? `${API}/leave/ledger/entry/${ledgerForm.id}` : `${API}/leave/ledger/entry`, {
            method: isEditing ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...ledgerForm, employee_id: Number(ledgerForm.employee_id), leave_type_id: Number(ledgerForm.leave_type_id) })
        })
        const data = await response.json()
        if (data.success) {
            const nextEmployeeId = ledgerForm.employee_id
            setLedgerForm(buildLedgerForm({ employee_id: nextEmployeeId }))
            setLedgerMode('create')
            setLedgerErrors({})
            setLedgerNotice({ type: 'success', message: data.message || 'Leave ledger updated.' })
            setSelectedEmployeeId(nextEmployeeId)
            loadSetup()
            setLedgerFilters((prev) => ({ ...prev, employee_id: nextEmployeeId, page: 1 }))
        } else {
            setLedgerNotice({ type: 'error', message: data.error || 'Failed to save ledger entry.' })
        }
    }

    function startLedgerEdit(entry) {
        const employeeId = String(entry.employee_id)
        setLedgerMode('edit')
        setLedgerForm(buildLedgerForm({
            id: entry.id,
            employee_id: employeeId,
            leave_type_id: String(entry.leave_type_id),
            entry_date: entry.entry_date,
            entry_kind: entry.entry_kind,
            quantity: entry.quantity,
            remarks: entry.remarks || ''
        }))
        setSelectedEmployeeId(employeeId)
        setLedgerFilters((prev) => ({ ...prev, employee_id: employeeId, page: 1 }))
        setLedgerErrors({})
        setLedgerNotice(null)
    }

    function cancelLedgerEdit() {
        setLedgerMode('create')
        setLedgerForm(buildLedgerForm({ employee_id: selectedEmployeeId || ledgerFilters.employee_id || '' }))
        setLedgerErrors({})
        setLedgerNotice(null)
    }

    function patchLedgerFilter(key, value) {
        setLedgerFilters((prev) => ({
            ...prev,
            [key]: value,
            page: key === 'page' ? value : 1
        }))
    }

    function resetLedgerFilters() {
        setSelectedEmployeeId('')
        setLedgerFilters(buildLedgerFilters())
        if (ledgerMode !== 'edit') {
            setLedgerForm(buildLedgerForm())
        }
    }

    async function saveHoliday(event) {
        event.preventDefault()
        const response = await fetch(`${API}/holidays`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(holidayForm)
        })
        const data = await response.json()
        if (data.success) {
            setHolidayForm({ holiday_date: '', holiday_name: '', holiday_type: 'Company' })
            loadHolidays()
        } else toast.error(data.error || 'Failed to save holiday.')
    }

    async function saveShiftConfiguration() {
        try {
            setSavingShiftSettings(true)
            setShiftSettingsNotice(null)
            const response = await fetch(`${API}/shift-settings`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(shiftSettings)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save weekly off and shift settings.')
            setShiftSettings(normalizeShiftSettings(data.data || shiftSettings))
            setShiftSettingsDirty(false)
            setShiftSettingsNotice({ type: 'success', message: 'Weekly off and shift settings saved successfully.' })
        } catch (error) {
            setShiftSettingsNotice({ type: 'error', message: error.message || 'Failed to save weekly off and shift settings.' })
        } finally {
            setSavingShiftSettings(false)
        }
    }

    async function openAuditTrail(tableName, recordId, title) {
        if (!recordId) return
        const response = await fetch(`${API}/audit-log?table_name=${encodeURIComponent(tableName)}&record_id=${recordId}`)
        const data = await response.json()
        if (data.success) {
            setAuditTrail(data.data || [])
            setShowAuditTrail(true)
        } else {
            toast.error(data.error || `Failed to load ${title || 'audit trail'}.`)
        }
    }

    const employeeItems = (setup.employees || []).map((item) => ({ ...item, id: String(item.id) }))
    const leaveTypeItems = (setup.leaveTypes || []).map((item) => ({ ...item, id: String(item.id) }))
    const selectedLedgerEmployee = employeeItems.find((employee) => String(employee.id) === String(ledgerForm.employee_id))
    const selectedLedgerJoiningDate = getIsoDate(selectedLedgerEmployee?.joining_date)
    const selectedLedgerExitDate = getIsoDate(selectedLedgerEmployee?.exit_date)
    const historyYearOptions = Array.from(new Set([
        currentYear() - 1,
        currentYear(),
        currentYear() + 1,
        ...(ledgerRows || []).map((item) => Number(String(item.entry_date || '').slice(0, 4))).filter(Boolean)
    ])).sort((left, right) => right - left)
    const historyStart = ledgerPagination.total ? ((ledgerPagination.page - 1) * ledgerPagination.page_size) + 1 : 0
    const historyEnd = Math.min(ledgerPagination.total, ledgerPagination.page * ledgerPagination.page_size)
    const leaveTabClass = (value) => (
        tab === value
            ? 'bg-white text-slate-950 shadow-sm'
            : 'bg-slate-200 text-slate-700 hover:bg-slate-300 hover:text-slate-900'
    )

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Leave Ledger & Holidays</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Practical leave setup for SME HR: leave types, opening/credit/used entries, employee balances, and holiday calendar support for attendance/payroll.
                    </p>
                </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Leave Types" value={setup.leaveTypes?.length || 0} helper="Policy buckets" tone="blue" />
                <StatCard title="Employees" value={setup.employees?.length || 0} helper="Current ledger coverage" tone="slate" />
                <StatCard title="Holiday Count" value={holidays.length} helper={`Year ${currentYear()}`} tone="amber" />
                <StatCard title="Selected Balances" value={ledgerBalances.length} helper="For current employee filter" tone="emerald" />
            </div>

            <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="h-auto gap-1 rounded-xl border border-slate-300 bg-slate-300/90 p-1.5 text-slate-700">
                    <TabsTrigger value="setup" className={leaveTabClass('setup')}>Leave Setup</TabsTrigger>
                    <TabsTrigger value="ledger" className={leaveTabClass('ledger')}>Leave Ledger</TabsTrigger>
                    <TabsTrigger value="holidays" className={leaveTabClass('holidays')}>Holiday Calendar</TabsTrigger>
                    <TabsTrigger value="weekly-off-shifts" className={leaveTabClass('weekly-off-shifts')}>Weekly Off & Shifts</TabsTrigger>
                </TabsList>

                <TabsContent value="setup" className="space-y-6">
                    <Card
                        ref={ledgerFormCardRef}
                        className={`border-slate-200 transition-all duration-300 ${ledgerEditHighlight ? 'ring-2 ring-amber-200 border-amber-300 shadow-md' : ''}`}
                    >
                        <CardHeader><CardTitle>Add / Update Leave Type</CardTitle></CardHeader>
                        <CardContent>
                            <form onSubmit={saveType} className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                                <div>
                                    <Label>Code</Label>
                                    <Input value={typeForm.leave_code} onChange={(event) => setTypeForm((prev) => ({ ...prev, leave_code: event.target.value.toUpperCase() }))} className="mt-1" />
                                </div>
                                <div className="xl:col-span-2">
                                    <Label>Name</Label>
                                    <Input value={typeForm.leave_name} onChange={(event) => setTypeForm((prev) => ({ ...prev, leave_name: event.target.value }))} className="mt-1" />
                                </div>
                                <div>
                                    <Label>Payroll Treatment</Label>
                                    <Select
                                        value={typeForm.payroll_code}
                                        onValueChange={(value) => setTypeForm((prev) => ({
                                            ...prev,
                                            payroll_code: value,
                                            is_paid: value !== 'LWP'
                                        }))}
                                    >
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {LEAVE_PAYROLL_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                    {option.value} - {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <div className={`mt-2 text-xs ${typeForm.payroll_code === 'LWP' ? 'text-rose-600' : 'text-emerald-600'}`}>
                                        {LEAVE_PAYROLL_OPTIONS.find((option) => option.value === typeForm.payroll_code)?.helper}
                                    </div>
                                </div>
                                <div>
                                    <Label>Yearly Allowance</Label>
                                    <Input type="number" step="0.5" value={typeForm.yearly_allowance} onChange={(event) => setTypeForm((prev) => ({ ...prev, yearly_allowance: event.target.value }))} className="mt-1" />
                                </div>
                                <div>
                                    <Label>Carry Fwd Limit</Label>
                                    <Input type="number" step="0.5" value={typeForm.carry_forward_limit} onChange={(event) => setTypeForm((prev) => ({ ...prev, carry_forward_limit: event.target.value }))} className="mt-1" />
                                </div>
                                <div className="flex items-end gap-2">
                                    <Button type="submit"><Plus size={16} className="mr-2" /> {typeForm.id ? 'Update' : 'Save'}</Button>
                                    {typeForm.id ? <Button type="button" variant="outline" onClick={() => setTypeForm(buildTypeForm())}>Cancel</Button> : null}
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>Current Leave Types</CardTitle></CardHeader>
                        <CardContent className="pt-0">
                            <Table>
                                <TableHeader><TableRow className="bg-gray-50"><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Payroll</TableHead><TableHead className="text-right">Yearly Allowance</TableHead><TableHead className="text-right">Carry Fwd</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {(setup.leaveTypes || []).map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>{item.leave_code}</TableCell>
                                            <TableCell>{item.leave_name}</TableCell>
                                            <TableCell>
                                                <div className="font-medium text-slate-900">{item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')}</div>
                                                <div className={`text-xs ${(item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')) === 'LWP' ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                    {(item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')) === 'LWP' ? 'Reduces salary' : 'No salary cut'}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-right">{item.yearly_allowance}</TableCell>
                                            <TableCell className="text-right">{item.carry_forward_limit}</TableCell>
                                            <TableCell>{item.is_active ? 'Active' : 'Inactive'}</TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button variant="outline" size="sm" onClick={() => openAuditTrail('hr_leave_types', item.id, item.leave_name)}>
                                                        <History size={14} className="mr-1" /> Audit
                                                    </Button>
                                                    <Button variant="outline" size="sm" onClick={() => setTypeForm(buildTypeForm(item))}>Edit</Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="ledger" className="space-y-6">
                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader>
                                <CardTitle>{ledgerMode === 'edit' ? 'Edit Ledger Entry' : 'Post Ledger Entry'}</CardTitle>
                                {ledgerMode === 'edit' && ledgerForm.id ? (
                                    <div className="text-sm text-amber-700">Editing entry #{ledgerForm.id}. Update it here or cancel edit to post a new row.</div>
                                ) : null}
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={saveLedgerEntry} className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                                <div className="xl:col-span-2">
                                    <Label>Employee</Label>
                                    <div className="mt-1">
                                        <SearchablePicker
                                            key={`ledger-employee-${ledgerForm.id || 'new'}-${ledgerForm.employee_id || 'empty'}`}
                                            items={employeeItems}
                                            value={ledgerForm.employee_id}
                                            placeholder="Search employee..."
                                            searchPlaceholder="Search employees"
                                            onSelect={(value) => {
                                                setLedgerForm((prev) => ({ ...prev, employee_id: value }))
                                                setSelectedEmployeeId(value)
                                                setLedgerFilters((prev) => ({ ...prev, employee_id: value, page: 1 }))
                                                setLedgerErrors((prev) => ({ ...prev, employee_id: undefined }))
                                            }}
                                            getLabel={(item) => item.name}
                                            getSearchText={(item) => `${item.name} ${item.employee_code || ''} ${item.department || ''}`}
                                            getSubtext={(item) => [item.employee_code, item.department].filter(Boolean).join(' - ')}
                                        />
                                    </div>
                                    {ledgerErrors.employee_id ? <div className="mt-2 text-xs text-rose-600">{ledgerErrors.employee_id}</div> : null}
                                </div>
                                <div className="xl:col-span-2">
                                    <Label>Leave Type</Label>
                                    <div className="mt-1">
                                        <SearchablePicker
                                            key={`ledger-leave-type-${ledgerForm.id || 'new'}-${ledgerForm.leave_type_id || 'empty'}`}
                                            items={leaveTypeItems}
                                            value={ledgerForm.leave_type_id}
                                            placeholder="Search leave type..."
                                            searchPlaceholder="Search leave types"
                                            onSelect={(value) => {
                                                setLedgerForm((prev) => ({ ...prev, leave_type_id: value }))
                                                setLedgerErrors((prev) => ({ ...prev, leave_type_id: undefined }))
                                            }}
                                            getLabel={(item) => `${item.leave_code} • ${item.leave_name}`}
                                            getSearchText={(item) => `${item.leave_code} ${item.leave_name} ${item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')}`}
                                            getSubtext={(item) => {
                                                const payrollCode = item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')
                                                return payrollCode === 'LWP' ? 'LWP • Reduces salary' : 'PL • No salary cut'
                                            }}
                                        />
                                    </div>
                                    {ledgerErrors.leave_type_id ? <div className="mt-2 text-xs text-rose-600">{ledgerErrors.leave_type_id}</div> : null}
                                </div>
                                <div>
                                    <Label>Date</Label>
                                    <Input
                                        type="date"
                                        min={selectedLedgerJoiningDate || undefined}
                                        max={selectedLedgerExitDate || undefined}
                                        value={ledgerForm.entry_date}
                                        onChange={(event) => {
                                            setLedgerForm((prev) => ({ ...prev, entry_date: event.target.value }))
                                            setLedgerErrors((prev) => ({ ...prev, entry_date: undefined }))
                                        }}
                                        className="mt-1"
                                    />
                                    {selectedLedgerJoiningDate ? <div className="mt-1 text-xs text-slate-500">Joining date: {selectedLedgerJoiningDate}</div> : null}
                                    {ledgerErrors.entry_date ? <div className="mt-2 text-xs text-rose-600">{ledgerErrors.entry_date}</div> : null}
                                </div>
                                <div>
                                    <Label>Quantity</Label>
                                    <Input
                                        ref={ledgerQuantityInputRef}
                                        type="number"
                                        step="0.5"
                                        min="0.5"
                                        max="1"
                                        value={ledgerForm.quantity}
                                        onChange={(event) => {
                                            setLedgerForm((prev) => ({ ...prev, quantity: normalizeLedgerQuantityInput(event.target.value) }))
                                            setLedgerErrors((prev) => ({ ...prev, quantity: undefined }))
                                        }}
                                        className="mt-1"
                                    />
                                    <div className="mt-2 text-xs text-slate-500">Only `0.5` or `1` is allowed. Values above `1` are capped to `1`.</div>
                                    {ledgerErrors.quantity ? <div className="mt-2 text-xs text-rose-600">{ledgerErrors.quantity}</div> : null}
                                </div>
                                <div className="md:col-span-2 xl:col-span-3">
                                    <Label>Remarks</Label>
                                    <Textarea value={ledgerForm.remarks} onChange={(event) => setLedgerForm((prev) => ({ ...prev, remarks: event.target.value }))} className="mt-1 min-h-[84px]" />
                                </div>
                                <div className="flex items-end gap-2">
                                    <Button type="submit">
                                        {ledgerMode === 'edit' ? <Save size={16} className="mr-2" /> : <Plus size={16} className="mr-2" />}
                                        {ledgerMode === 'edit' ? 'Update Entry' : 'Post Entry'}
                                    </Button>
                                    {ledgerMode === 'edit' ? <Button type="button" variant="outline" onClick={cancelLedgerEdit}>Cancel Edit</Button> : null}
                                </div>
                                <div className="md:col-span-2 xl:col-span-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                                    Applying leave from this screen posts a `Used` leave entry, reduces that leave category balance, and updates Attendance Register for the selected date.
                                </div>
                                <div className="md:col-span-2 xl:col-span-6">
                                    {ledgerNotice ? (
                                        <div className={`rounded-2xl border px-4 py-3 text-sm ${ledgerNotice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                                            {ledgerNotice.message}
                                        </div>
                                    ) : null}
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    <div className="grid gap-6 xl:grid-cols-1">
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>Selected Employee Balances</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                {ledgerBalances.length ? ledgerBalances.map((item) => (
                                    <div key={item.leave_code} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <div className="font-semibold text-slate-900">{item.leave_name}</div>
                                                <div className="text-xs text-slate-400">
                                                    {item.leave_code} • {(item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL'))} • {(item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')) === 'LWP' ? 'Reduces salary' : 'No salary cut'}
                                                </div>
                                                <div className="mt-1 text-xs text-slate-500">
                                                    Allowance {item.yearly_allowance} • Carry forward {item.opening_balance} • Used {item.used}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-lg font-semibold text-slate-900">{item.balance}</div>
                                                <div className="text-xs text-slate-500">Balance</div>
                                            </div>
                                        </div>
                                    </div>
                                )) : <div className="text-sm text-slate-500">Select an employee to view balances.</div>}
                            </CardContent>
                        </Card>

                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader>
                                <CardTitle>Ledger History</CardTitle>
                                <div className="text-sm text-slate-500">
                                    Showing latest {ledgerPagination.page_size} rows by default. Filter by employee, leave type, month, or year to keep the ledger manageable as data grows.
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4 pt-0">
                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                                    <div className="xl:col-span-2">
                                        <Label>Employee Filter</Label>
                                        <div className="mt-1">
                                            <SearchablePicker
                                                items={employeeItems}
                                                value={ledgerFilters.employee_id}
                                                placeholder="All employees"
                                                searchPlaceholder="Filter employees"
                                                onSelect={(value) => {
                                                    setSelectedEmployeeId(value)
                                                    patchLedgerFilter('employee_id', value)
                                                }}
                                                getLabel={(item) => item.name}
                                                getSearchText={(item) => `${item.name} ${item.employee_code || ''} ${item.department || ''}`}
                                                getSubtext={(item) => [item.employee_code, item.department].filter(Boolean).join(' - ')}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <Label>Leave Type</Label>
                                        <Select value={ledgerFilters.leave_type_id} onValueChange={(value) => patchLedgerFilter('leave_type_id', value)}>
                                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All</SelectItem>
                                                {leaveTypeItems.map((item) => (
                                                    <SelectItem key={item.id} value={item.id}>{item.leave_code} - {item.leave_name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label>Month</Label>
                                        <Select value={ledgerFilters.month} onValueChange={(value) => patchLedgerFilter('month', value)}>
                                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All</SelectItem>
                                                {Array.from({ length: 12 }, (_, index) => (
                                                    <SelectItem key={index + 1} value={String(index + 1)}>
                                                        {new Date(2026, index, 1).toLocaleString('en-IN', { month: 'long' })}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label>Year</Label>
                                        <Select value={ledgerFilters.year} onValueChange={(value) => patchLedgerFilter('year', value)}>
                                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All</SelectItem>
                                                {historyYearOptions.map((year) => (
                                                    <SelectItem key={year} value={String(year)}>{year}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex items-end">
                                        <Button type="button" variant="outline" onClick={resetLedgerFilters}>Clear Filters</Button>
                                    </div>
                                </div>
                                <Table>
                                    <TableHeader><TableRow className="bg-gray-50"><TableHead>Date</TableHead><TableHead>Employee</TableHead><TableHead>Leave Type</TableHead><TableHead>Kind</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {ledgerRows.length ? ledgerRows.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{formatDate(item.entry_date)}</TableCell>
                                                <TableCell>{item.employee_name}</TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-slate-900">{item.leave_code}</div>
                                                    <div className="text-xs text-slate-500">
                                                        {(item.payroll_code || (item.is_paid === false ? 'LWP' : 'PL')) === 'LWP' ? 'LWP • Reduces salary' : 'PL • No salary cut'}
                                                    </div>
                                                </TableCell>
                                                <TableCell>{item.entry_kind}</TableCell>
                                                <TableCell className="text-right">{item.quantity}</TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button type="button" variant="outline" size="sm" onClick={() => openAuditTrail('hr_leave_ledger_entries', item.id, `Leave Ledger ${item.id}`)}>
                                                            <History size={14} className="mr-1" /> Audit
                                                        </Button>
                                                        <Button type="button" variant="outline" size="sm" onClick={() => startLedgerEdit(item)}>
                                                            <Pencil size={14} className="mr-1" /> Edit
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={6} className="py-10 text-center text-slate-500">No ledger entries found for the selected filters.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                                <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
                                    <div>
                                        {ledgerPagination.total ? `Showing ${historyStart}-${historyEnd} of ${ledgerPagination.total} ledger entries` : 'No ledger entries to show'}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={ledgerPagination.page <= 1}
                                            onClick={() => patchLedgerFilter('page', ledgerPagination.page - 1)}
                                        >
                                            Previous
                                        </Button>
                                        <div className="px-2 text-xs font-medium text-slate-600">
                                            Page {ledgerPagination.page} / {ledgerPagination.total_pages}
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={ledgerPagination.page >= ledgerPagination.total_pages}
                                            onClick={() => patchLedgerFilter('page', ledgerPagination.page + 1)}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>How Leave Ledger Works</CardTitle></CardHeader>
                        <CardContent className="space-y-3 text-sm text-slate-600">
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                Leave Ledger is a balance book. Attendance Register is a day-status register.
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                Marking `PL` or `LWP` in Attendance Register does not automatically create a Leave Ledger entry yet.
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                Ledger History shows entries already posted through Leave Ledger. New leave application from this screen is treated as `Used` leave, and the system derives reporting month/year automatically from the selected ledger date.
                            </div>
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                                One-day `Used` entries sync Attendance Register. Editing/deleting those ledger rows now also attempts to reverse the synced attendance, but only if that attendance row has not been manually changed afterward.
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>Attendance & Payroll Meaning</CardTitle></CardHeader>
                        <CardContent className="grid gap-3 md:grid-cols-3">
                            {ATTENDANCE_LEAVE_REFERENCE.map((item) => (
                                <div key={item.code} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="text-lg font-semibold text-slate-900">{item.code}</div>
                                        <div className={`rounded-full px-3 py-1 text-xs font-medium ${item.impact.includes('Reduces') ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                            {item.impact}
                                        </div>
                                    </div>
                                    <div className="mt-2 text-sm font-medium text-slate-800">{item.label}</div>
                                    <div className="mt-1 text-xs text-slate-500">{item.helper}</div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="holidays" className="space-y-6">
                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>Add Holiday</CardTitle></CardHeader>
                        <CardContent>
                            <form onSubmit={saveHoliday} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                                <div>
                                    <Label>Date</Label>
                                    <Input type="date" value={holidayForm.holiday_date} onChange={(event) => setHolidayForm((prev) => ({ ...prev, holiday_date: event.target.value }))} className="mt-1" />
                                </div>
                                <div className="xl:col-span-2">
                                    <Label>Holiday Name</Label>
                                    <Input value={holidayForm.holiday_name} onChange={(event) => setHolidayForm((prev) => ({ ...prev, holiday_name: event.target.value }))} className="mt-1" />
                                </div>
                                <div>
                                    <Label>Type</Label>
                                    <Select value={holidayForm.holiday_type} onValueChange={(value) => setHolidayForm((prev) => ({ ...prev, holiday_type: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Company">Company</SelectItem>
                                            <SelectItem value="National">National</SelectItem>
                                            <SelectItem value="Festival">Festival</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex items-end">
                                    <Button type="submit"><CalendarDays size={16} className="mr-2" /> Save Holiday</Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>Holiday Calendar</CardTitle></CardHeader>
                        <CardContent className="pt-0">
                            <Table>
                                <TableHeader><TableRow className="bg-gray-50"><TableHead>Date</TableHead><TableHead>Holiday</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {holidays.length ? holidays.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>{formatDate(item.holiday_date)}</TableCell>
                                            <TableCell>{item.holiday_name}</TableCell>
                                            <TableCell>{item.holiday_type}</TableCell>
                                            <TableCell className="text-right">
                                                <Button type="button" variant="outline" size="sm" onClick={() => openAuditTrail('holidays', item.id, item.holiday_name)}>
                                                    <History size={14} className="mr-1" /> Audit
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    )) : <TableRow><TableCell colSpan={4} className="py-10 text-center text-slate-500">No holidays configured for this year.</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="weekly-off-shifts" className="space-y-6">
                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>Company Weekly Off</CardTitle></CardHeader>
                        <CardContent>
                            <ToggleChipGroup
                                title="Weekly Off Days"
                                helper="This is the company-wide default. Use employee-level weekly off only when a specific employee follows a different pattern."
                                options={WEEKDAY_OPTIONS.map((day) => ({ value: day, label: day }))}
                                value={shiftSettings.weekly_off_days}
                                onChange={(value) => patchShiftSettings((prev) => ({ ...prev, weekly_off_days: value }))}
                                emptyLabel="Select at least one company weekly off day."
                            />
                        </CardContent>
                    </Card>

                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>Shift Timings</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 xl:grid-cols-3">
                                {(shiftSettings.shifts || []).map((shift) => (
                                    <div key={shift.shift_code} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <div className="flex items-center gap-2">
                                            <div className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">{shift.shift_code}</div>
                                            <div className="text-lg font-semibold text-slate-900">{shift.shift_name}</div>
                                        </div>
                                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                                            <div>
                                                <Label>Start Time</Label>
                                                <Input
                                                    type="time"
                                                    value={shift.start_time || ''}
                                                    onChange={(event) => patchShiftSettings((prev) => ({
                                                        ...prev,
                                                        shifts: prev.shifts.map((item) => item.shift_code === shift.shift_code ? { ...item, start_time: event.target.value } : item)
                                                    }))}
                                                    className="mt-1"
                                                />
                                            </div>
                                            <div>
                                                <Label>End Time</Label>
                                                <Input
                                                    type="time"
                                                    value={shift.end_time || ''}
                                                    onChange={(event) => patchShiftSettings((prev) => ({
                                                        ...prev,
                                                        shifts: prev.shifts.map((item) => item.shift_code === shift.shift_code ? { ...item, end_time: event.target.value } : item)
                                                    }))}
                                                    className="mt-1"
                                                />
                                            </div>
                                        </div>
                                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                                            <Clock3 size={14} />
                                            These timings are used to block normal working hours in the OT scheduler board.
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 md:flex-row md:items-center md:justify-between">
                                <div className="space-y-1">
                                    <div className={`text-sm font-medium ${shiftSettingsDirty ? 'text-amber-700' : 'text-emerald-700'}`}>
                                        {shiftSettingsDirty ? 'Unsaved changes' : 'All changes saved'}
                                    </div>
                                    {shiftSettingsNotice ? (
                                        <div className={`text-sm ${shiftSettingsNotice.type === 'error' ? 'text-rose-600' : 'text-emerald-600'}`}>
                                            {shiftSettingsNotice.message}
                                        </div>
                                    ) : (
                                        <div className="text-sm text-slate-500">
                                            Save after changing weekly off days or shift timings so OT blocking and attendance defaults stay in sync.
                                        </div>
                                    )}
                                </div>
                                <Button type="button" onClick={saveShiftConfiguration} disabled={savingShiftSettings || !shiftSettingsDirty}>
                                    <Save size={16} className="mr-2" /> {savingShiftSettings ? 'Saving...' : shiftSettingsDirty ? 'Save Weekly Off & Shifts' : 'Saved'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title="HR Audit Trail"
                auditTrail={auditTrail}
            />
        </div>
    )
}

