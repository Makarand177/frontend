'use client'

import { useCallback, useEffect, useState } from 'react'
import { Calculator, FileText, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { API, currentMonth, currentYear, formatCurrency, MONTHS, StatCard, yearOptions } from './hrShared'
import { toast, confirm } from '@/lib/feedback'

export default function SalaryCalculator() {
    const [month, setMonth] = useState(String(currentMonth()))
    const [year, setYear] = useState(String(currentYear()))
    const [run, setRun] = useState(null)
    const [loading, setLoading] = useState(true)
    const [calculating, setCalculating] = useState(false)
    const [generating, setGenerating] = useState(false)
    const [draftAdjustments, setDraftAdjustments] = useState({})

    const loadRun = useCallback(async () => {
        try {
            setLoading(true)
            const response = await fetch(`${API}/payroll-runs?month=${month}&year=${year}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load payroll run.')
            const currentRun = (data.data || [])[0]
            if (currentRun) {
                const detailResponse = await fetch(`${API}/payroll-runs/${currentRun.id}`)
                const detailData = await detailResponse.json()
                if (detailData.success) setRun(detailData.data)
            } else {
                setRun(null)
            }
            setDraftAdjustments({})
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }, [month, year])

    useEffect(() => {
        loadRun()
    }, [loadRun])

    async function calculateRun() {
        try {
            setCalculating(true)
            const response = await fetch(`${API}/payroll-runs/calculate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ month: Number(month), year: Number(year) })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to calculate payroll.')
            setRun(data.data)
            setDraftAdjustments({})
        } catch (error) {
            console.error(error)
            toast.error(error.message || 'Failed to calculate payroll.')
        } finally {
            setCalculating(false)
        }
    }

    async function saveItem(itemId) {
        if (!run) return
        const currentItem = (run.items || []).find((item) => item.id === itemId)
        if (!currentItem) return
        const draft = draftAdjustments[itemId] || {}
        const payload = {
            manual_bonus: draft.manual_bonus || currentItem.manual_bonus || 0,
            manual_deduction: draft.manual_deduction || currentItem.manual_deduction || 0,
            advance_recovery: draft.advance_recovery || currentItem.advance_recovery || 0,
            payment_status: draft.payment_status || currentItem.payment_status || 'Pending',
            remarks: draft.remarks || currentItem.remarks || ''
        }
        try {
            const response = await fetch(`${API}/payroll-runs/${run.id}/items/${itemId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to update payroll item.')
            await loadRun()
        } catch (error) {
            console.error(error)
            toast.error(error.message || 'Failed to update payroll item.')
        }
    }

    async function generatePayslips() {
        if (!run) return
        try {
            setGenerating(true)
            const response = await fetch(`${API}/payroll-runs/${run.id}/generate-payslips`, { method: 'POST' })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to generate payslips.')
            await loadRun()
        } catch (error) {
            console.error(error)
            toast.error(error.message || 'Failed to generate payslips.')
        } finally {
            setGenerating(false)
        }
    }

    function updateDraft(itemId, field, value) {
        setDraftAdjustments((prev) => ({
            ...prev,
            [itemId]: {
                ...prev[itemId],
                [field]: value
            }
        }))
    }

    const totalAdvanceRecovery = (run?.items || []).reduce((sum, item) => sum + Number(item.advance_recovery || 0), 0)

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Payroll Run</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Month-based payroll workflow for active employees: calculate from attendance and OT, review salary breakup, adjust if needed, and generate payslips.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={loadRun}><RefreshCw size={16} className="mr-2" /> Refresh</Button>
                    <Button onClick={calculateRun} disabled={calculating}>
                        <Calculator size={16} className="mr-2" /> {calculating ? 'Calculating...' : 'Calculate Payroll'}
                    </Button>
                    <Button onClick={generatePayslips} disabled={!run || generating}>
                        <FileText size={16} className="mr-2" /> {generating ? 'Generating...' : 'Generate Payslips'}
                    </Button>
                </div>
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
                    <Select value={month} onValueChange={setMonth}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{MONTHS.map((label, index) => <SelectItem key={label} value={String(index + 1)}>{label}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={year} onValueChange={setYear}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{yearOptions().map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}</SelectContent>
                    </Select>
                </CardContent>
            </Card>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                <StatCard title="Payroll Month" value={`${MONTHS[Number(month) - 1]} ${year}`} helper="Selected period" tone="slate" />
                <StatCard title="Employees" value={run?.total_employees || 0} helper="In current run" tone="blue" />
                <StatCard title="Gross" value={formatCurrency(run?.total_gross || 0)} helper="Before deductions" tone="amber" />
                <StatCard title="Advance Recovery" value={formatCurrency(totalAdvanceRecovery)} helper="Current payroll deduction" tone="rose" />
                <StatCard title="Net" value={formatCurrency(run?.total_net || 0)} helper={run?.run_status || 'Not calculated yet'} tone="emerald" />
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Payroll Review Sheet</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? (
                        <div className="py-14 text-center text-sm text-slate-500">Loading payroll data...</div>
                    ) : !run ? (
                        <div className="py-14 text-center text-sm text-slate-500">No payroll run exists yet for this period. Click “Calculate Payroll”.</div>
                    ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <Table className="min-w-[1700px]">
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead>Employee</TableHead>
                                        <TableHead className="text-right">Working Days</TableHead>
                                        <TableHead className="text-right">Paid Days</TableHead>
                                        <TableHead className="text-right">Present</TableHead>
                                        <TableHead className="text-right">Leave</TableHead>
                                        <TableHead className="text-right">LWP</TableHead>
                                        <TableHead className="text-right">OT Hours</TableHead>
                                        <TableHead className="text-right">Base</TableHead>
                                        <TableHead className="text-right">OT</TableHead>
                                        <TableHead className="text-right">Gross</TableHead>
                                        <TableHead className="text-right">Advance Outstanding</TableHead>
                                        <TableHead className="text-right">Suggested Recovery</TableHead>
                                        <TableHead className="text-right">Advance Recovery</TableHead>
                                        <TableHead className="text-right">Deductions</TableHead>
                                        <TableHead className="text-right">Net</TableHead>
                                        <TableHead className="text-right">Bonus</TableHead>
                                        <TableHead className="text-right">Manual Deduction</TableHead>
                                        <TableHead>Payment Status</TableHead>
                                        <TableHead>Remarks</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {(run.items || []).map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>
                                                <div className="font-semibold text-slate-900">{item.employee_name}</div>
                                                <div className="text-xs text-slate-500">{item.employee_code} | {item.salary_mode}</div>
                                            </TableCell>
                                            <TableCell className="text-right">{item.working_days}</TableCell>
                                            <TableCell className="text-right">{item.paid_days}</TableCell>
                                            <TableCell className="text-right">{item.present_days}</TableCell>
                                            <TableCell className="text-right">{item.paid_leave_days}</TableCell>
                                            <TableCell className="text-right">{item.lwp_days}</TableCell>
                                            <TableCell className="text-right">{item.ot_hours}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.base_amount)}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.ot_amount)}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.gross_amount)}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.advance_outstanding)}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.suggested_advance_recovery)}</TableCell>
                                            <TableCell className="text-right">
                                                <Input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    value={draftAdjustments[item.id]?.advance_recovery || item.advance_recovery || ''}
                                                    onChange={(event) => updateDraft(item.id, 'advance_recovery', event.target.value)}
                                                    className="w-[130px] text-right"
                                                />
                                            </TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.total_deductions)}</TableCell>
                                            <TableCell className="text-right font-semibold">{formatCurrency(item.net_amount)}</TableCell>
                                            <TableCell className="text-right"><Input type="number" step="0.01" value={draftAdjustments[item.id]?.manual_bonus || item.manual_bonus || ''} onChange={(event) => updateDraft(item.id, 'manual_bonus', event.target.value)} className="w-[110px] text-right" /></TableCell>
                                            <TableCell className="text-right"><Input type="number" step="0.01" value={draftAdjustments[item.id]?.manual_deduction || item.manual_deduction || ''} onChange={(event) => updateDraft(item.id, 'manual_deduction', event.target.value)} className="w-[130px] text-right" /></TableCell>
                                            <TableCell>
                                                <Select value={draftAdjustments[item.id]?.payment_status || item.payment_status || 'Pending'} onValueChange={(value) => updateDraft(item.id, 'payment_status', value)}>
                                                    <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Pending">Pending</SelectItem>
                                                        <SelectItem value="Partially Paid">Partially Paid</SelectItem>
                                                        <SelectItem value="Paid">Paid</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                            <TableCell><Input value={draftAdjustments[item.id]?.remarks || item.remarks || ''} onChange={(event) => updateDraft(item.id, 'remarks', event.target.value)} className="w-[180px]" /></TableCell>
                                            <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => saveItem(item.id)}>Save</Button></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
