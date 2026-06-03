'use client'

import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Eye, Pencil, Plus, Search, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { API, formatCurrency, formatDate, MONTHS, SearchablePicker, StatCard, todayStr, yearOptions } from './hrShared'
import { toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

function buildAdvanceForm(seed = {}) {
    return {
        employee_id: seed.employee_id ? String(seed.employee_id) : '',
        advance_date: seed.advance_date || todayStr(),
        advance_amount: seed.advance_amount || '',
        recovery_mode: seed.recovery_mode || 'Manual',
        payment_mode: seed.payment_mode || 'Cash',
        transaction_reference: seed.transaction_reference || '',
        suggested_recovery_amount: seed.suggested_recovery_amount || '',
        remarks: seed.remarks || ''
    }
}

function clampSuggestedRecovery(value, advanceAmount) {
    if (value === '' || value === null || typeof value === 'undefined') return ''
    const numericValue = Number(value)
    const numericAdvanceAmount = Number(advanceAmount || 0)
    if (!Number.isFinite(numericValue) || numericValue <= 0) return ''
    if (!Number.isFinite(numericAdvanceAmount) || numericAdvanceAmount <= 0) return String(numericValue)
    return String(Math.min(numericValue, numericAdvanceAmount))
}

function statusClass(status) {
    if (status === 'Closed') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    if (status === 'Partially Recovered') return 'border-amber-200 bg-amber-50 text-amber-700'
    return 'border-blue-200 bg-blue-50 text-blue-700'
}

function Notice({ notice }) {
    if (!notice) return null
    return <div className={`rounded-2xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>{notice.message}</div>
}

export default function SalaryAdvanceRegister() {
    const [meta, setMeta] = useState({ employees: [], recovery_modes: [], payment_modes: [], statuses: [] })
    const [records, setRecords] = useState([])
    const [summary, setSummary] = useState({ total: 0, open: 0, partially_recovered: 0, closed: 0, total_pending: 0, total_recovered: 0 })
    const [loading, setLoading] = useState(true)
    const [detailLoading, setDetailLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('all')
    const [employeeFilter, setEmployeeFilter] = useState('')
    const [monthFilter, setMonthFilter] = useState('all')
    const [yearFilter, setYearFilter] = useState('all')
    const [mode, setMode] = useState('list')
    const [detail, setDetail] = useState(null)
    const [form, setForm] = useState(buildAdvanceForm())
    const [notice, setNotice] = useState(null)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)

    async function loadMeta() {
        try {
            const response = await fetch(`${API}/salary-advances/meta`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load salary advance master data.')
            setMeta(data.data || { employees: [], recovery_modes: [], payment_modes: [], statuses: [] })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to load salary advance master data.' })
        }
    }

    const loadRecords = useCallback(async (nextSearch = search) => {
        try {
            setLoading(true)
            const params = new URLSearchParams()
            if (statusFilter !== 'all') params.set('status', statusFilter)
            if (employeeFilter) params.set('employee_id', employeeFilter)
            if (monthFilter !== 'all') params.set('month', monthFilter)
            if (yearFilter !== 'all') params.set('year', yearFilter)
            if (nextSearch) params.set('search', nextSearch)
            const response = await fetch(`${API}/salary-advances?${params.toString()}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load salary advances.')
            setRecords(data.data || [])
            setSummary(data.summary || { total: 0, open: 0, partially_recovered: 0, closed: 0, total_pending: 0, total_recovered: 0 })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to load salary advances.' })
        } finally {
            setLoading(false)
        }
    }, [search, statusFilter, employeeFilter, monthFilter, yearFilter])

    useEffect(() => { loadMeta() }, [])
    useEffect(() => { loadRecords() }, [loadRecords])

    async function openAdvance(id, nextMode = 'view') {
        try {
            setDetailLoading(true)
            setNotice(null)
            const response = await fetch(`${API}/salary-advances/${id}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load salary advance detail.')
            setDetail(data.data)
            if (nextMode === 'edit') {
                setForm(buildAdvanceForm(data.data))
                setMode('edit')
            } else {
                setMode('view')
            }
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to load salary advance detail.' })
        } finally {
            setDetailLoading(false)
        }
    }

    function startCreate() {
        setDetail(null)
        setForm(buildAdvanceForm())
        setNotice(null)
        setMode('create')
    }

    function backToList(nextNotice = null) {
        setMode('list')
        setDetail(null)
        setForm(buildAdvanceForm())
        setNotice(nextNotice)
        loadRecords()
    }

    async function openAuditTrail(advanceId) {
        if (!advanceId) return
        try {
            const response = await fetch(`${API}/audit-log?table_name=hr_salary_advances&record_id=${advanceId}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load salary advance audit trail.')
            setAuditTrail(data.data || [])
            setShowAuditTrail(true)
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to load salary advance audit trail.' })
        }
    }

    async function saveAdvance(event) {
        event.preventDefault()
        const selectedEmployee = (meta.employees || []).find((employee) => String(employee.id) === String(form.employee_id))
        const joiningDate = toDateInputValue(selectedEmployee?.joining_date)
        const exitDate = toDateInputValue(selectedEmployee?.exit_date)
        if (!form.employee_id) return setNotice({ type: 'error', message: 'Select an employee before saving the salary advance.' })
        if (!form.advance_date) return setNotice({ type: 'error', message: 'Advance date is required.' })
        if (joiningDate && form.advance_date < joiningDate) return setNotice({ type: 'error', message: `Advance date cannot be before joining date (${joiningDate}).` })
        if (exitDate && form.advance_date > exitDate) return setNotice({ type: 'error', message: `Advance date cannot be after exit date (${exitDate}).` })
        if (Number(form.advance_amount) <= 0) return setNotice({ type: 'error', message: 'Advance amount must be greater than zero.' })
        if (!form.payment_mode) return setNotice({ type: 'error', message: 'Select the payment mode before saving the salary advance.' })
        if (form.recovery_mode === 'EMI / partial recovery' && Number(form.suggested_recovery_amount) <= 0) {
            return setNotice({ type: 'error', message: 'Suggested recovery amount is required for EMI / partial recovery mode.' })
        }
        if (form.recovery_mode === 'EMI / partial recovery' && Number(form.suggested_recovery_amount) > Number(form.advance_amount)) {
            return setNotice({ type: 'error', message: 'Suggested recovery cannot exceed the advance amount.' })
        }
        try {
            setSaving(true)
            setNotice(null)
            const response = await fetch(mode === 'edit' && detail?.id ? `${API}/salary-advances/${detail.id}` : `${API}/salary-advances`, {
                method: mode === 'edit' && detail?.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    employee_id: Number(form.employee_id),
                    advance_date: form.advance_date,
                    advance_amount: Number(form.advance_amount),
                    recovery_mode: form.recovery_mode,
                    payment_mode: form.payment_mode,
                    transaction_reference: form.transaction_reference.trim(),
                    suggested_recovery_amount: form.recovery_mode === 'EMI / partial recovery' ? Number(form.suggested_recovery_amount || 0) : 0,
                    remarks: form.remarks
                })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save salary advance.')
            backToList({ type: 'success', message: data.message || 'Salary advance saved.' })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to save salary advance.' })
        } finally {
            setSaving(false)
        }
    }

    const employeeOptions = meta.employees || []
    const selectedEmployee = employeeOptions.find((employee) => String(employee.id) === String(form.employee_id))
    const selectedJoiningDate = toDateInputValue(selectedEmployee?.joining_date)
    const selectedExitDate = toDateInputValue(selectedEmployee?.exit_date)

    if (mode === 'create' || mode === 'edit') {
        return (
            <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <Button variant="ghost" onClick={() => backToList()} className="-ml-2 mb-2 text-slate-600 hover:text-slate-900"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
                        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{mode === 'edit' ? 'Edit Salary Advance' : 'Create Salary Advance'}</h1>
                        <p className="mt-2 max-w-3xl text-sm text-slate-500">Create advances in the register first. Payroll Run will recover them month by month and update balance automatically.</p>
                    </div>
                </div>
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>{mode === 'edit' ? detail?.advance_code || 'Edit Advance' : 'New Salary Advance'}</CardTitle></CardHeader>
                    <CardContent className="space-y-5">
                        <Notice notice={notice} />
                        <form onSubmit={saveAdvance} className="space-y-5">
                            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                                <div className="xl:col-span-2">
                                    <Label>Employee</Label>
                                    <div className="mt-1">
                                        <SearchablePicker items={employeeOptions} value={form.employee_id} placeholder="Select employee" searchPlaceholder="Search employee" onSelect={(value) => setForm((prev) => ({ ...prev, employee_id: value }))} getLabel={(item) => `${item.name} (${item.employee_code || 'No Code'})`} getSearchText={(item) => `${item.employee_code || ''} ${item.name || ''} ${item.department || ''} ${item.designation || ''}`} getSubtext={(item) => [item.department, item.designation, item.status].filter(Boolean).join(' | ')} />
                                    </div>
                                </div>
                                <div>
                                    <Label>Advance Date</Label>
                                    <Input type="date" min={selectedJoiningDate || undefined} max={selectedExitDate || undefined} value={form.advance_date} onChange={(event) => setForm((prev) => ({ ...prev, advance_date: event.target.value }))} className="mt-1" />
                                    {selectedJoiningDate ? <div className="mt-1 text-xs text-slate-500">Joining date: {selectedJoiningDate}</div> : null}
                                </div>
                                <div>
                                    <Label>Advance Amount</Label>
                                    <Input type="number" step="0.01" min="0" value={form.advance_amount} onChange={(event) => setForm((prev) => ({ ...prev, advance_amount: event.target.value, suggested_recovery_amount: clampSuggestedRecovery(prev.suggested_recovery_amount, event.target.value) }))} className="mt-1" />
                                </div>
                                <div>
                                    <Label>Recovery Mode</Label>
                                    <Select value={form.recovery_mode} onValueChange={(value) => setForm((prev) => ({ ...prev, recovery_mode: value, suggested_recovery_amount: value === 'EMI / partial recovery' ? prev.suggested_recovery_amount : '' }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>{(meta.recovery_modes || []).map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Mode of Payment</Label>
                                    <Select value={form.payment_mode} onValueChange={(value) => setForm((prev) => ({ ...prev, payment_mode: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue placeholder="Select mode" /></SelectTrigger>
                                        <SelectContent>{(meta.payment_modes || []).map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Suggested Recovery</Label>
                                    <Input type="number" step="0.01" min="0" max={form.advance_amount || undefined} value={form.suggested_recovery_amount} disabled={form.recovery_mode !== 'EMI / partial recovery'} onChange={(event) => setForm((prev) => ({ ...prev, suggested_recovery_amount: clampSuggestedRecovery(event.target.value, prev.advance_amount) }))} className="mt-1" placeholder={form.recovery_mode === 'EMI / partial recovery' ? 'Enter EMI amount' : 'Only for EMI / partial recovery'} />
                                    {form.recovery_mode === 'EMI / partial recovery' ? <div className="mt-1 text-xs text-slate-500">Max allowed: {form.advance_amount || 0}</div> : null}
                                </div>
                                <div className="xl:col-span-2">
                                    <Label>Transaction Reference</Label>
                                    <Input value={form.transaction_reference} onChange={(event) => setForm((prev) => ({ ...prev, transaction_reference: event.target.value }))} className="mt-1" maxLength={120} placeholder={form.payment_mode === 'Cash' ? 'Optional cash note / voucher reference' : 'UTR, cheque number, or transaction ID'} />
                                </div>
                            </div>
                            <div>
                                <Label>Reason / Remarks</Label>
                                <Textarea value={form.remarks} onChange={(event) => setForm((prev) => ({ ...prev, remarks: event.target.value }))} className="mt-1 min-h-[110px]" placeholder="Festival advance, medical help, emergency cash, or payroll note..." />
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">Status, recovered amount, and pending balance are system-controlled. Once recovery starts, this advance becomes view-only.</div>
                            <div className="flex flex-wrap gap-2">
                                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : mode === 'edit' ? 'Update Advance' : 'Save Advance'}</Button>
                                <Button type="button" variant="outline" onClick={() => backToList()}>Cancel</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        )
    }

    if (mode === 'view') {
        return (
            <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <Button variant="ghost" onClick={() => backToList()} className="-ml-2 mb-2 text-slate-600 hover:text-slate-900"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{detail?.advance_code || 'Salary Advance'}</h1>
                            {detail?.status ? <Badge variant="outline" className={statusClass(detail.status)}>{detail.status}</Badge> : null}
                        </div>
                        <p className="mt-2 max-w-3xl text-sm text-slate-500">Review the original advance entry and the payroll-linked recovery trail month by month.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {detail?.id ? <Button variant="outline" onClick={() => openAuditTrail(detail.id)} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"><History size={16} className="mr-2" /> Audit Trail</Button> : null}
                        {detail?.can_edit ? <Button onClick={() => { setForm(buildAdvanceForm(detail)); setNotice(null); setMode('edit') }} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Pencil size={16} className="mr-2" /> Edit</Button> : null}
                    </div>
                </div>
                <Notice notice={notice} />
                {detailLoading || !detail ? <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500 shadow-sm">Loading salary advance detail...</div> : (
                    <>
                        {!detail.can_edit ? (
                            <Card className="border-amber-200 bg-amber-50">
                                <CardContent className="p-4 text-sm text-amber-800">
                                    Recovery has already started for this advance, so the record is now locked in view-only mode.
                                </CardContent>
                            </Card>
                        ) : null}
                        <div className="grid gap-6 xl:grid-cols-3">
                            <Card className="rounded-xl bg-white p-6 shadow-sm">
                                <CardHeader><CardTitle>Advance Detail</CardTitle></CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                    <div><span className="text-slate-500">Advance Date:</span> <span className="font-medium">{formatDate(detail.advance_date)}</span></div>
                                    <div><span className="text-slate-500">Recovery Mode:</span> <span className="font-medium">{detail.recovery_mode}</span></div>
                                    <div><span className="text-slate-500">Mode of Payment:</span> <span className="font-medium">{detail.payment_mode || '-'}</span></div>
                                    <div><span className="text-slate-500">Transaction Reference:</span> <span className="font-medium">{detail.transaction_reference || '-'}</span></div>
                                    <div><span className="text-slate-500">Suggested Recovery:</span> <span className="font-medium">{formatCurrency(detail.suggested_recovery_amount)}</span></div>
                                    <div><span className="text-slate-500">Created Balance:</span> <span className="font-medium">{formatCurrency(detail.advance_amount)}</span></div>
                                </CardContent>
                            </Card>
                            <Card className="rounded-xl bg-white p-6 shadow-sm">
                                <CardHeader><CardTitle>Employee</CardTitle></CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                    <div><span className="text-slate-500">Employee:</span> <span className="font-medium">{detail.employee_name}</span></div>
                                    <div><span className="text-slate-500">Code:</span> <span className="font-medium">{detail.employee_code || '-'}</span></div>
                                    <div><span className="text-slate-500">Department:</span> <span className="font-medium">{detail.department || '-'}</span></div>
                                    <div><span className="text-slate-500">Designation:</span> <span className="font-medium">{detail.designation || '-'}</span></div>
                                </CardContent>
                            </Card>
                            <Card className="rounded-xl bg-white p-6 shadow-sm">
                                <CardHeader><CardTitle>Recovery Summary</CardTitle></CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                    <div className="flex justify-between"><span className="text-slate-500">Advance Amount</span><span className="font-medium">{formatCurrency(detail.advance_amount)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-500">Recovered</span><span className="font-medium">{formatCurrency(detail.recovered_amount)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-500">Pending Balance</span><span className="font-medium">{formatCurrency(detail.balance_amount)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-500">Payroll Recoveries</span><span className="font-medium">{detail.recovery_count || 0}</span></div>
                                </CardContent>
                            </Card>
                        </div>
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>Reason / Remarks</CardTitle></CardHeader>
                            <CardContent className="text-sm text-slate-700">{detail.remarks || 'No remarks recorded for this advance.'}</CardContent>
                        </Card>
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>Recovery History</CardTitle></CardHeader>
                            <CardContent className="pt-0">
                                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-gray-50">
                                                <TableHead>Payroll Month</TableHead>
                                                <TableHead>Run Code</TableHead>
                                                <TableHead className="text-right">Recovered</TableHead>
                                                <TableHead>Remarks</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {(detail.recoveries || []).length === 0 ? (
                                                <TableRow><TableCell colSpan={4} className="py-14 text-center text-slate-500">No payroll recovery has been posted yet.</TableCell></TableRow>
                                            ) : (
                                                (detail.recoveries || []).map((row) => (
                                                    <TableRow key={row.id}>
                                                        <TableCell>{row.recovery_month ? `${MONTHS[(row.recovery_month || 1) - 1]} ${row.recovery_year}` : '-'}</TableCell>
                                                        <TableCell>{row.run_code || '-'}</TableCell>
                                                        <TableCell className="text-right">{formatCurrency(row.recovered_amount)}</TableCell>
                                                        <TableCell>{row.remarks || '-'}</TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}
                <AuditTrailDialog
                    open={showAuditTrail}
                    onOpenChange={setShowAuditTrail}
                    title={detail?.advance_code ? `Audit Trail - ${detail.advance_code}` : 'Salary Advance Audit Trail'}
                    auditTrail={auditTrail}
                />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Salary Advance Register</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">Track employee salary advances, current balance, and payroll-linked recoveries from one operational register.</p>
                </div>
                <Button onClick={startCreate} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> Create Advance</Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                <StatCard title="Total Advances" value={summary.total || 0} helper="Filtered register rows" tone="slate" />
                <StatCard title="Open" value={summary.open || 0} helper="No recovery started yet" tone="blue" />
                <StatCard title="Partially Recovered" value={summary.partially_recovered || 0} helper="Recovery in progress" tone="amber" />
                <StatCard title="Closed" value={summary.closed || 0} helper="Fully recovered advances" tone="emerald" />
                <StatCard title="Pending Balance" value={formatCurrency(summary.total_pending || 0)} helper={`Recovered ${formatCurrency(summary.total_recovered || 0)}`} tone="rose" />
            </div>
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-6">
                    <div className="relative xl:col-span-2">
                        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                        <Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && loadRecords(event.currentTarget.value)} placeholder="Search advance code, employee, remarks, recovery mode, payment mode..." className="pl-10" />
                    </div>
                    <div className="xl:col-span-2">
                        <SearchablePicker items={employeeOptions} value={employeeFilter} placeholder="Filter by employee" searchPlaceholder="Search employee" allowClear onSelect={(value) => setEmployeeFilter(value)} getLabel={(item) => `${item.name} (${item.employee_code || 'No Code'})`} getSearchText={(item) => `${item.employee_code || ''} ${item.name || ''} ${item.department || ''} ${item.designation || ''}`} getSubtext={(item) => [item.department, item.designation, item.status].filter(Boolean).join(' | ')} />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Statuses</SelectItem>
                            {(meta.statuses || []).map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Select value={monthFilter} onValueChange={setMonthFilter}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Months</SelectItem>
                            {MONTHS.map((label, index) => <SelectItem key={label} value={String(index + 1)}>{label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                        <Select value={yearFilter} onValueChange={setYearFilter}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Years</SelectItem>
                                {yearOptions().map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Button variant="outline" onClick={() => loadRecords(search)}>Search</Button>
                    </div>
                </CardContent>
            </Card>
            <Notice notice={notice} />
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Advance Register</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? <div className="py-16 text-center text-sm text-slate-500">Loading salary advances...</div> : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <Table className="min-w-[1200px]">
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead>Advance</TableHead>
                                        <TableHead>Employee</TableHead>
                                        <TableHead>Advance Date</TableHead>
                                        <TableHead>Recovery Mode</TableHead>
                                        <TableHead className="text-right">Amount</TableHead>
                                        <TableHead className="text-right">Recovered</TableHead>
                                        <TableHead className="text-right">Balance</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {records.length === 0 ? (
                                        <TableRow><TableCell colSpan={9} className="py-14 text-center text-slate-500">No salary advances found for the selected filters.</TableCell></TableRow>
                                    ) : (
                                        records.map((record) => (
                                            <TableRow key={record.id}>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">{record.advance_code}</div>
                                                    <div className="text-xs text-slate-500">{record.recovery_count || 0} payroll recover{record.recovery_count === 1 ? 'y' : 'ies'}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="text-sm font-medium text-slate-900">{record.employee_name}</div>
                                                    <div className="text-xs text-slate-500">{record.employee_code || '-'} | {record.department || '-'}</div>
                                                </TableCell>
                                                <TableCell>{formatDate(record.advance_date)}</TableCell>
                                                <TableCell>
                                                    <div className="text-sm text-slate-900">{record.recovery_mode}</div>
                                                    <div className="text-xs text-slate-500">Suggested {formatCurrency(record.suggested_recovery_amount)}</div>
                                                </TableCell>
                                                <TableCell className="text-right">{formatCurrency(record.advance_amount)}</TableCell>
                                                <TableCell className="text-right">{formatCurrency(record.recovered_amount)}</TableCell>
                                                <TableCell className="text-right">{formatCurrency(record.balance_amount)}</TableCell>
                                                <TableCell><Badge variant="outline" className={statusClass(record.status)}>{record.status}</Badge></TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button variant="outline" size="sm" onClick={() => openAdvance(record.id, 'view')}><Eye size={14} className="mr-2" /> View</Button>
                                                        {record.can_edit ? <Button size="sm" onClick={() => openAdvance(record.id, 'edit')}><Pencil size={14} className="mr-2" /> Edit</Button> : null}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
