'use client'
import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, CheckCircle, Edit, Download, Package, ClipboardCheck, ArrowUp } from 'lucide-react'
import { formatDateDisplay } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import MaterialInspectionDialog from '@/components/inspections/MaterialInspectionDialog'
import { formatSmartQuantity } from '@/lib/format-number'
import { useInspectionStatus } from '@/lib/use-inspection-status'
import { toast, confirm } from '@/lib/feedback'

export default function CustomerInwardGRNView({ grn: initialGrn, onBack, onEdit, onUpdate }) {
    const [grn, setGrn] = useState(initialGrn)
    const [finalizing, setFinalizing] = useState(false)
    const [inspectionOpen, setInspectionOpen] = useState(false)
    const [inspectionPulse, setInspectionPulse] = useState(false)
    const [inspectionHint, setInspectionHint] = useState(false)
    const inspectionButtonRef = useRef(null)
    const { buttonClassName: inspectionButtonClassName, title: inspectionButtonTitle, refreshInspectionStatus } = useInspectionStatus('customer_inward_grn', grn?.id, inspectionPulse)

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
        const res = await fetch(`/api/customer-inward-grn/${grn.id}`)
        const data = await res.json()
        if (data.success) {
            setGrn(data.data)
            refreshInspectionStatus()
        }
    }

    const handleInspectionOpenChange = (open) => {
        setInspectionOpen(open)
        if (!open) {
            setFinalizing(false)
            refreshGrn().catch((error) => {
                console.error('Error refreshing GRN after inspection close:', error)
            })
        }
    }

    const formatDate = d => formatDateDisplay(d)
    const formatQty = (value) => formatSmartQuantity(value)
    const statusColor = s => ({
        Draft: 'bg-yellow-100 text-yellow-800',
        Posted: 'bg-green-100 text-green-800'
    }[s] || 'bg-slate-100 text-slate-600')

    const handleFinalize = async () => {
        if (!(await confirm({
            title: 'Finalize GRN?',
            message: 'Finalize this GRN? Status will change to Posted and it cannot be edited afterwards.',
            confirmText: 'Yes, finalize'
        }))) return
        setFinalizing(true)
        try {
            const res = await fetch(`/api/customer-inward-grn/${grn.id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({  })
            })
            const data = await res.json()
            if (data.success) { toast.success('GRN Finalized!'); onUpdate() }
            else {
                if ((data.error || '').toLowerCase().includes('inspection report')) {
                    triggerInspectionWarning()
                    return
                }
                toast.error(data.error || 'Error finalizing')
            }
        } catch (err) { toast.error(err.message || 'Something went wrong') }
        finally { setFinalizing(false) }
    }

    const handleDownloadFile = () => {
        if (grn.grn_copy_file) {
            openProtectedFile('customer-inward-grn', grn.id, 'grn-copy').catch((error) => {
                toast.error(`Unable to open GRN copy: ${error.message}`)
            })
        }
    }

    const getRemainingAfterThisGRN = (item) => {
        const pendingBefore = parseFloat(item.quantity_pending || 0) || 0
        const currentQty = parseFloat(item.quantity || 0) || 0
        return Math.max(0, pendingBefore - currentQty)
    }

    return (
        <div className="space-y-6">
            {/* Top bar */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <div>
                        <h1 className="flex items-center gap-3 text-2xl font-semibold">
                            {grn.grn_number}
                            <Badge className={statusColor(grn.status)}>{grn.status}</Badge>
                        </h1>
                        <p className="text-slate-500 text-sm mt-0.5">Customer Inward GRN</p>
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
                    {grn.status === 'Draft' && (
                        <>
                            <Button variant="outline" onClick={() => onEdit(grn)}>
                                <Edit size={16} className="mr-2" /> Edit Draft
                            </Button>
                            <Button
                                className="bg-green-600 hover:bg-green-700"
                                onClick={handleFinalize}
                                disabled={finalizing}
                            >
                                <CheckCircle size={16} className="mr-2" />
                                {finalizing ? 'Finalizing...' : 'Finalize'}
                            </Button>
                        </>
                    )}
                    <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                </div>
            </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Customer & WO */}
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Customer & Reference</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                        <div>
                            <span className="text-slate-500 text-sm block">Customer</span>
                            <span className="font-medium">{grn.customer_name}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 text-sm block">Linked Work Order</span>
                            <span className="font-medium text-purple-700">{grn.linked_wo_number || '-'}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 text-sm block">GRN Date</span>
                            <span className="font-medium">{formatDate(grn.grn_date)}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* Transport */}
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Transport Details</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-2 gap-4">
                        <div>
                            <span className="text-slate-500 text-sm block">Driver Name</span>
                            <span className="font-medium">{grn.driver_name || '-'}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 text-sm block">Vehicle Number</span>
                            <span className="font-medium">{grn.vehicle_number || '-'}</span>
                        </div>
                        {grn.grn_copy_file && (
                            <div className="col-span-2">
                                <span className="text-slate-500 text-sm block">GRN Copy</span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="mt-1"
                                    onClick={handleDownloadFile}
                                >
                                    <Download size={14} className="mr-1" /> View / Download
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Items */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Package size={18} /> Material Items ({(grn.items || []).length})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[1180px] text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="p-3 text-left">#</th>
                                <th className="p-3 text-left">Item Description</th>
                                <th className="p-3 text-left">HSN/SAC</th>
                                <th className="p-3 text-right">Ordered</th>
                                <th className="p-3 text-right">Prev. Received</th>
                                <th className="p-3 text-right">Original Qty Received</th>
                                <th className="p-3 text-right">Rejected in Inspection</th>
                                <th className="p-3 text-right">Final Qty Received</th>
                                <th className="p-3 text-right">Pending</th>
                                <th className="p-3 text-left">Unit</th>
                                <th className="p-3 text-left">Remarks</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {(grn.items || []).map((item, i) => (
                                <tr key={i} className="hover:bg-gray-50">
                                    <td className="p-3 text-slate-500">{i + 1}</td>
                                    <td className="p-3 font-medium">{item.item_description || '-'}</td>
                                    <td className="p-3">{item.hsn_sac_code || '-'}</td>
                                    <td className="p-3 text-right">{formatQty(item.quantity_ordered)}</td>
                                    <td className="p-3 text-right text-orange-600">{formatQty(item.quantity_received_history)}</td>
                                    <td className="p-3 text-right">{formatQty(item.original_quantity_received ?? item.quantity)}</td>
                                    <td className="p-3 text-right text-red-600">{formatQty(item.rejected_in_inspection)}</td>
                                    <td className="p-3 text-right font-bold">{formatQty(item.final_quantity_received ?? item.quantity)}</td>
                                    <td className="p-3 text-right text-green-600 font-semibold">{formatQty(item.pending_quantity ?? getRemainingAfterThisGRN(item))}</td>
                                    <td className="p-3">{item.unit || 'Nos'}</td>
                                    <td className="p-3 text-slate-500">{item.remarks || '-'}</td>
                                </tr>
                            ))}
                            {(!grn.items || grn.items.length === 0) && (
                                <tr>
                                    <td colSpan={11} className="p-8 text-center text-slate-400">No items recorded</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    </div>
                </CardContent>
            </Card>

            {grn.remarks && (
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Remarks</CardTitle></CardHeader>
                    <CardContent><p className="text-slate-600">{grn.remarks}</p></CardContent>
                </Card>
            )}

            <MaterialInspectionDialog
                open={inspectionOpen}
                onOpenChange={handleInspectionOpenChange}
                sourceModule="customer_inward_grn"
                sourceId={grn.id}
                title="Customer Inward Inspection Report"
                onSaved={() => {
                    setInspectionHint(false)
                    refreshGrn()
                }}
            />
        </div>
    )
}

