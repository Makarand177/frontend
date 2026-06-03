'use client'
import { useState } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CheckCircle, XCircle, Download, FileText, History } from 'lucide-react'
import { formatAddressSummary, getAddressLabel, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import DocumentPageHeader from '@/components/ui/document-page-header'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { buildGstBreakdownRows } from '@/lib/gst-breakdown'
import PayableInvoicePaymentInfo from '@/components/payments/PayableInvoicePaymentInfo'

export default function VendorInvoiceView({ invoice, onBack }) {
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/audit-log?table_name=vendor_invoices&record_id=${invoice.id}`)
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditTrail(true)
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
    }

    const handlePost = async () => {
        if (!(await confirm({
            title: 'Post Vendor Invoice?',
            message: 'Post this invoice?',
            confirmText: 'Post',
            cancelText: 'Cancel'
        }))) return
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-invoices/${invoice.id}/finalize`, { method: 'POST' })
            const data = await res.json()
            if (data.success) { toast.success('Invoice posted'); onBack() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { toast.error(error.message || 'Error posting invoice') }
        setSaving(false)
    }

    const handleCancel = async () => {
        const reason = prompt('Cancellation reason:')
        if (!reason?.trim()) return
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-invoices/${invoice.id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cancel_reason: reason }) })
            const data = await res.json()
            if (data.success) { toast.success('Invoice cancelled'); onBack() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { toast.error(error.message || 'Error cancelling invoice') }
        setSaving(false)
    }

    const formatDate = (d) => formatDateDisplay(d)
    const formatCurrency = (amt) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amt || 0)
    const getStatusColor = (s) => ({ Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800', 'Partially Paid': 'bg-blue-100 text-blue-800', 'Fully Paid': 'bg-purple-100 text-purple-800' }[s] || 'bg-slate-100')
    const billingAddress = mapSnapshotToAddress({
        id: invoice.billing_address_id,
        label: invoice.billing_address_label,
        address_line1: invoice.billing_address_line1,
        address_line2: invoice.billing_address_line2,
        city: invoice.billing_city,
        state: invoice.billing_state,
        pincode: invoice.billing_pincode,
        country: invoice.billing_country
    }, 'Billing Address')
    const deliveryAddress = mapSnapshotToAddress({
        id: invoice.delivery_address_id,
        label: invoice.delivery_address_label,
        address_line1: invoice.delivery_address_line1,
        address_line2: invoice.delivery_address_line2,
        city: invoice.delivery_city,
        state: invoice.delivery_state,
        pincode: invoice.delivery_pincode,
        country: invoice.delivery_country
    }, 'Delivery Address')
    const taxBreakdownRows = buildGstBreakdownRows(invoice.items || [], invoice.tax_treatment)

    const renderAddressCard = (title, address) => (
        <Card className="erp-document-section">
            <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
                <div className="font-medium">{invoice.vendor_name}</div>
                <div className="text-slate-500">{getAddressLabel(address, title)}</div>
                <div className="whitespace-pre-line">{formatAddressSummary(address)?.split(', ').join('\n') || 'No address details recorded.'}</div>
                <div>GSTIN: {invoice.vendor_gstin || 'N/A'}</div>
            </CardContent>
        </Card>
    )

    return (
        <div className="space-y-6">
            <DocumentPageHeader
                onBack={onBack}
                kicker="Vendor Invoice"
                kickerIcon={FileText}
                title={invoice.invoice_number}
                badge={<Badge className={`text-base px-3 py-1 ${getStatusColor(invoice.status)}`}>{invoice.status}</Badge>}
                subtitle={invoice.vendor_name}
                metrics={[
                    { label: 'Invoice Date', value: formatDate(invoice.invoice_date) },
                    { label: 'Due Date', value: formatDate(invoice.due_date) },
                    { label: 'Balance Due', value: formatCurrency(invoice.balance_due), valueClassName: 'erp-numeric text-amber-700' },
                    { label: 'Grand Total', value: formatCurrency(invoice.grand_total), valueClassName: 'erp-numeric text-cyan-800' }
                ]}
                actions={
                    <>
                        <Button
                            variant="outline"
                            className="bg-slate-900 text-white hover:bg-slate-950 hover:text-white"
                            onClick={() => openAuthenticatedApiUrl(`/api/vendor-invoices/${invoice.id}/pdf?t=${Date.now()}`)}
                        >
                            <Download size={16} className="mr-2" /> Generate PDF
                        </Button>
                        <Button variant="outline" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                            <History size={16} className="mr-2" /> Audit Trail
                        </Button>
                        {invoice.doc_status === 0 && <Button className="bg-green-600 hover:bg-green-700" onClick={handlePost} disabled={saving}><CheckCircle size={16} className="mr-2" /> Finalize</Button>}
                        {invoice.doc_status !== 2 && <Button variant="destructive" onClick={handleCancel} disabled={saving}><XCircle size={16} className="mr-2" /> Cancel</Button>}
                    </>
                }
            />
            {invoice.cancel_reason && <Card className="erp-document-section border-red-200 bg-red-50 p-4"><strong>Cancelled:</strong> {invoice.cancel_reason}</Card>}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Invoice Details</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Vendor Invoice #:</span><span>{invoice.vendor_invoice_no || '-'}</span></div>
                    <div className="flex flex-col gap-1 xl:flex-row xl:items-start xl:justify-between">
                        <span className="text-slate-500">Linked POs:</span>
                        <span className="font-mono text-right break-all xl:max-w-[60%]">{[...new Set((invoice.items || []).map(i => i.po_number).filter(Boolean))].join(', ') || '-'}</span>
                    </div>
                    <div className="flex justify-between"><span className="text-slate-500">Date:</span><span>{formatDate(invoice.invoice_date)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Due Date:</span><span>{formatDate(invoice.due_date)}</span></div>
                </CardContent></Card>
                <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Amount</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Subtotal:</span><span>{formatCurrency(invoice.subtotal)}</span></div>
                    {taxBreakdownRows.map((row) => (
                        <div key={row.label} className="flex justify-between">
                            <span className="text-slate-500">{row.label}:</span>
                            <span>{formatCurrency(row.amount)}</span>
                        </div>
                    ))}
                    <div className="flex justify-between"><span className="text-slate-500">Total GST:</span><span>{formatCurrency(invoice.gst_amount)}</span></div>
                    <div className="flex justify-between font-bold border-t pt-2"><span>Grand Total:</span><span className="text-green-600">{formatCurrency(invoice.grand_total)}</span></div>
                    {parseFloat(invoice.total_debit_note_amount || 0) > 0 && (
                        <div className="flex justify-between"><span className="text-slate-500">Debit Notes:</span><span className="text-red-600">{formatCurrency(invoice.total_debit_note_amount)}</span></div>
                    )}
                    <div className="flex justify-between"><span className="text-slate-500">Amount Paid:</span><span className="text-green-600">{formatCurrency(invoice.amount_paid)}</span></div>
                    <div className="flex justify-between font-semibold"><span>Balance Due:</span><span className="text-orange-600">{formatCurrency(invoice.balance_due)}</span></div>
                </CardContent></Card>
            </div>
            {(invoice.proforma_deductions || []).length > 0 && (
                <Card>
                    <CardHeader><CardTitle>Proforma Deductions</CardTitle></CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-100">
                                    <tr>
                                        <th className="p-3 text-left">PI Number</th>
                                        <th className="p-3 text-left">Linked PO</th>
                                        <th className="p-3 text-left">PI Date</th>
                                        <th className="p-3 text-right">Deducted</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoice.proforma_deductions.map((deduction) => (
                                        <tr key={deduction.id || deduction.pi_id} className="border-b">
                                            <td className="p-3 font-mono text-indigo-700">{deduction.pi_number}</td>
                                            <td className="p-3">{deduction.linked_ref || '-'}</td>
                                            <td className="p-3">{formatDate(deduction.pi_date)}</td>
                                            <td className="p-3 text-right font-semibold text-red-600">- {formatCurrency(deduction.deduction_amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}
            {(billingAddress || deliveryAddress) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {renderAddressCard('Billing Address', billingAddress)}
                    {renderAddressCard('Delivery Address', deliveryAddress || billingAddress)}
                </div>
            )}
            <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Line Items</CardTitle></CardHeader><CardContent>
                <div className="overflow-x-auto">
                <table className="w-full min-w-[940px] text-sm"><thead className="bg-gray-50"><tr><th className="p-3">#</th><th className="p-3 text-left">Item Code</th><th className="p-3 text-left">Description</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Rate</th><th className="p-3 text-right">Amount</th><th className="p-3 text-right">GST</th><th className="p-3 text-right">Total</th></tr></thead>
                    <tbody>{(invoice.items || []).map((item, idx) => (<tr key={idx} className="border-b"><td className="p-3 text-center">{idx + 1}</td><td className="p-3">{item.item_description}</td><td className="p-3 text-slate-600">{item.specifications || '-'}</td><td className="p-3 text-right">{item.qty_billed}</td><td className="p-3 text-right">{formatCurrency(item.rate)}</td><td className="p-3 text-right">{formatCurrency(item.amount)}</td><td className="p-3 text-right">{formatCurrency(item.gst_amount)}</td><td className="p-3 text-right font-semibold">{formatCurrency(item.total_amount)}</td></tr>))}</tbody>
                </table>
                </div>
            </CardContent></Card>
            <PayableInvoicePaymentInfo
                paymentInfo={invoice.payment_info}
                paymentModuleHash="vendor-payments"
                paymentModuleLabel="Vendor Outward Payments"
                debitNoteModuleHash="vendor-debit-notes"
                proformaModuleHash="proforma-vendor"
                onNavigateAway={onBack}
            />
            {invoice.terms_conditions && <Card className="erp-document-section"><CardHeader><CardTitle>Terms & Conditions</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap">{invoice.terms_conditions}</p></CardContent></Card>}
            {invoice.notes && <Card className="erp-document-section"><CardHeader><CardTitle>Notes</CardTitle></CardHeader><CardContent><p>{invoice.notes}</p></CardContent></Card>}
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title={`Audit Trail - ${invoice.invoice_number}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}
