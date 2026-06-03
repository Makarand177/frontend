'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Save, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { API, ATTENDANCE_DISPLAY_OPTIONS, MONTHS, currentMonth, currentYear, StatCard, yearOptions } from './hrShared'
import { toDateInputValue } from '@/lib/date-input'

const ATTENDANCE_LEGEND = [
    { code: 'M', meaning: 'Morning shift present', salaryImpact: 'No salary cut', note: 'Counts as present day in payroll.' },
    { code: 'AN', meaning: 'Afternoon shift present', salaryImpact: 'No salary cut', note: 'Counts as present day in payroll.' },
    { code: 'N', meaning: 'Night shift present', salaryImpact: 'No salary cut', note: 'Counts as present day in payroll.' },
    { code: 'P', meaning: 'Present', salaryImpact: 'No salary cut', note: 'General present code if shift is not changed manually.' },
    { code: 'A', meaning: 'Absent', salaryImpact: 'Reduces salary', note: 'Counts as unpaid absent day.' },
    { code: 'PL', meaning: 'Paid Leave', salaryImpact: 'No salary cut', note: 'Counts in paid days for payroll.' },
    { code: 'LWP', meaning: 'Leave Without Pay', salaryImpact: 'Reduces salary', note: 'Counts as unpaid leave deduction.' },
    { code: 'H', meaning: 'Holiday', salaryImpact: 'No salary cut', note: 'Company holiday, treated as paid day.' },
    { code: 'WO', meaning: 'Weekly Off', salaryImpact: 'No salary cut', note: 'Weekly off, treated as paid day.' },
    { code: 'HD', meaning: 'Half Day', salaryImpact: 'May reduce salary', note: 'Payroll treats it as half-day unpaid impact unless manually adjusted.' }
]

function attendanceCellTone(code) {
    switch (code) {
        case 'PL':
        case 'H':
            return 'border-emerald-200 bg-emerald-50 text-emerald-900'
        case 'LWP':
        case 'A':
            return 'border-rose-200 bg-rose-50 text-rose-900'
        case 'WO':
            return 'border-slate-200 bg-slate-100 text-slate-700'
        case 'HD':
            return 'border-amber-200 bg-amber-50 text-amber-900'
        default:
            return 'border-slate-200 bg-white text-slate-900'
    }
}

// All date comparisons here run on local YYYY-MM-DD strings so they are timezone-stable.
// toDateInputValue normalises whatever the API returns (Date object, UTC-shifted ISO string,
// or plain YYYY-MM-DD) into the user's local YYYY-MM-DD.
function dateBefore(left, right) {
    const l = toDateInputValue(left)
    const r = toDateInputValue(right)
    return Boolean(l && r && l < r)
}

function dateAfter(left, right) {
    const l = toDateInputValue(left)
    const r = toDateInputValue(right)
    return Boolean(l && r && l > r)
}

function getServiceDateBlock(employee, date) {
    const joiningDate = toDateInputValue(employee?.joining_date)
    if (dateBefore(date, joiningDate)) return `Joining: ${joiningDate}`

    const exitDate = toDateInputValue(employee?.exit_date)
    if (dateAfter(date, exitDate)) return `Exited: ${exitDate}`

    return ''
}

