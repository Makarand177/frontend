'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRightLeft, CalendarClock, Plus, UserPlus, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { API, currentMonth, currentYear, formatDate, MONTHS, SearchablePicker, StatCard } from './hrShared'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

const STATUSES = ['Scheduled', 'Rescheduled', 'Attended', 'No Show', 'Selected', 'Rejected', 'Offer Released', 'Offer Accepted', 'Joined']

function buildInterviewForm(seed = {}) {
    return {
        id: seed.id || null,
        candidate_name: seed.candidate_name || '',
        phone: seed.phone || '',
        email: seed.email || '',
        department: seed.department || '',
        department_picker_id: seed.department || '',
        applied_for_designation: seed.applied_for_designation || '',
        source: seed.source || '',
        interview_round: seed.interview_round || 'Round 1',
        interviewer_name: seed.interviewer_name || '',
        interviewer_employee_id: seed.interviewer_employee_id || '',
        interview_date: normalizeDateInputValue(seed.interview_date),
        interview_time: seed.interview_time ? String(seed.interview_time).slice(0, 5) : '',
        interview_mode: seed.interview_mode || '',
        interview_location: seed.interview_location || '',
        current_ctc: seed.current_ctc || '',
        expected_salary: seed.expected_salary || '',
        offered_salary: seed.offered_salary || '',
        notice_period_days: seed.notice_period_days || '',
        status: seed.status || 'Scheduled',
        notes: seed.notes || '',
        offer_reference: seed.offer_reference || '',
        joined_on: toDateInputValue(seed.joined_on)
    }
}

function normalizeDateInputValue(value) {
    if (!value) return ''
    const text = String(value)
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
    return match ? `${match[1]}-${match[2]}-${match[3]}` : ''
}

