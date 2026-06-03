'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Edit, FileText, History, XCircle, CheckCircle, X, ExternalLink, Download } from 'lucide-react'
import { openAuthenticatedApiUrl, openProtectedFile } from '@/lib/auth-url'
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/date-input'
import DocumentPageHeader from '@/components/ui/document-page-header'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { buildGstBreakdownRows } from '@/lib/gst-breakdown'
import PayableInvoicePaymentInfo from '@/components/payments/PayableInvoicePaymentInfo'

export default function SupplierInvoiceView({ invoice: initialInvoice, onBack, onEdit }) {
    const [invoice, setInvoice] = useState(initialInvoice)
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)

    const handleFinalize = async () => {
        if (!(await confirm({
            title: 'Post this Invoice?',
            message: 'This will:\n- Update PO billed quantities\n- Make invoice read-only\n- Ready for payment allocation',
            confirmText: 'Post Invoice',
            cancelText: 'Cancel'
        }))) return

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-invoices/${invoice.id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({  })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(data.message)
                onBack()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error finalizing invoice:', error)
            toast.error(error.message || 'Error finalizing invoice')
        }
        setSaving(false)
    }

    const handleCancel = async () => {
        const reason = prompt('Enter cancellation reason:')
        if (!reason || !reason.trim()) {
            toast.warning('Cancellation reason is required')
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-invoices/${invoice.id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason,  })
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Invoice cancelled successfully')
                onBack()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error cancelling invoice:', error)
            toast.error(error.message || 'Error cancelling invoice')
        }
        setSaving(false)
    }

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/audit-log?table_name=supplier_invoices&record_id=${invoice.id}`)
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
        if (status === 'Fully Paid') {
            return <Badge className="bg-purple-100 text-purple-800 text-base px-3 py-1">Fully Paid</Badge>
        }
        if (status === 'Partially Paid') {
            return <Badge className="bg-blue-100 text-blue-800 text-base px-3 py-1">Partially Paid</Badge>
        }
        if (docStatus === 2 || status === 'Cancelled') {
            return <Badge className="bg-red-100 text-red-800 text-base px-3 py-1">Cancelled</Badge>
        }
        if (docStatus === 1 || status === 'Posted') {
            return <Badge className="bg-green-100 text-green-800 text-base px-3 py-1">Posted</Badge>
        }
        return <Badge className="bg-yellow-100 text-yellow-800 text-base px-3 py-1">Draft</Badge>
    }

    const taxBreakdownRows = buildGstBreakdownRows(invoice.items || [], invoice.tax_treatment)

    return (
        <div className="space-y-6">
            <DocumentPageHeader
                onBack={onBack}
                kicker="Supplier Invoice"
                kickerIcon={FileText}
                title={invoice.invoice_number}
                badge={getStatusBadge(invoice.status, invoice.doc_status)}
                subtitle={`Supplier: ${invoice.supplier_name}`}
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
                            onClick={() => openAuthenticatedApiUrl(`/api/supplier-invoices/${invoice.id}/pdf?t=${Date.now()}`)}
                        >
                            <Download size={16} className="mr-2" /> Generate PDF
                        </Button>
                        <Button variant="outline" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                            <History size={16} className="mr-2" /> Audit Trail
                        </Button>
                        {invoice.doc_status === 0 && (
                            <>
                                <Button variant="outline" onClick={onEdit}>
                                    <Edit size={16} className="mr-2" /> Edit
                                </Button>
                                <Button onClick={handleFinalize} disabled={saving} className="bg-green-600 hover:bg-green-700">
                                    <CheckCircle size={16} className="mr-2" /> Finalize
                                </Button>
                            </>
                        )}
                        {invoice.doc_status !== 2 && parseFloat(invoice.amount_paid) === 0 && (
                            <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                                <XCircle size={16} className="mr-2" /> Cancel
                            </Button>
                        )}
                    </>
                }
            />

            {/* Cancel Reason */}
            {invoice.doc_status === 2 && invoice.cancel_reason && (
                <Card className="erp-document-section border-red-200 bg-red-50 p-4">
                    <div className="text-red-800">
                        <strong>Cancellation Reason:</strong> {invoice.cancel_reason}
                    </div>
                </Card>
            )}

            {/* Invoice Info */}
            <div className="grid grid-cols-2 gap-6">
                <Card className="erp-document-section p-6">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <FileText size={16} /> Invoice Details
                    </h3>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Invoice Date:</span>
                            <span className="font-medium">{formatDate(invoice.invoice_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Supplier Invoice No:</span>
                            <span className="font-medium">{invoice.supplier_invoice_no || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Supplier Invoice Date:</span>
                            <span className="font-medium">{formatDate(invoice.supplier_invoice_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Due Date:</span>
                            <span className="font-medium">{formatDate(invoice.due_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Supplier GSTIN:</span>
                            <span className="font-medium">{invoice.supplier_gstin || '-'}</span>
                        </div>
                        {invoice.invoice_attachment_url && (
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500">Invoice Attachment:</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        openProtectedFile('supplier-invoices', invoice.id, 'attachment').catch((error) => {
                                            toast.error(`Unable to open supplier invoice attachment: ${error.message}`)
                                        })
                                    }}
                                    className="text-blue-600 hover:underline flex items-center gap-1"
                                >
                                    View <ExternalLink size={12} />
                                </button>
                            </div>
                        )}
                    </div>
                </Card>

                <Card className="p-6">
                    <h3 className="font-semibold mb-4">Payment Summary</h3>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Subtotal:</span>
                            <span className="font-medium">{formatCurrency(invoice.subtotal)}</span>
                        </div>
                        {taxBreakdownRows.map((row) => (
                            <div key={row.label} className="flex justify-between">
                                <span className="text-slate-500">{row.label}:</span>
                                <span>{formatCurrency(row.amount)}</span>
                            </div>
                        ))}
                        <div className="flex justify-between">
                            <span className="text-slate-500">Total GST:</span>
                            <span>{formatCurrency(invoice.total_gst)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                            <span className="font-semibold">Grand Total:</span>
                            <span className="font-bold text-lg">{formatCurrency(invoice.grand_total)}</span>
                        </div>
                        {parseFloat(invoice.total_debit_note_amount || 0) > 0 && (
                            <div className="flex justify-between text-red-600">
                                <span>Debit Notes:</span>
                                <span>{formatCurrency(invoice.total_debit_note_amount)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-green-600">
                            <span>Amount Paid:</span>
                            <span>{formatCurrency(invoice.amount_paid)}</span>
                        </div>
                        <div className="flex justify-between text-red-600 font-semibold">
                            <span>Balance Due:</span>
                            <span>{formatCurrency(invoice.balance_due)}</span>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Items */}
            <Card className="erp-document-section p-6">
                <h3 className="font-semibold mb-4">Invoice Items</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-100">
                            <tr>
                                <th className="p-3 text-left">PO Number</th>
                                <th className="p-3 text-left">Item Name</th>
                                <th className="p-3 text-left">HSN</th>
                                <th className="p-3 text-right">Qty Billed</th>
                                <th className="p-3 text-left">Unit</th>
                                <th className="p-3 text-right">Rate</th>
                                <th className="p-3 text-right">Amount</th>
                                <th className="p-3 text-right">GST %</th>
                                <th className="p-3 text-right">GST Amt</th>
                                <th className="p-3 text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(invoice.items || []).map((item, i) => (
                                <tr key={i} className="border-b">
                                    <td className="p-3">
                                        <Badge className="bg-blue-100 text-blue-700 text-xs">{item.po_number}</Badge>
                                    </td>
                                    <td className="p-3 font-medium">{item.item_name}</td>
                                    <td className="p-3 text-slate-500">{item.hsn_code || '-'}</td>
                                    <td className="p-3 text-right font-semibold">{item.qty_billed}</td>
                                    <td className="p-3">{item.unit}</td>
                                    <td className="p-3 text-right">{formatCurrency(item.rate)}</td>
                                    <td className="p-3 text-right">{formatCurrency(item.amount)}</td>
                                    <td className="p-3 text-right">{item.gst_percent}%</td>
                                    <td className="p-3 text-right">{formatCurrency(item.gst_amount)}</td>
                                    <td className="p-3 text-right font-medium">{formatCurrency(item.total_amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <PayableInvoicePaymentInfo
                paymentInfo={invoice.payment_info}
                paymentModuleHash="supplier-payments"
                paymentModuleLabel="Supplier Outward Payments"
                debitNoteModuleHash="supplier-debit-notes"
                showProforma={false}
                onNavigateAway={onBack}
            />

            {/* Terms & Notes */}
            {invoice.terms_conditions && (
                <Card className="erp-document-section p-6">
                    <h3 className="font-semibold mb-2">Terms & Conditions</h3>
                    <p className="text-slate-600 whitespace-pre-wrap">{invoice.terms_conditions}</p>
                </Card>
            )}
            {invoice.notes && (
                <Card className="erp-document-section p-6">
                    <h3 className="font-semibold mb-2">Notes</h3>
                    <p className="text-slate-600">{invoice.notes}</p>
                </Card>
            )}

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${invoice.invoice_number}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}

