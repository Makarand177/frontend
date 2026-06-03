'use client'
import { useState } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, XCircle, History, X } from 'lucide-react'
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

export default function VendorPaymentView({ payment, onBack }) {
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)

    const handleCancel = async () => {
        const reason = prompt('Cancellation reason:')
        if (!reason?.trim()) return
        if (!(await confirm({
            title: 'Cancel Vendor Payment?',
            message: 'Cancel this payment? This will reverse invoice balances.',
            danger: true,
            confirmText: 'Yes, cancel',
            cancelText: 'Keep'
        }))) return
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-payments/${payment.id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cancel_reason: reason }) })
            const data = await res.json()
            if (data.success) { toast.success('Payment cancelled'); onBack() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { toast.error(error.message || 'Error cancelling payment') }
        setSaving(false)
    }

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/audit-log?table_name=vendor_payments&record_id=${payment.id}`)
            const data = await res.json()
            if (data.success) { setAuditTrail(data.data || []); setShowAuditModal(true) }
        } catch (error) { console.error('Error:', error) }
    }

    const formatDate = (d) => formatDateDisplay(d)
    const formatDateTime = (d) => formatDateTimeDisplay(d)
    const formatCurrency = (amt) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amt || 0)
    const getStatusColor = (s, doc) => doc === 2 || s === 'Cancelled' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                    <div><div className="flex items-center gap-3"><h1 className="text-2xl font-bold">{payment.payment_number}</h1><Badge className={`text-base px-3 py-1 ${getStatusColor(payment.status, payment.doc_status)}`}>{payment.status}</Badge></div><p className="text-slate-500">{payment.vendor_name}</p></div>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"><History size={16} className="mr-2" /> Audit Trail</Button>
                    {payment.doc_status !== 2 && <Button variant="destructive" onClick={handleCancel} disabled={saving}><XCircle size={16} className="mr-2" /> Cancel</Button>}
                </div>
            </div>
            {payment.cancel_reason && <Card className="p-4 bg-red-50 border-red-200"><strong>Cancelled:</strong> {payment.cancel_reason}</Card>}
            <div className="grid grid-cols-2 gap-6">
                <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Payment Details</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Date:</span><span>{formatDate(payment.payment_date)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Method:</span><span>{payment.payment_method || '-'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Reference:</span><span>{payment.reference_number || '-'}</span></div>
                    {payment.notes && <div><span className="text-slate-500">Notes:</span><p className="mt-1">{payment.notes}</p></div>}
                </CardContent></Card>
                <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Amount Summary</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
                    <div className="flex justify-between text-lg font-bold"><span>Total Payment:</span><span className="text-blue-600">{formatCurrency(payment.total_amount)}</span></div>
                    <div className="flex justify-between text-green-600"><span>Allocated:</span><span>{formatCurrency(payment.allocated_amount)}</span></div>
                </CardContent></Card>
            </div>
            <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Invoice Allocations</CardTitle></CardHeader><CardContent>
                {(!payment.allocations || payment.allocations.length === 0) ? <p className="text-slate-500 text-center py-4">No invoices linked</p> : (
                    <table className="w-full text-sm"><thead className="bg-gray-50"><tr><th className="p-3 text-left">Invoice #</th><th className="p-3 text-left">Vendor Invoice</th><th className="p-3 text-right">Invoice Total</th><th className="p-3 text-right">Amount Paid</th></tr></thead>
                        <tbody className="divide-y">{payment.allocations.map((a, i) => (<tr key={i} className="hover:bg-gray-50"><td className="p-3 font-medium text-blue-600">{a.invoice_number}</td><td className="p-3">{a.vendor_invoice_no || '-'}</td><td className="p-3 text-right">{formatCurrency(a.invoice_amount)}</td><td className="p-3 text-right font-semibold text-green-600">{formatCurrency(a.amount_allocated)}</td></tr>))}</tbody>
                        <tfoot className="bg-slate-50 font-semibold"><tr><td colSpan={3} className="p-3 text-right">Total Allocated:</td><td className="p-3 text-right text-green-600">{formatCurrency(payment.allocated_amount)}</td></tr></tfoot>
                    </table>
                )}
            </CardContent></Card>
            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${payment.payment_number}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}
