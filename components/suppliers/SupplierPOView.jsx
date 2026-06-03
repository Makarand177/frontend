'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
    Edit, FileText, Package, History, XCircle,
    Loader2, CheckCircle, Calendar, User, Truck, Download
} from 'lucide-react'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import DocumentPageHeader from '@/components/ui/document-page-header'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { buildGstBreakdownRows, getTaxTreatmentLabel } from '@/lib/gst-breakdown'

export default function SupplierPOView({ po: initialPO, onBack, onEdit }) {
    const [po, setPO] = useState(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)

    useEffect(() => {
        if (initialPO?.id) {
            const loadPODetails = async () => {
                setLoading(true)
                try {
                    const res = await fetch(`/api/supplier-purchase-orders/${initialPO.id}`)
                    const data = await res.json()
                    if (data.success) {
                        setPO(data.data)
                    }
                } catch (error) {
                    console.error('Error fetching PO:', error)
                }
                setLoading(false)
            }

            loadPODetails()
        }
    }, [initialPO])

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/supplier-purchase-orders/${initialPO.id}/audit`)
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditModal(true)
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
    }

    const handleFinalize = async () => {
        if (!(await confirm({
            title: 'Finalize this Purchase Order?',
            message: 'After finalization:\n- PO becomes read-only\n- You can only cancel, not edit',
            confirmText: 'Finalize',
            cancelText: 'Cancel'
        }))) {
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-purchase-orders/${po.id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({  })
            })

            const data = await res.json()
            if (data.success) {
                toast.success('Purchase Order finalized successfully!')
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to finalize PO')
            }
        } catch (error) {
            console.error('Error finalizing PO:', error)
            toast.error(error.message || 'Error finalizing PO')
        }
        setSaving(false)
    }

    const handleCancel = async () => {
        const reason = prompt('Please enter the reason for cancellation:')
        if (!reason || reason.trim() === '') {
            toast.warning('Cancel reason is required')
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-purchase-orders/${po.id}/cancel`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason,  })
            })

            const data = await res.json()
            if (data.success) {
                toast.success('Purchase Order cancelled successfully!')
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to cancel PO')
            }
        } catch (error) {
            console.error('Error cancelling PO:', error)
            toast.error(error.message || 'Error cancelling PO')
        }
        setSaving(false)
    }

    const formatDate = (dateString) => {
        if (!dateString) return '-'
        return new Date(dateString).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        })
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const getStatusBadge = (status, docStatus) => {
        // Check specific statuses FIRST
        if (status === 'Fulfilled') {
            return <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-base px-3 py-1">Fulfilled</Badge>
        }
        if (status === 'Partially Received') {
            return <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-base px-3 py-1">Partially Received</Badge>
        }
        if (docStatus === 2 || status === 'Cancelled') {
            return <Badge className="bg-red-100 text-red-800 border-red-200 text-base px-3 py-1">Cancelled</Badge>
        }
        if (docStatus === 1 || status === 'Posted') {
            return <Badge className="bg-green-100 text-green-800 border-green-200 text-base px-3 py-1">Posted</Badge>
        }
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200 text-base px-3 py-1">Draft</Badge>
    }

    const renderChanges = (oldValues, newValues, action) => {
        if (action === 'CREATE') return <span className="text-green-600">Record created</span>
        if (action === 'FINALIZE') return <span className="text-green-600">PO finalized (Draft -&gt; Posted)</span>
        if (action === 'CANCEL') return <span className="text-red-600">PO cancelled</span>

        const changes = []
        const oldObj = oldValues || {}
        const newObj = newValues || {}

        Object.keys(newObj).forEach(key => {
            if (['updated_at', 'created_at', 'id', 'company_id'].includes(key)) return
            if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
                changes.push({
                    field: key.replace(/_/g, ' '),
                    oldValue: oldObj[key] || '(empty)',
                    newValue: newObj[key] || '(empty)'
                })
            }
        })

        if (changes.length === 0) return <span className="text-slate-400">No visible changes</span>

        return (
            <div className="space-y-1">
                {changes.map((change, idx) => (
                    <div key={idx} className="text-sm">
                        <span className="font-medium capitalize">{change.field}:</span>
                        <span className="text-red-500 line-through ml-2">{String(change.oldValue)}</span>
                        <span className="text-green-600 ml-2">-&gt; {String(change.newValue)}</span>
                    </div>
                ))}
            </div>
        )
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="animate-spin" size={32} />
            </div>
        )
    }

    if (!po) {
        return (
            <div className="p-6 text-center text-slate-500">
                Purchase Order not found
            </div>
        )
    }

    const isDraft = po.doc_status === 0 || po.status === 'Draft'
    const isCancelled = po.doc_status === 2 || po.status === 'Cancelled'
    const taxBreakdownRows = buildGstBreakdownRows(po.items || [], po.tax_treatment)
    const linkedWorkOrders = Array.isArray(po.linked_work_orders)
        ? po.linked_work_orders
        : String(po.linked_work_orders || '')
            .split(',')
            .map(value => ({ wo_number: value.trim() }))
            .filter(row => row.wo_number)
    const linkedBoms = Array.isArray(po.linked_boms)
        ? po.linked_boms
        : []
    const linkedBomNumbers = linkedBoms.length > 0
        ? linkedBoms.map(bom => bom.bom_number).filter(Boolean)
        : Array.from(new Set((po.items || []).map(item => item.bom_number).filter(Boolean)))
    const linkedWorkOrderNumbers = linkedWorkOrders.length > 0
        ? linkedWorkOrders.map(wo => wo.wo_number).filter(Boolean)
        : Array.from(new Set([
            ...(po.items || []).map(item => item.bom_wo_number).filter(Boolean)
        ]))

    return (
        <div className="p-6 space-y-6">
            <DocumentPageHeader
                onBack={onBack}
                kicker="Supplier Document"
                kickerIcon={Package}
                title={po.po_number}
                badge={getStatusBadge(po.status, po.doc_status)}
                subtitle={po.supplier_name ? `Supplier: ${po.supplier_name}` : ''}
                metrics={[
                    { label: 'PO Date', value: formatDate(po.po_date) },
                    { label: 'Expected Delivery', value: formatDate(po.expected_delivery_date) },
                    { label: 'Items', value: `${po.items?.length || 0}` },
                    { label: 'Grand Total', value: formatCurrency(po.grand_total), valueClassName: 'erp-numeric text-cyan-800' }
                ]}
                actions={
                    <>
                        <Button
                            variant="outline"
                            className="bg-slate-900 text-white hover:bg-slate-950 hover:text-white"
                            onClick={() => openAuthenticatedApiUrl(`/api/supplier-purchase-orders/${po.id}/pdf?t=${Date.now()}`)}
                        >
                            <Download size={16} className="mr-1" /> Generate PDF
                        </Button>
                            <Button variant="outline" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                            <History size={16} className="mr-1" /> Audit Trail
                        </Button>
                        {isDraft && (
                            <>
                                <Button onClick={onEdit}>
                                    <Edit size={16} className="mr-1" /> Edit PO
                                </Button>
                                <Button onClick={handleFinalize} disabled={saving} className="bg-green-600 hover:bg-green-700">
                                    {saving ? <Loader2 size={16} className="animate-spin mr-1" /> : <CheckCircle size={16} className="mr-1" />}
                                    Finalize
                                </Button>
                            </>
                        )}
                        {!isCancelled && (
                            <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                                <XCircle size={16} className="mr-1" /> Cancel PO
                            </Button>
                        )}
                    </>
                }
            />

            {/* PO Info Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
                <Card className="erp-document-section xl:col-span-2">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">Supplier</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold">{po.supplier_name}</div>
                    </CardContent>
                </Card>

                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">PO Date</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold">{formatDate(po.po_date)}</div>
                    </CardContent>
                </Card>

                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">Expected Delivery</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold text-blue-600">{formatDate(po.expected_delivery_date)}</div>
                    </CardContent>
                </Card>

                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">Inspection Required</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold">{po.inspection_required ? 'Yes' : 'No'}</div>
                    </CardContent>
                </Card>

                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">GST Treatment</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold">{getTaxTreatmentLabel(po.tax_treatment)}</div>
                    </CardContent>
                </Card>

                <Card className="erp-document-section bg-green-50 border-green-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-green-600">Grand Total</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-700">{formatCurrency(po.grand_total)}</div>
                    </CardContent>
                </Card>
            </div>

            {/* Timestamps */}
            <div className="flex gap-6 text-sm text-slate-500">
                <div className="flex items-center gap-2">
                    <Calendar size={14} />
                    Created: {new Date(po.created_at).toLocaleString()}
                </div>
                {po.finalized_at && (
                    <div className="flex items-center gap-2">
                        <CheckCircle size={14} className="text-green-600" />
                        Finalized: {new Date(po.finalized_at).toLocaleString()}
                    </div>
                )}
                {po.cancelled_at && (
                    <div className="flex items-center gap-2">
                        <XCircle size={14} className="text-red-600" />
                        Cancelled: {new Date(po.cancelled_at).toLocaleString()}
                    </div>
                )}
            </div>

            {(linkedWorkOrderNumbers.length > 0 || linkedBomNumbers.length > 0) && (
                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                            <Package size={16} /> Linked Source
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Work Order</div>
                            <div className="mt-1 flex flex-wrap gap-2">
                                {linkedWorkOrderNumbers.length > 0 ? linkedWorkOrderNumbers.map((number) => (
                                    <Badge key={number} variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">{number}</Badge>
                                )) : <span className="text-sm text-slate-500">Not linked</span>}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">BOM</div>
                            <div className="mt-1 flex flex-wrap gap-2">
                                {linkedBomNumbers.length > 0 ? linkedBomNumbers.map((number) => (
                                    <Badge key={number} variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{number}</Badge>
                                )) : <span className="text-sm text-slate-500">Not linked</span>}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Cancel Reason */}
            {po.cancel_reason && (
                <Card className="erp-document-section bg-red-50 border-red-200">
                    <CardContent className="p-4">
                        <div className="text-sm font-medium text-red-700">Cancellation Reason:</div>
                        <div className="text-red-800">{po.cancel_reason}</div>
                    </CardContent>
                </Card>
            )}

            {/* Notes */}
            {po.notes && (
                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                            <FileText size={16} /> Notes
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-slate-600">{po.notes}</p>
                    </CardContent>
                </Card>
            )}

            {/* Items Table */}
            <Card className="erp-document-section">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Package size={20} /> Order Items ({po.items?.length || 0} items)
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-slate-50 border-b">
                                <th className="text-left p-4 font-medium text-slate-600">#</th>
                                <th className="text-left p-4 font-medium text-slate-600">Item</th>
                                <th className="text-left p-4 font-medium text-slate-600">HSN</th>
                                <th className="text-center p-4 font-medium text-slate-600">Unit</th>
                                <th className="text-right p-4 font-medium text-slate-600">Qty</th>
                                <th className="text-right p-4 font-medium text-slate-600">Rate</th>
                                <th className="text-right p-4 font-medium text-slate-600">Amount</th>
                                <th className="text-right p-4 font-medium text-slate-600">GST %</th>
                                <th className="text-right p-4 font-medium text-slate-600">GST Amt</th>
                                <th className="text-right p-4 font-medium text-slate-600">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {po.items?.map((item, index) => (
                                <tr key={item.id} className="border-b hover:bg-slate-50">
                                    <td className="p-4 text-slate-500">{index + 1}</td>
                                    <td className="p-4">
                                        <div className="font-medium">{item.item_name}</div>
                                        {item.description && <div className="text-xs text-slate-500">{item.description}</div>}
                                        {item.bom_number && <div className="mt-1 text-xs font-medium text-emerald-700">BOM: {item.bom_number}</div>}
                                    </td>
                                    <td className="p-4 font-mono text-sm">{item.hsn_code || '-'}</td>
                                    <td className="p-4 text-center">
                                        <Badge variant="outline">{item.unit}</Badge>
                                    </td>
                                    <td className="p-4 text-right font-medium whitespace-nowrap">{parseFloat(item.quantity).toLocaleString()}</td>
                                    <td className="p-4 text-right whitespace-nowrap">{formatCurrency(item.rate)}</td>
                                    <td className="p-4 text-right whitespace-nowrap">{formatCurrency(item.amount)}</td>
                                    <td className="p-4 text-right">{item.gst_percent}%</td>
                                    <td className="p-4 text-right text-green-600 whitespace-nowrap">{formatCurrency(item.gst_amount)}</td>
                                    <td className="p-4 text-right font-bold text-green-700 whitespace-nowrap">{formatCurrency(item.total_amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-50 border-b">
                                <td colSpan={6} className="p-3 text-right font-medium">Subtotal:</td>
                                <td className="p-3 text-right font-medium whitespace-nowrap">{formatCurrency(po.subtotal)}</td>
                                <td colSpan={3}></td>
                            </tr>
                            {taxBreakdownRows.map((row) => (
                                <tr key={row.label} className="bg-slate-50 border-b">
                                    <td colSpan={6} className="p-3 text-right font-medium">{row.label}:</td>
                                    <td colSpan={2}></td>
                                    <td className="p-3 text-right font-medium text-green-600 whitespace-nowrap">{formatCurrency(row.amount)}</td>
                                    <td></td>
                                </tr>
                            ))}
                            <tr className="bg-slate-50 border-b">
                                <td colSpan={6} className="p-3 text-right font-medium">Total GST:</td>
                                <td colSpan={2}></td>
                                <td className="p-3 text-right font-medium text-green-600 whitespace-nowrap">{formatCurrency(po.gst_total)}</td>
                                <td></td>
                            </tr>
                            <tr className="bg-green-100 font-semibold">
                                <td colSpan={6} className="p-4 text-right text-green-800">Grand Total:</td>
                                <td colSpan={3}></td>
                                <td className="p-4 text-right text-xl text-green-800 whitespace-nowrap">{formatCurrency(po.grand_total)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </CardContent>
            </Card>

            {/* Terms & Conditions */}
            {po.terms_conditions && (
                <Card className="erp-document-section">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                            <FileText size={16} /> Terms & Conditions
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-slate-600 whitespace-pre-wrap">{po.terms_conditions}</p>
                    </CardContent>
                </Card>
            )}

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${po.po_number}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}

