'use client'

import { useCallback, useEffect, useState } from 'react'
import { Eye, FileText, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import PayslipView from './PayslipView'
import { API, currentMonth, currentYear, formatCurrency, MONTHS, StatCard, yearOptions } from './hrShared'

export default function PayslipList() {
    const [records, setRecords] = useState([])
    const [summary, setSummary] = useState({ total: 0, paid: 0, pending: 0, total_net: 0 })
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [month, setMonth] = useState(String(currentMonth()))
    const [year, setYear] = useState(String(currentYear()))
    const [status, setStatus] = useState('all')
    const [selected, setSelected] = useState(null)

    const fetchPayslips = useCallback(async (nextSearch = search) => {
        try {
            setLoading(true)
            const params = new URLSearchParams({ year })
            if (month !== 'all') params.set('month', month)
            if (status !== 'all') params.set('status', status)
            if (nextSearch) params.set('search', nextSearch)
            const response = await fetch(`${API}/payslips?${params.toString()}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load payslips.')
            setRecords(data.data || [])
            setSummary(data.summary || { total: 0, paid: 0, pending: 0, total_net: 0 })
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }, [month, search, status, year])

    useEffect(() => {
        fetchPayslips()
    }, [fetchPayslips])

    if (selected) {
        return <PayslipView payslip={selected} onBack={() => { setSelected(null); fetchPayslips() }} />
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Payslips</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Final payroll outputs with richer attendance/payroll breakup, payment status, and printable salary detail.
                    </p>
                </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Payslips" value={summary.total} helper="Current filter result" tone="slate" />
                <StatCard title="Paid" value={summary.paid} helper="Already settled" tone="emerald" />
                <StatCard title="Pending" value={summary.pending} helper="Awaiting payment" tone="amber" />
                <StatCard title="Net Salary" value={formatCurrency(summary.total_net)} helper="Total payout value" tone="blue" />
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-5">
                    <div className="relative xl:col-span-2">
                        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                        <Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && fetchPayslips(event.currentTarget.value)} placeholder="Search payslip number, employee name, employee code..." className="pl-10" />
                    </div>
                    <Select value={year} onValueChange={setYear}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{yearOptions().map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={month} onValueChange={setMonth}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Months</SelectItem>
                            {MONTHS.map((label, index) => <SelectItem key={label} value={String(index + 1)}>{label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Paid">Paid</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button variant="outline" onClick={() => fetchPayslips(search)}>Search</Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Payslip Register</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? (
                        <div className="py-14 text-center text-sm text-slate-500">Loading payslips...</div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-gray-50">
                                    <TableHead>Payslip</TableHead>
                                    <TableHead>Employee</TableHead>
                                    <TableHead className="text-right">Working Days</TableHead>
                                    <TableHead className="text-right">Paid Days</TableHead>
                                    <TableHead className="text-right">Gross</TableHead>
                                    <TableHead className="text-right">Deductions</TableHead>
                                    <TableHead className="text-right">Net</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {records.length === 0 ? (
                                    <TableRow><TableCell colSpan={9} className="py-14 text-center text-slate-500">No payslips found for the selected filters.</TableCell></TableRow>
                                ) : records.map((record) => (
                                    <TableRow key={record.id}>
                                        <TableCell>
                                            <div className="font-semibold text-slate-900">{record.payslip_number}</div>
                                            <div className="text-xs text-slate-500">{MONTHS[(record.month || 1) - 1]} {record.year}</div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-medium text-slate-900">{record.employee_name}</div>
                                            <div className="text-xs text-slate-500">{record.employee_code}</div>
                                        </TableCell>
                                        <TableCell className="text-right">{record.total_working_days}</TableCell>
                                        <TableCell className="text-right">{record.paid_days || record.total_working_days}</TableCell>
                                        <TableCell className="text-right">{formatCurrency(record.gross_salary)}</TableCell>
                                        <TableCell className="text-right">{formatCurrency(record.deductions)}</TableCell>
                                        <TableCell className="text-right font-semibold">{formatCurrency(record.net_salary)}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className={record.status === 'Paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                                                {record.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="outline" size="sm" onClick={() => setSelected(record)}>
                                                <Eye size={14} className="mr-2" /> Open
                                            </Button>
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
