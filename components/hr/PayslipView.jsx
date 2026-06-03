'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, FileDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { API, formatCurrency, formatDate, MONTHS, formatQty } from './hrShared'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'

export default function PayslipView({ payslip, onBack }) {
    const [detail, setDetail] = useState(payslip)
    const [paymentRef, setPaymentRef] = useState('')
    const [marking, setMarking] = useState(false)

    useEffect(() => {
        async function fetchDetail() {
            const response = await fetch(`${API}/payslips/${payslip.id}`)
            const data = await response.json()
            if (data.success) setDetail(data.data)
        }
        fetchDetail()
    }, [payslip.id])

    async function markPaid() {
        try {
            setMarking(true)
            const response = await fetch(`${API}/payslips/${detail.id}/mark-paid`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payment_reference: paymentRef })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to mark payslip as paid.')
            setDetail(data.data)
        } catch (error) {
            console.error(error)
            toast.error(error.message || 'Failed to mark payslip as paid.')
        } finally {
            setMarking(false)
        }
    }

    function generatePdf() {
        openAuthenticatedApiUrl(`/api/payslips/${detail.id}/pdf`).catch((error) => {
            toast.error(error.message || 'Failed to open payslip PDF.')
        })
    }

    const earnings = detail.earnings_json || []
    const deductions = detail.deductions_json || []

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <Button variant="ghost" onClick={onBack} className="-ml-2 mb-2 text-slate-600 hover:text-slate-900">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{detail.payslip_number}</h1>
                        <Badge variant="outline" className={detail.status === 'Paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
                            {detail.status}
                        </Badge>
                    </div>
                    <p className="mt-2 text-sm text-slate-500">{MONTHS[(detail.month || 1) - 1]} {detail.year} • {detail.employee_name}</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={generatePdf}>
                        <FileDown size={16} className="mr-2" /> Generate PDF
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 xl:grid-cols-3">
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Employee Snapshot</CardTitle></CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <div><span className="text-slate-500">Name:</span> <span className="font-medium">{detail.employee_name}</span></div>
                        <div><span className="text-slate-500">Code:</span> <span className="font-medium">{detail.employee_code}</span></div>
                        <div><span className="text-slate-500">Department:</span> <span className="font-medium">{detail.department || '-'}</span></div>
                        <div><span className="text-slate-500">Designation:</span> <span className="font-medium">{detail.designation || '-'}</span></div>
                        <div><span className="text-slate-500">Joining Date:</span> <span className="font-medium">{formatDate(detail.joining_date)}</span></div>
                        <div><span className="text-slate-500">UAN:</span> <span className="font-medium">{detail.uan_number || '-'}</span></div>
                        <div><span className="text-slate-500">Bank:</span> <span className="font-medium">{detail.bank_name || '-'}</span></div>
                        <div><span className="text-slate-500">Account:</span> <span className="font-medium">{detail.bank_account_no || '-'}</span></div>
                    </CardContent>
                </Card>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Attendance & OT</CardTitle></CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <div><span className="text-slate-500">Working Days:</span> <span className="font-medium">{formatQty(detail.total_working_days)}</span></div>
                        <div><span className="text-slate-500">Paid Days:</span> <span className="font-medium">{formatQty(detail.paid_days)}</span></div>
                        <div><span className="text-slate-500">Present:</span> <span className="font-medium">{detail.days_present}</span></div>
                        <div><span className="text-slate-500">Paid Leave:</span> <span className="font-medium">{detail.paid_leaves}</span></div>
                        <div><span className="text-slate-500">Weekly Off:</span> <span className="font-medium">{formatQty(detail.weekly_off_days)}</span></div>
                        <div><span className="text-slate-500">Holidays:</span> <span className="font-medium">{detail.holidays}</span></div>
                        <div><span className="text-slate-500">Half Day:</span> <span className="font-medium">{formatQty(detail.half_days)}</span></div>
                        <div><span className="text-slate-500">Absent:</span> <span className="font-medium">{detail.days_absent}</span></div>
                        <div><span className="text-slate-500">LWP:</span> <span className="font-medium">{detail.lwp_days}</span></div>
                        <div><span className="text-slate-500">OT Hours:</span> <span className="font-medium">{formatQty(detail.ot_hours)}</span></div>
                    </CardContent>
                </Card>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Payout Summary</CardTitle></CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Base Pay</span><span>{formatCurrency(detail.base_pay)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">OT Pay</span><span>{formatCurrency(detail.ot_pay)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Gross</span><span>{formatCurrency(detail.gross_salary)}</span></div>
                        <div className="flex justify-between text-rose-600"><span>Deductions</span><span>{formatCurrency(detail.deductions)}</span></div>
                        <div className="border-t border-slate-200 pt-3 text-lg font-semibold text-slate-900">
                            <div className="flex justify-between"><span>Net Salary</span><span>{formatCurrency(detail.net_salary)}</span></div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Earnings Breakup</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {earnings.length ? earnings.map((item, index) => (
                            <div key={`${item.label}-${index}`} className="flex justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                                <span>{item.label}</span>
                                <span className="font-medium">{formatCurrency(item.amount)}</span>
                            </div>
                        )) : <div className="text-sm text-slate-500">No earnings breakup stored.</div>}
                    </CardContent>
                </Card>
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Deductions Breakup</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {deductions.length ? deductions.map((item, index) => (
                            <div key={`${item.label}-${index}`} className="flex justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                                <span>{item.label}</span>
                                <span className="font-medium">{formatCurrency(item.amount)}</span>
                            </div>
                        )) : <div className="text-sm text-slate-500">No line-wise deductions stored.</div>}
                    </CardContent>
                </Card>
            </div>

            {detail.status === 'Paid' ? (
                <Card className="border-emerald-200 bg-emerald-50">
                    <CardContent className="flex items-center gap-3 p-5 text-sm text-emerald-800">
                        <CheckCircle2 size={18} />
                        Paid on {formatDate(detail.paid_date)} {detail.payment_reference ? `• Ref ${detail.payment_reference}` : ''}
                    </CardContent>
                </Card>
            ) : (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Mark Salary Paid</CardTitle></CardHeader>
                    <CardContent className="flex flex-col gap-3 sm:flex-row">
                        <Input value={paymentRef} onChange={(event) => setPaymentRef(event.target.value)} placeholder="Payment reference / bank txn no." />
                        <Button onClick={markPaid} disabled={marking}>
                            <CheckCircle2 size={16} className="mr-2" /> {marking ? 'Saving...' : 'Mark Paid'}
                        </Button>
                    </CardContent>
                </Card>
            )}
        </div>
    )
}
