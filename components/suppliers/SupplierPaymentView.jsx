'use client'
import { useState } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, CreditCard, History, XCircle, X } from 'lucide-react'
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

export default function SupplierPaymentView({ payment, onBack }) {
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)

    const handleCancel = async () => {
        const reason = prompt('Enter cancellation reason:')
        if (!reason || !reason.trim()) {
            toast.warning('Cancellation reason is required')
            return
        }

        if (!(await confirm({
            title: 'Cancel this payment?',
            message: `This will:\n- Reverse invoice balances\n- Restore invoice statuses\n\nReason: ${reason}`,
            danger: true,
            confirmText: 'Yes, cancel',
            cancelText: 'Keep'
        }))) return

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-payments/${payment.id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason,  })
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Payment cancelled successfully')
                onBack()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error cancelling payment:', error)
            toast.error(error.message || 'Error cancelling payment')
        }
        setSaving(false)
    }

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/audit-log?table_name=supplier_payments&record_id=${payment.id}`)
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditModal(true)
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
    }

    const formatDate = (dateStr) => formatDateDisplay(dateStr)

    const formatDateTime = (dateStr) => formatDateTimeDisplay(dateStr)

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const getStatusBadge = (status, docStatus) => {
        if (docStatus === 2 || status === 'Cancelled') {
            return <Badge className="bg-red-100 text-red-800 text-base px-3 py-1">Cancelled</Badge>
        }
        return <Badge className="bg-green-100 text-green-800 text-base px-3 py-1">Posted</Badge>
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold">{payment.payment_number}</h1>
                            {getStatusBadge(payment.status, payment.doc_status)}
                        </div>
                        <p className="text-slate-500">Supplier: {payment.supplier_name}</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                        <History size={16} className="mr-2" /> Audit Trail
                    </Button>
                    {payment.doc_status !== 2 && (
                        <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                            <XCircle size={16} className="mr-2" /> Cancel Payment
                        </Button>
                    )}
                </div>
            </div>

            {/* Cancel Reason */}
            {payment.doc_status === 2 && payment.cancel_reason && (
                <Card className="p-4 bg-red-50 border-red-200">
                    <div className="text-red-800">
                        <strong>Cancellation Reason:</strong> {payment.cancel_reason}
                    </div>
                </Card>
            )}

            {/* Payment Info */}
            <div className="grid grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <CreditCard size={16} /> Payment Details
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Payment Date:</span>
                            <span className="font-medium">{formatDate(payment.payment_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Payment Method:</span>
                            <span className="font-medium">{payment.payment_method || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Reference #:</span>
                            <span className="font-medium">{payment.reference_number || '-'}</span>
                        </div>
                        {payment.notes && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">Notes:</span>
                                <span className="font-medium">{payment.notes}</span>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Amount Summary</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between text-lg font-bold">
                            <span>Total Payment:</span>
                            <span className="text-blue-600">{formatCurrency(payment.total_amount)}</span>
                        </div>
                        <div className="flex justify-between text-green-600">
                            <span>Allocated to Invoices:</span>
                            <span>{formatCurrency(payment.allocated_amount)}</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Allocations */}
            <Card>
                <CardHeader>
                    <CardTitle>Invoice Allocations</CardTitle>
                </CardHeader>
                <CardContent>
                    {(!payment.allocations || payment.allocations.length === 0) ? (
                        <p className="text-slate-500 text-center py-4">No invoices linked to this payment</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-100">
                                    <tr>
                                        <th className="p-3 text-left">Invoice #</th>
                                        <th className="p-3 text-left">Supplier Invoice #</th>
                                        <th className="p-3 text-right">Invoice Total</th>
                                        <th className="p-3 text-right">Amount Paid</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payment.allocations.map((alloc, i) => (
                                        <tr key={i} className="border-b">
                                            <td className="p-3 font-medium text-blue-600">{alloc.invoice_number}</td>
                                            <td className="p-3">{alloc.supplier_invoice_no || '-'}</td>
                                            <td className="p-3 text-right">{formatCurrency(alloc.invoice_amount)}</td>
                                            <td className="p-3 text-right font-semibold text-green-600">
                                                {formatCurrency(alloc.amount_allocated)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-slate-50 font-semibold">
                                    <tr>
                                        <td colSpan={3} className="p-3 text-right">Total Allocated:</td>
                                        <td className="p-3 text-right text-green-600">
                                            {formatCurrency(payment.allocated_amount)}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${payment.payment_number}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}

