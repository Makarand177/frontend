'use client'

import { useEffect, useState } from 'react'
import { Eye, Plus, Search, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import EmployeeCreate from './EmployeeCreate'
import EmployeeView from './EmployeeView'
import { API, formatCurrency, formatDate, StatCard } from './hrShared'

export default function EmployeeList({ seedRecruitmentId = null }) {
    const [records, setRecords] = useState([])
    const [summary, setSummary] = useState({ total: 0, active: 0, exited: 0, daily: 0, monthly: 0 })
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('Active')
    const [employmentFilter, setEmploymentFilter] = useState('all')
    const [mode, setMode] = useState('list')
    const [selected, setSelected] = useState(null)
    const [seedData, setSeedData] = useState(null)

    useEffect(() => {
        fetchEmployees()
    }, [statusFilter, employmentFilter])

    useEffect(() => {
        async function loadRecruitmentSeed() {
            if (!seedRecruitmentId) return
            try {
                const response = await fetch(`${API}/recruitment/interviews/${seedRecruitmentId}/employee-seed`)
                const data = await response.json()
                if (data.success) {
                    setSeedData(data.data)
                    setMode('create')
                }
            } catch (error) {
                console.error(error)
            }
        }
        loadRecruitmentSeed()
    }, [seedRecruitmentId])

    async function fetchEmployees(nextSearch = search) {
        try {
            setLoading(true)
            const params = new URLSearchParams({ status: statusFilter })
            if (employmentFilter !== 'all') params.set('employment_status', employmentFilter)
            if (nextSearch) params.set('search', nextSearch)
            const response = await fetch(`${API}/employees?${params.toString()}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load employees.')
            setRecords(data.data || [])
            setSummary(data.summary || { total: 0, active: 0, exited: 0, daily: 0, monthly: 0 })
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    async function openRejoinSeed(employee) {
        try {
            const response = await fetch(`${API}/employees/${employee.id}/rejoin-seed`)
            const data = await response.json()
            if (data.success) {
                setSeedData(data.data)
                setMode('create')
            }
        } catch (error) {
            console.error(error)
        }
    }

    if (mode === 'create') {
        return (
            <EmployeeCreate
                seedData={seedData}
                onCancel={() => {
                    setMode('list')
                    setSeedData(null)
                }}
                onSave={() => {
                    setMode('list')
                    setSeedData(null)
                    fetchEmployees()
                }}
            />
        )
    }

    if (mode === 'edit' && selected) {
        return (
            <EmployeeCreate
                editMode
                editingEmployee={selected}
                onCancel={() => setMode('view')}
                onSave={(record) => {
                    setSelected(record)
                    setMode('view')
                    fetchEmployees()
                }}
            />
        )
    }

    if (mode === 'view' && selected) {
        return (
            <EmployeeView
                employee={selected}
                onBack={() => {
                    setMode('list')
                    fetchEmployees()
                }}
                onEdit={(record) => {
                    setSelected(record)
                    setMode('edit')
                }}
                onRejoin={openRejoinSeed}
            />
        )
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Employee Master</h1>
                    <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                        Admin-first employee records with exit history, rejoin safety, payroll setup, reporting managers, and document visibility.
                    </p>
                </div>
                <Button onClick={() => { setSeedData(null); setMode('create') }} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Plus size={16} className="mr-2" /> Add Employee
                </Button>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                <StatCard title="Total Records" value={summary.total} helper="All employee history" tone="slate" />
                <StatCard title="Active" value={summary.active} helper="Current payroll pool" tone="emerald" />
                <StatCard title="Exited" value={summary.exited} helper="Past employee history" tone="rose" />
                <StatCard title="Daily Rated" value={summary.daily} helper="Daily payroll mode" tone="amber" />
                <StatCard title="Monthly Rated" value={summary.monthly} helper="Monthly payroll mode" tone="blue" />
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
                    <div className="relative xl:col-span-2">
                        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            onKeyDown={(event) => event.key === 'Enter' && fetchEmployees(event.currentTarget.value)}
                            placeholder="Search code, employee name, phone, department, designation..."
                            className="pl-10"
                        />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="Active">Active</SelectItem>
                            <SelectItem value="Inactive">Inactive</SelectItem>
                        </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                        <Select value={employmentFilter} onValueChange={setEmploymentFilter}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Lifecycle</SelectItem>
                                <SelectItem value="Confirmed">Confirmed</SelectItem>
                                <SelectItem value="Probation">Probation</SelectItem>
                                <SelectItem value="Contract">Contract</SelectItem>
                                <SelectItem value="Notice Period">Notice Period</SelectItem>
                                <SelectItem value="Exited">Exited</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button variant="outline" onClick={() => fetchEmployees(search)}>Search</Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Employee Register</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? (
                        <div className="py-16 text-center text-sm text-slate-500">Loading employees...</div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-gray-50">
                                    <TableHead>Employee</TableHead>
                                    <TableHead>Department / Designation</TableHead>
                                    <TableHead>Joining / Exit</TableHead>
                                    <TableHead>Shift / Weekly Off</TableHead>
                                    <TableHead className="text-right">Salary</TableHead>
                                    <TableHead>Lifecycle</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {records.length === 0 ? (
                                    <TableRow><TableCell colSpan={7} className="py-14 text-center text-slate-500">No employees found for the selected filters.</TableCell></TableRow>
                                ) : records.map((record) => (
                                    <TableRow key={record.id}>
                                        <TableCell>
                                            <div className="font-semibold text-slate-900">{record.name}</div>
                                            <div className="text-xs text-slate-500">{record.employee_code}</div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm text-slate-900">{record.department || '-'}</div>
                                            <div className="text-xs text-slate-500">{record.designation || '-'}</div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm text-slate-900">{record.joining_date ? formatDate(record.joining_date) : '-'}</div>
                                            <div className="text-xs text-slate-500">{record.exit_date ? `Exited ${formatDate(record.exit_date)}` : 'Still active in history'}</div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm text-slate-900">{record.shift_name || '-'}</div>
                                            <div className="text-xs text-slate-500">{record.weekly_off_days || 'Company setting'}</div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="text-sm font-medium text-slate-900">{record.salary_mode === 'Monthly' ? formatCurrency(record.monthly_salary) : formatCurrency(record.daily_salary)}</div>
                                            <div className="text-xs text-slate-500">{record.salary_mode || 'Daily'}</div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-wrap gap-2">
                                                <Badge variant="outline" className={record.status === 'Active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}>{record.status}</Badge>
                                                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">{record.employment_status || 'Confirmed'}</Badge>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                {(record.employment_status === 'Exited' || record.status !== 'Active') ? (
                                                    <Button variant="outline" size="sm" onClick={() => openRejoinSeed(record)}>
                                                        <UserPlus size={14} className="mr-2" /> Rejoin
                                                    </Button>
                                                ) : null}
                                                <Button variant="outline" size="sm" onClick={() => { setSelected(record); setMode('view') }}>
                                                    <Eye size={14} className="mr-2" /> Open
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
        </div>
    )
}
