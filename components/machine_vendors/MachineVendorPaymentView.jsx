'use client'
import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, History, XCircle } from 'lucide-react'
import { formatDateDisplay } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

const formatINR = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v || 0)
const formatDate = (d) => formatDateDisplay(d)

export default function MachineVendorPaymentView({ payment, onBack }) {
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)
    const [loadingAuditTrail, setLoadingAuditTrail] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAuditTrail(true)
        try {
            const res = await fetch(`/api/audit-log?table_name=machine_vendor_payments&record_id=${payment.id}`)
            const data = await res.json()
            if (!data.success) throw new Error(data.error || 'Failed to load audit trail')
            setAuditTrail(data.data || [])
            setShowAuditTrail(true)
        } catch (error) {
            toast.error(error.message)
        } finally {
            setLoadingAuditTrail(false)
        }
    }

    const handleCancel = async () => {
        const reason = prompt('Enter cancellation reason:')
        if (!reason?.trim()) return
        const ok = await confirm({
            title: 'Cancel Payment?',
            message: 'Cancel this payment? All invoice balances will be reversed.',
            danger: true,
            confirmText: 'Cancel Payment',
            cancelText: 'Keep'
        })
        if (!ok) return
        setSaving(true)
        try {
            const res = await fetch(`/api/machine-vendor-payments/${payment.id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason })
            })
            const data = await res.json()
            if (data.success) { toast.success('Payment cancelled successfully'); onBack() }
            else toast.error(data.error)
        } catch (e) { toast.error(e.message) }
        setSaving(false)
    }

    const statusColor = (s) => s === 'Cancelled' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
    const totalAdjustments = (payment.allocations || []).reduce((sum, allocation) => (
        sum +
        (parseFloat(allocation.tds_amount) || 0) +
        (parseFloat(allocation.discount_amount) || 0) +
        (parseFloat(allocation.other_adjustment_amount) || 0)
    ), 0)
    const totalSettled = (parseFloat(payment.allocated_amount) || 0) + totalAdjustments

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                    <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-semibold">{payment.payment_number}</h1>
                            <Badge className={`text-base px-3 py-1 ${statusColor(payment.status)}`}>{payment.status}</Badge>
                        </div>
                        <p className="text-slate-500">{payment.vendor_name}</p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button variant="outline" onClick={fetchAuditTrail} disabled={loadingAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:-translate-y-0.5 hover:bg-orange-200">
                        <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                    </Button>
                    {payment.status !== 'Cancelled' && (
                        <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                            <XCircle size={16} className="mr-2" /> Cancel Payment
                        </Button>
                    )}
                </div>
            </div>
            </div>

            {payment.cancel_reason && (
                <Card className="rounded-xl bg-red-50 p-6 text-red-600 shadow-sm">
                    <strong>Cancellation Reason:</strong> {payment.cancel_reason}
                </Card>
            )}

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Card className="rounded-xl bg-white shadow-sm">
                    <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Payment Details</CardTitle></CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Date:</span><span>{formatDate(payment.payment_date)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Method:</span><span>{payment.payment_method || '-'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Reference:</span><span>{payment.reference_number || '-'}</span></div>
                        {payment.notes && <div><span className="text-slate-500">Notes:</span><p className="mt-1">{payment.notes}</p></div>}
                    </CardContent>
                </Card>
                <Card className="rounded-xl bg-white shadow-sm">
                    <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Amount Summary</CardTitle></CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between text-lg font-bold">
                            <span>Total Payment:</span>
                            <span className="text-blue-600">{formatINR(payment.total_amount)}</span>
                        </div>
                        <div className="flex justify-between text-green-600">
                            <span>Allocated:</span>
                            <span>{formatINR(payment.allocated_amount)}</span>
                        </div>
                        <div className="flex justify-between text-blue-600">
                            <span>Adjustments:</span>
                            <span>{formatINR(totalAdjustments)}</span>
                        </div>
                        <div className="flex justify-between font-semibold text-emerald-700">
                            <span>Total Settled:</span>
                            <span>{formatINR(totalSettled)}</span>
                        </div>
                        <div className={`flex justify-between border-t pt-2 ${parseFloat(payment.unlinked_amount) > 0 ? 'text-orange-600 font-semibold' : ''}`}>
                            <span>Unlinked:</span>
                            <span>{formatINR(payment.unlinked_amount)}</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="rounded-xl bg-white shadow-sm">
                <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Invoice Allocations</CardTitle></CardHeader>
                <CardContent>
                    {(!payment.allocations || payment.allocations.length === 0)
                        ? <p className="text-slate-500 text-center py-4">No invoices linked to this payment</p>
                        : (
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-3 text-left">Invoice #</th>
                                        <th className="p-3 text-right">Invoice Total</th>
                                        <th className="p-3 text-right">Allocation Amount</th>
                                        <th className="p-3 text-right">TDS</th>
                                        <th className="p-3 text-right">Discount</th>
                                        <th className="p-3 text-right">Others</th>
                                        <th className="p-3 text-right">Settled</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payment.allocations.map((a, i) => {
                                        const settledAmount =
                                            (parseFloat(a.amount_allocated) || 0) +
                                            (parseFloat(a.tds_amount) || 0) +
                                            (parseFloat(a.discount_amount) || 0) +
                                            (parseFloat(a.other_adjustment_amount) || 0)
                                        return (
                                            <tr key={i} className="border-b hover:bg-gray-50">
                                                <td className="p-3 font-medium text-blue-600">{a.invoice_number}</td>
                                                <td className="p-3 text-right">{formatINR(a.invoice_amount)}</td>
                                                <td className="p-3 text-right">{formatINR(a.amount_allocated)}</td>
                                                <td className="p-3 text-right text-blue-600">{formatINR(a.tds_amount)}</td>
                                                <td className="p-3 text-right text-blue-600">{formatINR(a.discount_amount)}</td>
                                                <td className="p-3 text-right text-blue-600">{formatINR(a.other_adjustment_amount)}</td>
                                                <td className="p-3 text-right font-semibold text-green-600">{formatINR(settledAmount)}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                                <tfoot className="bg-slate-50 font-semibold">
                                    <tr>
                                        <td colSpan={2} className="p-3 text-right">Totals:</td>
                                        <td className="p-3 text-right text-green-600">{formatINR(payment.allocated_amount)}</td>
                                        <td className="p-3 text-right text-blue-600">{formatINR((payment.allocations || []).reduce((sum, row) => sum + (parseFloat(row.tds_amount) || 0), 0))}</td>
                                        <td className="p-3 text-right text-blue-600">{formatINR((payment.allocations || []).reduce((sum, row) => sum + (parseFloat(row.discount_amount) || 0), 0))}</td>
                                        <td className="p-3 text-right text-blue-600">{formatINR((payment.allocations || []).reduce((sum, row) => sum + (parseFloat(row.other_adjustment_amount) || 0), 0))}</td>
                                        <td className="p-3 text-right text-green-700">{formatINR(totalSettled)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        )
                    }
                </CardContent>
            </Card>

            <div className="flex flex-wrap justify-start gap-3">
                <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                {payment.status !== 'Cancelled' && (
                    <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                        <XCircle size={16} className="mr-2" /> Cancel Payment
                    </Button>
                )}
            </div>

            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title={payment?.payment_number ? `Audit Trail - ${payment.payment_number}` : 'Audit Trail'}
                auditTrail={auditTrail}
            />
        </div>
    )
}

