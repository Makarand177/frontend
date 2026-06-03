'use client'
import { useState, useEffect, useRef } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Edit, FileText, History, XCircle, CheckCircle, X, Download, ClipboardCheck, ArrowUp } from 'lucide-react'
import { openAuthenticatedApiUrl, openProtectedFile } from '@/lib/auth-url'
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/date-input'
import MaterialInspectionDialog from '@/components/inspections/MaterialInspectionDialog'
import { formatSmartQuantity } from '@/lib/format-number'
import { useInspectionStatus } from '@/lib/use-inspection-status'
import { toast, confirm } from '@/lib/feedback'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

export default function SupplierGRNView({ grn: initialGrn, onBack, onEdit }) {
    const [grn, setGrn] = useState(initialGrn)
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [inspectionOpen, setInspectionOpen] = useState(false)
    const [inspectionPulse, setInspectionPulse] = useState(false)
    const [inspectionHint, setInspectionHint] = useState(false)
    const inspectionButtonRef = useRef(null)
    const { buttonClassName: inspectionButtonClassName, title: inspectionButtonTitle, refreshInspectionStatus } = useInspectionStatus('supplier_grn', grn?.id, inspectionPulse)

    const triggerInspectionWarning = () => {
        setInspectionPulse(true)
        setInspectionHint(true)
        window.setTimeout(() => setInspectionPulse(false), 2400)
        requestAnimationFrame(() => {
            const btn = inspectionButtonRef.current
            if (btn) {
                btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
                if (typeof btn.focus === 'function') btn.focus({ preventScroll: true })
            }
        })
    }

    const openInspection = () => {
        setInspectionHint(false)
        setInspectionOpen(true)
    }

    const refreshGrn = async () => {
        const res = await fetch(`/api/supplier-grns/${grn.id}`)
        const data = await res.json()
        if (data.success) {
            setGrn(data.data)
            refreshInspectionStatus()
        }
    }

    const handleInspectionOpenChange = (open) => {
        setInspectionOpen(open)
        if (!open) {
            setSaving(false)
            refreshGrn().catch((error) => {
                console.error('Error refreshing GRN after inspection close:', error)
            })
        }
    }

    const handleFinalize = async () => {
        const ok = await confirm({
            title: 'Post this GRN?',
            message: 'This will update PO received quantities, update warehouse inventory, and make the GRN read-only.',
            confirmText: 'Post',
            cancelText: 'Cancel'
        })
        if (!ok) return

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-grns/${grn.id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({  })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(data.message)
                onBack()
            } else {
                if ((data.error || '').toLowerCase().includes('inspection report')) {
                    triggerInspectionWarning()
                    return
                }
                toast.error(data.error)
            }
        } catch (error) {
            console.error('Error finalizing GRN:', error)
            toast.error('Error finalizing GRN')
        } finally {
            setSaving(false)
        }
    }

    const handleCancel = async () => {
        const reason = prompt('Enter cancellation reason:')
        if (!reason || !reason.trim()) {
            toast.warning('Cancellation reason is required')
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/supplier-grns/${grn.id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason,  })
            })
            const data = await res.json()
            if (data.success) {
                toast.success('GRN cancelled/reversed successfully')
                onBack()
            } else {
                toast.error(data.error)
            }
        } catch (error) {
            console.error('Error cancelling GRN:', error)
            toast.error('Error cancelling GRN')
        }
        setSaving(false)
    }

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/supplier-grns/${grn.id}/audit`)
            if (!res.ok) {
                toast.error(`Audit trail unavailable (${res.status})`)
                return
            }
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditModal(true)
            } else {
                toast.error(data.error || 'Failed to load audit trail')
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
            toast.error('Failed to load audit trail')
        }
    }

    const formatDate = (dateStr) => formatDateDisplay(dateStr)

    const formatDateTime = (dateStr) => formatDateTimeDisplay(dateStr)
    const formatQty = (value) => formatSmartQuantity(value)

    const getStatusBadge = (status, docStatus) => {
        if (docStatus === 2 || status === 'Cancelled') {
            return <Badge className="bg-red-100 text-red-800 text-base px-3 py-1">Cancelled</Badge>
        }
        if (docStatus === 1 || status === 'Posted') {
            return <Badge className="bg-green-100 text-green-800 text-base px-3 py-1">Posted</Badge>
        }
        return <Badge className="bg-yellow-100 text-yellow-800 text-base px-3 py-1">Draft</Badge>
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
                            <h1 className="text-2xl font-semibold">{grn.grn_number}</h1>
                            {getStatusBadge(grn.status, grn.doc_status)}
                        </div>
                        <p className="text-slate-500">Supplier: {grn.supplier_name}</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <div className="relative">
                        <Button
                            ref={inspectionButtonRef}
                            variant="outline"
                            className={`transition-transform duration-300 ${inspectionButtonClassName}`}
                            title={inspectionButtonTitle}
                            onClick={openInspection}
                        >
                            <ClipboardCheck size={16} className="mr-2" /> Inspection Report
                        </Button>
                        {inspectionHint && (
                            <div className="absolute left-0 top-full z-10 mt-2 whitespace-nowrap">
                                <div className="inline-flex items-center gap-2 rounded-full border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 shadow-sm shadow-red-200/50">
                                    <ArrowUp size={14} className="text-red-600 animate-bounce" />
                                    Please fill the Inspection Report first
                                </div>
                            </div>
                        )}
                    </div>
                    <Button
                        variant="outline"
                        className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white"
                        onClick={() => openAuthenticatedApiUrl(`/api/supplier-grns/${grn.id}/pdf?t=${Date.now()}`)}
                    >
                        <Download size={16} className="mr-2" /> Generate PDF
                    </Button>
                    <Button
                        variant="outline"
                        onClick={fetchAuditTrail}
                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                    >
                        <History size={16} className="mr-2" /> Audit Trail
                    </Button>
                    {grn.doc_status === 0 && (
                        <>
                            <Button variant="outline" onClick={onEdit}>
                                <Edit size={16} className="mr-2" /> Edit
                            </Button>
                            <Button onClick={handleFinalize} disabled={saving} className="bg-green-600 hover:bg-green-700">
                                <CheckCircle size={16} className="mr-2" /> Finalize
                            </Button>
                        </>
                    )}
                    {grn.doc_status !== 2 && (
                        <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                            <XCircle size={16} className="mr-2" /> Cancel
                        </Button>
                    )}
                </div>
            </div>
            {/* Cancel Reason */}
            {grn.doc_status === 2 && grn.cancel_reason && (
                <Card className="p-4 bg-red-50 border-red-200">
                    <div className="text-red-800">
                        <strong>Cancellation Reason:</strong> {grn.cancel_reason}
                    </div>
                </Card>
            )}

            {/* GRN Info */}
            <div className="grid grid-cols-2 gap-6">
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <FileText size={16} /> GRN Details
                    </h3>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500">GRN Date:</span>
                            <span className="font-medium">{formatDate(grn.grn_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Received Date:</span>
                            <span className="font-medium">{formatDate(grn.received_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Received By:</span>
                            <span className="font-medium">{grn.received_by || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Vehicle Number:</span>
                            <span className="font-medium">{grn.vehicle_number || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Linked PO:</span>
                            <span className="font-medium text-blue-600">{grn.po_number}</span>
                        </div>
                    </div>
                </Card>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <h3 className="font-semibold mb-4">Supplier Challan & E-Way</h3>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Challan No:</span>
                            <span className="font-medium">{grn.supplier_challan_no || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Challan Date:</span>
                            <span className="font-medium">{formatDate(grn.supplier_challan_date)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">E-Way Bill:</span>
                            <span className="font-medium">{grn.eway_bill_number || '-'}</span>
                        </div>
                        {grn.challan_attachment_url && (
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500">Challan Attachment:</span>
                                <button
                                    type="button"
                                    className="text-blue-600 hover:underline"
                                    onClick={() => {
                                        openProtectedFile('supplier-grns', grn.id, 'challan').catch((error) => {
                                            toast.error(`Unable to open challan attachment: ${error.message}`)
                                        })
                                    }}
                                >
                                    View
                                </button>
                            </div>
                        )}
                        {grn.eway_attachment_url && (
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500">E-Way Attachment:</span>
                                <button
                                    type="button"
                                    className="text-blue-600 hover:underline"
                                    onClick={() => {
                                        openProtectedFile('supplier-grns', grn.id, 'eway').catch((error) => {
                                            toast.error(`Unable to open e-way attachment: ${error.message}`)
                                        })
                                    }}
                                >
                                    View
                                </button>
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            {/* Items */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <h3 className="font-semibold mb-4">Received Items</h3>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1180px] text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="p-3 text-left">Item Name</th>
                                <th className="p-3 text-left">Material Code</th>
                                <th className="p-3 text-right">Ordered Qty</th>
                                <th className="p-3 text-right">Already Received</th>
                                <th className="p-3 text-right">Original Qty Received</th>
                                <th className="p-3 text-right">Rejected in Inspection</th>
                                <th className="p-3 text-right">Final Qty Received</th>
                                <th className="p-3 text-right">Short Closed</th>
                                <th className="p-3 text-right">Pending</th>
                                <th className="p-3 text-left">Shortfall Reason</th>
                                <th className="p-3 text-left">Unit</th>
                                <th className="p-3 text-right">Rate</th>
                                <th className="p-3 text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(grn.items || []).map((item, i) => (
                                <tr key={i} className="border-b">
                                    <td className="p-3 font-medium">{item.item_name}</td>
                                    <td className="p-3 text-slate-500">{item.material_code || '-'}</td>
                                    <td className="p-3 text-right">{formatQty(item.ordered_qty)}</td>
                                    <td className="p-3 text-right text-slate-500">{formatQty(item.already_received)}</td>
                                    <td className="p-3 text-right">{formatQty(item.original_quantity_received ?? item.qty_received)}</td>
                                    <td className="p-3 text-right text-red-600">{formatQty(item.rejected_in_inspection)}</td>
                                    <td className="p-3 text-right font-semibold text-green-600">{formatQty(item.final_quantity_received ?? item.qty_received)}</td>
                                    <td className="p-3 text-right font-semibold text-amber-700">{formatQty(item.quantity_short_closed || 0)}</td>
                                    <td className="p-3 text-right font-semibold text-slate-700">{formatQty(item.pending_quantity)}</td>
                                    <td className="p-3 text-slate-500">{item.shortfall_reason || '-'}</td>
                                    <td className="p-3">{item.unit}</td>
                                    <td className="p-3 text-right">Rs. {parseFloat(item.unit_rate || 0).toString()}</td>
                                    <td className="p-3 text-right font-medium">Rs. {(parseFloat(item.qty_received) * parseFloat(item.unit_rate || 0)).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Terms & Notes */}
            {grn.terms_conditions && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <h3 className="font-semibold mb-2">Terms & Conditions</h3>
                    <p className="text-slate-600 whitespace-pre-wrap">{grn.terms_conditions}</p>
                </Card>
            )}
            {grn.notes && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <h3 className="font-semibold mb-2">Notes</h3>
                    <p className="text-slate-600">{grn.notes}</p>
                </Card>
            )}

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${grn.grn_number}`}
                auditTrail={auditTrail}
            />

            <MaterialInspectionDialog
                open={inspectionOpen}
                onOpenChange={handleInspectionOpenChange}
                sourceModule="supplier_grn"
                sourceId={grn.id}
                title="Supplier Inward Inspection Report"
                onSaved={() => {
                    setInspectionHint(false)
                    refreshGrn()
                }}
            />
        </div>
    )
}

