'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, Edit, FileText, History, RefreshCw, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { API, formatCurrency, formatDate, StatCard } from './hrShared'
import { formatDateDDMMYYYY } from '@/components/ui/DateInput'
import { openProtectedFile } from '@/lib/auth-url'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

function ReadRow({ label, value }) {
    return (
        <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</div>
            <div className="mt-1 text-sm text-slate-700">{value || '-'}</div>
        </div>
    )
}

function formatDeductionRule(rule) {
    const value = Number(rule?.value || 0)
    if (rule?.calculation_type === 'Percent of Base Pay') return `${value}% of base pay`
    if (rule?.calculation_type === 'Percent of Basic + DA Salary') return `${value}% of basic + DA salary`
    if (rule?.calculation_type === 'Percent of Gross Pay') return `${value}% of gross pay`
    return formatCurrency(value)
}

export default function EmployeeView({ employee, onBack, onEdit, onRejoin }) {
    const [detail, setDetail] = useState(employee)
    const [loading, setLoading] = useState(true)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAudit, setShowAudit] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)

    useEffect(() => {
        async function fetchDetail() {
            try {
                setLoading(true)
                const response = await fetch(`${API}/employees/${employee.id}`)
                const data = await response.json()
                if (data.success) setDetail(data.data)
            } catch (error) {
                console.error(error)
            } finally {
                setLoading(false)
            }
        }
        fetchDetail()
    }, [employee.id])

    const leaveBalances = detail.leave_balances || []
    const payrollDeductions = detail.resolved_payroll_deductions || []
    const salaryBreakup = detail.salary_breakup || {
        basic_da_amount: 0,
        hra_amount: 0,
        conveyance_amount: 0,
        basic_da_percent: 0,
        hra_percent: 0,
        conveyance_percent: 0,
        monthly_gross_salary: 0
    }

    async function fetchAuditTrail() {
        try {
            setLoadingAudit(true)
            const response = await fetch(`${API}/employees/${employee.id}/audit`)
            const data = await response.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAudit(true)
            }
        } catch (error) {
            console.error(error)
        } finally {
            setLoadingAudit(false)
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <Button onClick={onBack} className="mb-2 bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{detail.employee_code}</h1>
                        <Badge variant="outline" className={detail.status === 'Active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}>
                            {detail.status}
                        </Badge>
                        <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">{detail.employment_status || 'Confirmed'}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-slate-500">{detail.name} • {detail.department || 'Department not set'} • {detail.designation || 'Designation not set'}</p>
                </div>
                <div className="flex gap-2">
                    {loading ? <Button variant="outline" disabled><RefreshCw size={16} className="mr-2 animate-spin" /> Loading</Button> : null}
                    <Button variant="outline" onClick={fetchAuditTrail} disabled={loadingAudit} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                        <History size={16} className="mr-2" /> {loadingAudit ? 'Loading Audit' : 'Audit Trail'}
                    </Button>
                    {(detail.employment_status === 'Exited' || detail.status !== 'Active') ? (
                        <Button onClick={() => onRejoin(detail)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                            <UserPlus size={16} className="mr-2" /> Rejoin As New Record
                        </Button>
                    ) : null}
                    <Button onClick={() => onEdit(detail)} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Edit size={16} className="mr-2" /> Edit</Button>
                </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Salary Mode" value={detail.salary_mode || 'Daily'} helper="Current payroll basis" tone="blue" />
                <StatCard title="Daily Salary" value={formatCurrency(detail.daily_salary)} helper="Used for daily-rated payroll" tone="emerald" />
                <StatCard title="Monthly Salary" value={formatCurrency(detail.monthly_salary)} helper="Used for monthly-rated payroll" tone="amber" />
                <StatCard title="OT Rate / Hour" value={formatCurrency(detail.ot_rate_per_hour)} helper="Used in OT register" tone="slate" />
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Lifecycle & Role</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <ReadRow label="Date of Birth" value={formatDateDDMMYYYY(detail.dob)} />
                    <ReadRow label="Joining Date" value={formatDateDDMMYYYY(detail.joining_date)} />
                    <ReadRow label="Exit Date" value={formatDateDDMMYYYY(detail.exit_date)} />
                    <ReadRow label="Exit Reason" value={detail.exit_reason} />
                    <ReadRow label="Employee Type" value={detail.employee_type} />
                    <ReadRow label="Shift" value={detail.shift_name} />
                    <ReadRow label="Weekly Off" value={detail.weekly_off_days} />
                    <ReadRow label="Reporting Manager" value={detail.reporting_manager_name} />
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Documents & Bank</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <ReadRow label="UAN" value={detail.uan_number} />
                    <ReadRow label="Aadhar Number" value={detail.aadhar_number} />
                    <ReadRow label="PAN Number" value={detail.pan_number} />
                    <ReadRow label="Bank Name" value={detail.bank_name} />
                    <ReadRow label="Account Number" value={detail.bank_account_no} />
                    <ReadRow label="IFSC" value={detail.bank_ifsc} />
                    <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Aadhar File</div>
                        <div className="mt-1 text-sm text-slate-700">
                            {detail.aadhar_document_path ? <button type="button" className="text-blue-600 hover:underline" onClick={() => openProtectedFile('employees', detail.id, 'aadhar').catch((error) => toast.error(`Unable to open Aadhar file: ${error.message}`))}>Open document</button> : 'Not uploaded'}
                        </div>
                    </div>
                    <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">PAN File</div>
                        <div className="mt-1 text-sm text-slate-700">
                            {detail.pan_document_path ? <button type="button" className="text-blue-600 hover:underline" onClick={() => openProtectedFile('employees', detail.id, 'pan').catch((error) => toast.error(`Unable to open PAN file: ${error.message}`))}>Open document</button> : 'Not uploaded'}
                        </div>
                    </div>
                    <ReadRow label="Salary Notes" value={detail.salary_notes} />
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Salary Structure</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    {(detail.salary_mode === 'Monthly' || salaryBreakup.total_percent > 0) ? (
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{detail.salary_mode === 'Monthly' ? 'Monthly Gross' : 'Daily Wage'}</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(detail.salary_mode === 'Monthly' ? salaryBreakup.monthly_gross_salary : (salaryBreakup.daily_gross_salary || detail.daily_salary))}</div>
                                <div className="mt-1 text-xs text-slate-500">{detail.salary_mode === 'Monthly' ? 'Configured monthly salary' : 'Configured daily wage'}</div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Basic + DA</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(salaryBreakup.basic_da_amount)}</div>
                                <div className="mt-1 text-xs text-slate-500">{salaryBreakup.basic_da_percent}% of {detail.salary_mode === 'Monthly' ? 'gross' : 'daily wage'}</div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">HRA</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(salaryBreakup.hra_amount)}</div>
                                <div className="mt-1 text-xs text-slate-500">{salaryBreakup.hra_percent}% of {detail.salary_mode === 'Monthly' ? 'gross' : 'daily wage'}</div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Conveyance</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(salaryBreakup.conveyance_amount)}</div>
                                <div className="mt-1 text-xs text-slate-500">{salaryBreakup.conveyance_percent}% of {detail.salary_mode === 'Monthly' ? 'gross' : 'daily wage'}</div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">OT Rate / Hour</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(detail.ot_rate_per_hour)}</div>
                                <div className="mt-1 text-xs text-slate-500">Per overtime hour worked</div>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                            Daily-rated payroll uses the employee&apos;s configured daily wage and attendance-based paid days. Monthly breakup percentages are not used for this employee.
                        </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Badge variant="outline" className={detail.payroll_structure_source === 'Template' ? 'border-amber-200 bg-amber-50 text-amber-700' : detail.payroll_structure_source === 'Custom' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-blue-200 bg-blue-50 text-blue-700'}>
                            {detail.payroll_structure_source === 'Template' ? 'Using Template' : detail.payroll_structure_source === 'Custom' ? 'Custom Employee Structure' : 'Using Company Defaults'}
                        </Badge>
                        {detail.payroll_structure_template?.template_name ? (
                            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">
                                {detail.payroll_structure_template.template_name}
                            </Badge>
                        ) : null}
                    </div>
                    {payrollDeductions.length ? (
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {payrollDeductions.map((rule) => (
                                <div key={`${rule.deduction_code}-${rule.id || rule.sort_order}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="font-semibold text-slate-900">{rule.deduction_name}</div>
                                            <div className="mt-1 text-xs text-slate-500">{rule.calculation_type}</div>
                                        </div>
                                        {rule.is_statutory ? <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">Statutory</Badge> : null}
                                    </div>
                                    <div className="mt-3 text-sm text-slate-700">{formatDeductionRule(rule)}</div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-sm text-slate-500">No active recurring deductions are configured for this employee yet.</div>
                    )}
                </CardContent>
            </Card>

            <div className="grid gap-6 xl:grid-cols-2">
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Leave Balance</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {leaveBalances.length ? leaveBalances.map((item) => (
                            <div key={item.leave_code} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="font-semibold text-slate-900">{item.leave_name}</div>
                                        <div className="text-xs text-slate-400">{item.leave_code}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-lg font-semibold text-slate-900">{item.balance}</div>
                                        <div className="text-xs text-slate-500">Balance</div>
                                    </div>
                                </div>
                                <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-slate-500">
                                    <div>Opening: <span className="font-medium text-slate-700">{item.opening_balance}</span></div>
                                    <div>Credit: <span className="font-medium text-slate-700">{item.credited}</span></div>
                                    <div>Used: <span className="font-medium text-slate-700">{item.used}</span></div>
                                </div>
                            </div>
                        )) : <div className="text-sm text-slate-500">No leave balances recorded yet.</div>}
                    </CardContent>
                </Card>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Recent Payslips</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        {(detail.recent_payslips || []).length ? detail.recent_payslips.map((item) => (
                            <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <div className="font-semibold text-slate-900">{item.payslip_number}</div>
                                        <div className="text-xs text-slate-400">{item.month}/{item.year}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-semibold text-slate-900">{formatCurrency(item.net_salary)}</div>
                                        <div className="text-xs text-slate-500">{item.status}</div>
                                    </div>
                                </div>
                            </div>
                        )) : <div className="text-sm text-slate-500">No payslips generated yet.</div>}
                    </CardContent>
                </Card>
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Recent Overtime</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                    {(detail.recent_overtime || []).length ? detail.recent_overtime.map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                            <div>
                                <div className="font-medium text-slate-900">{formatDate(item.ot_date)}</div>
                                <div className="text-xs text-slate-500">{item.remarks || 'No remarks'}</div>
                            </div>
                            <div className="text-right">
                                <div className="font-semibold text-slate-900">{item.ot_hours} hrs</div>
                                <div className="text-xs text-slate-500">{formatCurrency(item.ot_amount)}</div>
                            </div>
                        </div>
                    )) : <div className="text-sm text-slate-500">No overtime entries yet.</div>}
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAudit}
                onOpenChange={setShowAudit}
                title={`Audit Trail - ${detail.employee_code}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}