export default function AttendanceGrid() {
    const [month, setMonth] = useState(String(currentMonth()))
    const [year, setYear] = useState(String(currentYear()))
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [records, setRecords] = useState([])
    const [dates, setDates] = useState([])
    const [attendanceMap, setAttendanceMap] = useState({})
    const [summary, setSummary] = useState({ total_working_days: 0, total_paid_days: 0, counts: {} })
    const [companyWeeklyOff, setCompanyWeeklyOff] = useState('Sunday')
    const [dirtyKeys, setDirtyKeys] = useState({})
    const [saveNotice, setSaveNotice] = useState(null)

    const fetchRegister = useCallback(async (nextSearch = search) => {
        try {
            setLoading(true)
            const params = new URLSearchParams({ month, year })
            if (nextSearch) params.set('search', nextSearch)
            const response = await fetch(`${API}/attendance/register?${params.toString()}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load attendance register.')
            setRecords(data.data || [])
            setDates(data.dates || [])
            setAttendanceMap(data.attendanceMap || {})
            setSummary(data.summary || { total_working_days: 0, total_paid_days: 0, counts: {} })
            setCompanyWeeklyOff(data.companyWeeklyOff || 'Sunday')
            setDirtyKeys({})
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }, [month, search, year])

    useEffect(() => {
        fetchRegister()
    }, [fetchRegister])

    function updateStatus(employee, attendanceDate, attendanceCode) {
        const key = `${employee.id}_${attendanceDate}`
        const nextShiftCode = ['M', 'AN', 'N'].includes(attendanceCode)
            ? attendanceCode
            : attendanceCode === 'P'
                ? (employee.default_shift_code || 'M')
                : null
        const nextStatus = ['M', 'AN', 'N', 'P'].includes(attendanceCode) ? 'P' : attendanceCode

        setAttendanceMap((prev) => ({
            ...prev,
            [key]: {
                ...(prev[key] || {}),
                status: nextStatus,
                shift_code: nextShiftCode,
                attendance_code: attendanceCode
            }
        }))
        setDirtyKeys((prev) => ({ ...prev, [key]: true }))
        setSaveNotice(null)
    }

    async function saveRegister() {
        try {
            setSaving(true)
            setSaveNotice(null)
            const rows = Object.keys(dirtyKeys).map((key) => {
                const [employee_id, attendance_date] = key.split('_')
                return {
                    employee_id: Number(employee_id),
                    attendance_date,
                    attendance_code: attendanceMap[key]?.attendance_code || 'P',
                    remarks: attendanceMap[key]?.remarks || ''
                }
            })
            const response = await fetch(`${API}/attendance/register/save`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ month, year, records: rows })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save attendance register.')
            await fetchRegister()
            setSaveNotice({ type: 'success', message: `${rows.length} attendance entr${rows.length === 1 ? 'y' : 'ies'} saved successfully.` })
        } catch (error) {
            console.error(error)
            setSaveNotice({ type: 'error', message: error.message || 'Failed to save attendance register.' })
        } finally {
            setSaving(false)
        }
    }

    const dirtyCount = useMemo(() => Object.keys(dirtyKeys).length, [dirtyKeys])

    const filteredSummary = useMemo(() => ({
        headcount: records.length,
        totalPresent: summary.counts?.P || 0,
        totalAbsent: summary.counts?.A || 0,
        totalLeave: (summary.counts?.PL || 0) + (summary.counts?.LWP || 0),
        totalWeeklyOff: summary.counts?.WO || 0
    }), [records.length, summary])

    function getWeekdayLabel(dateText) {
        const [yearText, monthText, dayText] = String(dateText || '').split('-')
        const yearNumber = Number(yearText)
        const monthNumber = Number(monthText)
        const dayNumber = Number(dayText)
        if (!yearNumber || !monthNumber || !dayNumber) return ''
        return new Date(yearNumber, monthNumber - 1, dayNumber).toLocaleDateString('en-IN', { weekday: 'short' })
    }

    return (
        <div className="min-w-0 space-y-6 overflow-x-hidden">
            <div className="flex min-w-0 flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Attendance Register</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Monthly admin register with shift-first attendance marking, company weekly off fallback, and payroll-ready day coding.
                    </p>
                    <div className={`mt-3 text-sm font-medium ${dirtyCount ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {dirtyCount ? `${dirtyCount} unsaved attendance change${dirtyCount === 1 ? '' : 's'}` : 'All attendance changes saved'}
                    </div>
                    {saveNotice ? (
                        <div className={`mt-1 text-sm ${saveNotice.type === 'error' ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {saveNotice.message}
                        </div>
                    ) : null}
                </div>
                <Button onClick={saveRegister} disabled={saving || dirtyCount === 0}>
                    <Save size={16} className="mr-2" /> {saving ? 'Saving...' : 'Save Register'}
                </Button>
            </div>

            <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Headcount" value={filteredSummary.headcount} helper="Employees in period" tone="slate" />
                <StatCard title="Present" value={filteredSummary.totalPresent} helper="Shift-marked present days" tone="emerald" />
                <StatCard title="Leave / LWP" value={filteredSummary.totalLeave} helper="Paid leave + LWP days" tone="amber" />
                <StatCard title="Weekly Off" value={filteredSummary.totalWeeklyOff} helper={`Company off: ${companyWeeklyOff}`} tone="blue" />
            </div>

            <Card className="min-w-0 rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="p-5">
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="w-full max-w-[420px]">
                            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Search Employee</div>
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                                <Input
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    onKeyDown={(event) => event.key === 'Enter' && fetchRegister(event.currentTarget.value)}
                                    placeholder="Code, name, department..."
                                    className="pl-10"
                                />
                            </div>
                        </div>
                        <div className="w-[180px]">
                            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Month</div>
                            <Select value={month} onValueChange={setMonth}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>{MONTHS.map((label, index) => <SelectItem key={label} value={String(index + 1)}>{label}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="w-[120px]">
                            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Year</div>
                            <Select value={year} onValueChange={setYear}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>{yearOptions().map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <Button variant="outline" onClick={() => fetchRegister(search)} className="min-w-[120px]">Search</Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Monthly Register</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? (
                        <div className="py-14 text-center text-sm text-slate-500">Loading attendance register...</div>
                    ) : (
                        <div className="w-full max-w-full overflow-x-auto rounded-2xl border border-slate-200">
                            <Table className="w-max min-w-[1200px]">
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead className="min-w-[260px]">Employee</TableHead>
                                        <TableHead className="min-w-[110px] text-right">Paid Days</TableHead>
                                        {dates.map((date) => (
                                            <TableHead key={date} className="min-w-[78px] text-center">
                                                <div>{date.slice(-2)}</div>
                                                <div className="text-[10px] text-slate-400">{getWeekdayLabel(date)}</div>
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {records.length === 0 ? (
                                        <TableRow><TableCell colSpan={dates.length + 2} className="py-14 text-center text-slate-500">No employees found.</TableCell></TableRow>
                                    ) : records.map((employee) => (
                                        <TableRow key={employee.id}>
                                            <TableCell>
                                                <div className="font-semibold text-slate-900">{employee.name}</div>
                                                <div className="text-xs text-slate-500">
                                                    {employee.employee_code} • {employee.department || 'No dept'} • Default {employee.default_shift_label || 'Morning'}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-right font-semibold text-slate-900">{employee.attendance_summary?.paid_days || 0}</TableCell>
                                            {dates.map((date) => {
                                                const key = `${employee.id}_${date}`
                                                const value = attendanceMap[key]?.attendance_code || employee.default_shift_code || 'M'
                                                const blockedReason = getServiceDateBlock(employee, date)
                                                return (
                                                    <TableCell key={key} className="text-center">
                                                        {blockedReason ? (
                                                            <div title={blockedReason} className="inline-flex h-8 w-[74px] items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-xs font-medium text-slate-400">
                                                                -
                                                            </div>
                                                        ) : (
                                                            <Select value={value} onValueChange={(nextValue) => updateStatus(employee, date, nextValue)}>
                                                                <SelectTrigger className={`h-8 w-[74px] text-xs ${attendanceCellTone(value)}`}><SelectValue /></SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectGroup>
                                                                        <SelectLabel>Shift</SelectLabel>
                                                                        {ATTENDANCE_DISPLAY_OPTIONS.filter((option) => option.group === 'Shift').map((option) => (
                                                                            <SelectItem key={option.value} value={option.value}>{option.shortLabel}</SelectItem>
                                                                        ))}
                                                                    </SelectGroup>
                                                                    <SelectSeparator />
                                                                    <SelectGroup>
                                                                        <SelectLabel>Status</SelectLabel>
                                                                        {ATTENDANCE_DISPLAY_OPTIONS.filter((option) => option.group === 'Status').map((option) => (
                                                                            <SelectItem key={option.value} value={option.value}>{option.shortLabel}</SelectItem>
                                                                        ))}
                                                                    </SelectGroup>
                                                                </SelectContent>
                                                            </Select>
                                                        )}
                                                    </TableCell>
                                                )
                                            })}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            <div className="sticky bottom-4 z-20 min-w-0">
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                        <div className={`text-sm font-medium ${dirtyCount ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {dirtyCount ? `${dirtyCount} change${dirtyCount === 1 ? '' : 's'} ready to save` : 'Attendance register is up to date'}
                        </div>
                        <div className={`text-sm ${saveNotice?.type === 'error' ? 'text-rose-600' : saveNotice?.type === 'success' ? 'text-emerald-600' : 'text-slate-500'}`}>
                            {saveNotice?.message || 'Use this bottom save bar while marking leave or shift codes across the month register.'}
                        </div>
                    </div>
                    <Button onClick={saveRegister} disabled={saving || dirtyCount === 0}>
                        <Save size={16} className="mr-2" /> {saving ? 'Saving...' : dirtyCount ? 'Save Attendance Register' : 'Saved'}
                    </Button>
                </div>
            </div>

            <Card className="min-w-0 overflow-hidden rounded-xl bg-white p-6 shadow-sm">
                <CardHeader>
                    <CardTitle>Attendance & Salary Meaning</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                    <div className="w-full max-w-full overflow-x-auto rounded-xl border border-slate-200">
                        <Table className="table-fixed w-[840px] min-w-[840px]">
                            <TableHeader>
                                <TableRow className="bg-gray-50">
                                    <TableHead className="w-[70px]">Code</TableHead>
                                    <TableHead className="w-[250px]">Meaning</TableHead>
                                    <TableHead className="w-[180px]">Salary Impact</TableHead>
                                    <TableHead className="w-[340px]">Payroll Note</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {ATTENDANCE_LEGEND.map((item) => (
                                    <TableRow key={item.code}>
                                        <TableCell className="py-2 text-sm font-semibold text-slate-900">{item.code}</TableCell>
                                        <TableCell className="py-2 text-sm font-medium text-slate-800">{item.meaning}</TableCell>
                                        <TableCell className="py-2">
                                            <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium ${
                                                item.salaryImpact === 'Reduces salary'
                                                    ? 'bg-rose-50 text-rose-700'
                                                    : item.salaryImpact === 'May reduce salary'
                                                        ? 'bg-amber-50 text-amber-700'
                                                        : 'bg-emerald-50 text-emerald-700'
                                            }`}>
                                                {item.salaryImpact}
                                            </span>
                                        </TableCell>
                                        <TableCell className="py-2 text-xs leading-4 text-slate-500">{item.note}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