export default function RecruitmentManager({ defaultTab = 'scheduled' }) {
    const [tab, setTab] = useState(defaultTab)
    const [month, setMonth] = useState(String(currentMonth()))
    const [year, setYear] = useState(String(currentYear()))
    const [search, setSearch] = useState('')
    const [records, setRecords] = useState([])
    const [summary, setSummary] = useState({ total: 0, by_status: {} })
    const [form, setForm] = useState(buildInterviewForm())
    const [meta, setMeta] = useState({ departments: [], employees: [] })
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)

    const fetchMeta = useCallback(async () => {
        const response = await fetch(`${API}/recruitment/meta`)
        const data = await response.json()
        if (data.success) {
            setMeta({
                departments: data.data?.departments || [],
                employees: data.data?.employees || []
            })
        }
    }, [])

    const fetchRecords = useCallback(async (nextSearch = search) => {
        const params = new URLSearchParams({ view: tab, month, year })
        if (nextSearch) params.set('search', nextSearch)
        const response = await fetch(`${API}/recruitment/interviews?${params.toString()}`)
        const data = await response.json()
        if (data.success) {
            setRecords(data.data || [])
            setSummary(data.summary || { total: 0, by_status: {} })
        }
    }, [month, search, tab, year])

    useEffect(() => {
        setTab(defaultTab)
    }, [defaultTab])

    useEffect(() => {
        fetchMeta()
    }, [fetchMeta])

    useEffect(() => {
        fetchRecords()
    }, [fetchRecords])

    useEffect(() => {
        if (!form.department && form.department_picker_id) {
            setForm((prev) => ({ ...prev, department_picker_id: '', department: '' }))
        }
    }, [form.department, form.department_picker_id])

    useEffect(() => {
        if (form.interviewer_employee_id || !form.interviewer_name || !meta.employees.length) return
        const match = meta.employees.find((item) => item.name === form.interviewer_name)
        if (match) {
            setForm((prev) => ({ ...prev, interviewer_employee_id: String(match.id) }))
        }
    }, [form.interviewer_employee_id, form.interviewer_name, meta.employees])

    async function saveInterview(event) {
        event.preventDefault()
        const response = await fetch(form.id ? `${API}/recruitment/interviews/${form.id}` : `${API}/recruitment/interviews`, {
            method: form.id ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form)
        })
        const data = await response.json()
        if (data.success) {
            setForm(buildInterviewForm())
            fetchRecords()
        } else {
            toast.error(data.error || 'Failed to save interview.')
        }
    }

    async function updateStatus(record, status) {
        const note = window.prompt(`Add note for ${status}`, '')
        if (note === null) return
        const response = await fetch(`${API}/recruitment/interviews/${record.id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status, note, joined_on: status === 'Joined' ? record.joined_on || todayDateInput() : null })
        })
        const data = await response.json()
        if (data.success) {
            fetchRecords()
        } else {
            toast.error(data.error || 'Failed to update interview status.')
        }
    }

    async function openAuditTrail(record) {
        if (!record?.id) return
        const response = await fetch(`${API}/audit-log?table_name=hr_interviews&record_id=${record.id}`)
        const data = await response.json()
        if (data.success) {
            setAuditTrail(data.data || [])
            setShowAuditTrail(true)
        }
    }

    function startConvert(record) {
        window.location.hash = `employees?recruitment_id=${record.id}`
    }

    const departmentItems = useMemo(() => (
        (meta.departments || []).map((item) => ({
            ...item,
            id: item.dept_name
        }))
    ), [meta.departments])

    const interviewerItems = useMemo(() => (
        (meta.employees || []).map((item) => ({
            ...item,
            id: String(item.id)
        }))
    ), [meta.employees])

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Recruitment</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Lightweight HR recruitment flow for SMEs: interview scheduling, lifecycle status tracking, and conversion into employee creation when the candidate joins.
                    </p>
                </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Interviews" value={summary.total || 0} helper="Selected view and period" tone="slate" />
                <StatCard title="Scheduled" value={summary.by_status?.Scheduled || 0} helper="Upcoming interviews" tone="blue" />
                <StatCard title="Selected" value={summary.by_status?.Selected || 0} helper="Ready for offer or join" tone="emerald" />
                <StatCard title="Joined" value={summary.by_status?.Joined || 0} helper="Can convert to employee" tone="amber" />
            </div>

            <Tabs value={tab} onValueChange={setTab}>
                <TabsList>
                    <TabsTrigger value="scheduled">Interview Scheduling</TabsTrigger>
                    <TabsTrigger value="lifecycle">Interview Lifecycle</TabsTrigger>
                </TabsList>

                <TabsContent value="scheduled" className="space-y-6">
                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>{form.id ? 'Edit Interview' : 'Schedule Interview'}</CardTitle></CardHeader>
                        <CardContent>
                            <form onSubmit={saveInterview} className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                                <div className="xl:col-span-2">
                                    <Label>Candidate Name</Label>
                                    <Input value={form.candidate_name} onChange={(event) => setForm((prev) => ({ ...prev, candidate_name: event.target.value }))} className="mt-1" />
                                </div>
                                <div><Label>Phone</Label><Input value={form.phone} onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Email</Label><Input value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} className="mt-1" /></div>
                                <div>
                                    <Label>Department</Label>
                                    <div className="mt-1">
                                        <SearchablePicker
                                            items={departmentItems}
                                            value={form.department_picker_id}
                                            placeholder="Search department..."
                                            searchPlaceholder="Search departments"
                                            onSelect={(value, item) => setForm((prev) => ({
                                                ...prev,
                                                department_picker_id: value,
                                                department: item?.dept_name || ''
                                            }))}
                                            getLabel={(item) => item.dept_name}
                                            getSearchText={(item) => `${item.dept_name} ${item.dept_code || ''}`}
                                            getSubtext={(item) => item.dept_code || ''}
                                        />
                                    </div>
                                </div>
                                <div><Label>Designation</Label><Input value={form.applied_for_designation} onChange={(event) => setForm((prev) => ({ ...prev, applied_for_designation: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Interview Date</Label><Input type="date" value={form.interview_date} onChange={(event) => setForm((prev) => ({ ...prev, interview_date: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Interview Time</Label><Input type="time" value={form.interview_time} onChange={(event) => setForm((prev) => ({ ...prev, interview_time: event.target.value }))} className="mt-1" /></div>
                                <div>
                                    <Label>Interviewer</Label>
                                    <div className="mt-1">
                                        <SearchablePicker
                                            items={interviewerItems}
                                            value={form.interviewer_employee_id}
                                            placeholder="Search employee interviewer..."
                                            searchPlaceholder="Search employees"
                                            onSelect={(value, item) => setForm((prev) => ({
                                                ...prev,
                                                interviewer_employee_id: value,
                                                interviewer_name: item?.name || ''
                                            }))}
                                            getLabel={(item) => item.name}
                                            getSearchText={(item) => `${item.name} ${item.employee_code || ''} ${item.department || ''} ${item.designation || ''}`}
                                            getSubtext={(item) => [item.employee_code, item.department, item.designation].filter(Boolean).join(' • ')}
                                        />
                                    </div>
                                </div>
                                <div><Label>Round</Label><Input value={form.interview_round} onChange={(event) => setForm((prev) => ({ ...prev, interview_round: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Mode</Label><Input value={form.interview_mode} onChange={(event) => setForm((prev) => ({ ...prev, interview_mode: event.target.value }))} className="mt-1" placeholder="In Person / Phone / Video" /></div>
                                <div><Label>Location</Label><Input value={form.interview_location} onChange={(event) => setForm((prev) => ({ ...prev, interview_location: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Expected Salary</Label><Input type="number" step="0.01" value={form.expected_salary} onChange={(event) => setForm((prev) => ({ ...prev, expected_salary: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Current CTC</Label><Input type="number" step="0.01" value={form.current_ctc} onChange={(event) => setForm((prev) => ({ ...prev, current_ctc: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Source</Label><Input value={form.source} onChange={(event) => setForm((prev) => ({ ...prev, source: event.target.value }))} className="mt-1" /></div>
                                <div className="md:col-span-2 xl:col-span-4"><Label>Notes</Label><Textarea value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} className="mt-1 min-h-[96px]" /></div>
                                <div className="flex items-end gap-2 xl:col-span-2 xl:justify-end">
                                    {form.id ? <Button type="button" variant="outline" onClick={() => setForm(buildInterviewForm())}>Cancel</Button> : null}
                                    <Button type="submit"><Plus size={16} className="mr-2" /> {form.id ? 'Save' : 'Schedule'}</Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="lifecycle" />
            </Tabs>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
                    <Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && fetchRecords(event.currentTarget.value)} placeholder="Search candidate, phone, code, designation..." />
                    <Select value={month} onValueChange={setMonth}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{MONTHS.map((label, index) => <SelectItem key={label} value={String(index + 1)}>{label}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={year} onValueChange={setYear}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{[currentYear() - 1, currentYear(), currentYear() + 1].map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button variant="outline" onClick={() => fetchRecords(search)}>Search</Button>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>{tab === 'scheduled' ? 'Interview Calendar Queue' : 'Interview Lifecycle Queue'}</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-gray-50">
                                <TableHead>Interview</TableHead>
                                <TableHead>Candidate</TableHead>
                                <TableHead>Department / Role</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Notes</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {records.length === 0 ? (
                                <TableRow><TableCell colSpan={6} className="py-14 text-center text-slate-500">No interviews found for the selected filters.</TableCell></TableRow>
                            ) : records.map((record) => (
                                <TableRow key={record.id}>
                                    <TableCell>
                                        <div className="font-semibold text-slate-900">{record.interview_code}</div>
                                        <div className="text-xs text-slate-500">{record.interview_date ? `${formatDate(record.interview_date)} ${String(record.interview_time || '').slice(0, 5)}` : 'Not scheduled yet'}</div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="font-medium text-slate-900">{record.candidate_name}</div>
                                        <div className="text-xs text-slate-500">{record.phone || record.email || '-'}</div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="text-sm text-slate-900">{record.department || '-'}</div>
                                        <div className="text-xs text-slate-500">{record.applied_for_designation || '-'}</div>
                                    </TableCell>
                                    <TableCell>{record.status}</TableCell>
                                    <TableCell className="max-w-[280px] whitespace-normal">{record.notes || '-'}</TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex flex-wrap justify-end gap-2">
                                            {tab === 'scheduled' ? <Button variant="outline" size="sm" onClick={() => setForm(buildInterviewForm(record))}><CalendarClock size={14} className="mr-2" /> Edit</Button> : null}
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => openAuditTrail(record)}
                                                className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                            >
                                                <History size={14} className="mr-2" /> Audit
                                            </Button>
                                            <Select onValueChange={(value) => updateStatus(record, value)}>
                                                <SelectTrigger className="w-[180px]"><SelectValue placeholder="Update status" /></SelectTrigger>
                                                <SelectContent>{STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent>
                                            </Select>
                                            {record.status === 'Joined' ? (
                                                <Button size="sm" onClick={() => startConvert(record)}>
                                                    <UserPlus size={14} className="mr-2" /> Convert to Employee
                                                </Button>
                                            ) : null}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title="Interview Audit Trail"
                auditTrail={auditTrail}
            />
        </div>
    )
}
