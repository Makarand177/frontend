'use client'
import { useState, useRef } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, CheckCircle, XCircle, Paperclip, ClipboardCheck, ArrowUp } from 'lucide-react'
import { formatDateDisplay } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import MaterialInspectionDialog from '@/components/inspections/MaterialInspectionDialog'
import { formatSmartQuantity } from '@/lib/format-number'
import { useInspectionStatus } from '@/lib/use-inspection-status'

export default function VendorInwardGRNView({ grn: initialGrn, onBack }) {
    const [grn, setGrn] = useState(initialGrn)
    const [saving, setSaving] = useState(false)
    const [inspectionOpen, setInspectionOpen] = useState(false)
    const [inspectionPulse, setInspectionPulse] = useState(false)
    const [inspectionHint, setInspectionHint] = useState(false)
    const inspectionButtonRef = useRef(null)
    const { buttonClassName: inspectionButtonClassName, title: inspectionButtonTitle, refreshInspectionStatus } = useInspectionStatus('vendor_inward_grn', grn?.id, inspectionPulse)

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
        const res = await fetch(`/api/vendor-inward-grn/${grn.id}`)
        const data = await res.json()
        if (data.success) {
            setGrn(data.data)
            refreshInspectionStatus()
        }
    }

    const handlePost = async () => {
        if (!(await confirm({
            title: 'Post Inward GRN?',
            message: 'This will update received quantities and may move the PO to Partially Received or Fully Received.',
            confirmText: 'Post GRN',
            cancelText: 'Cancel'
        }))) return
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-inward-grn/${grn.id}/finalize`, { method: 'POST' })
            const data = await res.json()
            if (data.success) { toast.success('GRN posted'); onBack() } else {
                if ((data.error || '').toLowerCase().includes('inspection report')) {
                    triggerInspectionWarning()
                    setSaving(false)
                    return
                }
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) { toast.error(error.message || 'Error posting GRN') }
        setSaving(false)
    }

    const handleCancel = async () => {
        const reason = prompt('Cancellation reason:')
        if (!reason?.trim()) return
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-inward-grn/${grn.id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cancel_reason: reason }) })
            const data = await res.json()
            if (data.success) { toast.success('GRN cancelled'); onBack() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { toast.error(error.message || 'Error cancelling GRN') }
        setSaving(false)
    }

    const formatDate = (d) => formatDateDisplay(d)
    const formatQty = (value) => formatSmartQuantity(value)
    const getStatusColor = (s) => ({ Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800' }[s] || 'bg-slate-100')

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" onClick={onBack}><ArrowLeft size={16} className="mr-2" /> Back</Button>
                    <div><div className="flex items-center gap-3"><h1 className="text-2xl font-bold">{grn.grn_number}</h1><Badge className={`text-base px-3 py-1 ${getStatusColor(grn.status)}`}>{grn.status}</Badge></div><p className="text-slate-500">{grn.vendor_name}</p></div>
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
                    {grn.doc_status === 0 && <Button className="bg-green-600 hover:bg-green-700" onClick={handlePost} disabled={saving}><CheckCircle size={16} className="mr-2" /> Finalize</Button>}
                    {grn.doc_status !== 2 && <Button variant="destructive" onClick={handleCancel} disabled={saving}><XCircle size={16} className="mr-2" /> Cancel</Button>}
                </div>
            </div>
            {grn.cancel_reason && <Card className="p-4 bg-red-50 border-red-200"><strong>Cancelled:</strong> {grn.cancel_reason}</Card>}
            <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>GRN Details</CardTitle></CardHeader><CardContent className="grid grid-cols-4 gap-4 text-sm">
                <div><span className="text-slate-500">GRN Date:</span> {formatDate(grn.grn_date)}</div>
                <div><span className="text-slate-500">Vendor Challan:</span> {grn.challan_number || '-'}</div>
                <div><span className="text-slate-500">Vehicle:</span> {grn.vehicle_number || '-'}</div>
                <div><span className="text-slate-500">E-Way Bill:</span> {grn.eway_bill_number || grn.eway_bill || '-'}</div>
                <div><span className="text-slate-500">PO Number:</span> {grn.po_number || '-'}</div>
                <div><span className="text-slate-500">PO Type:</span> {grn.po_fulfillment_type === 'vendor_own_material' ? 'Vendor Own Material' : 'Job Work with Our Material'}</div>
            </CardContent></Card>
            {grn.challan_attachment_url && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Vendor Challan Attachment</CardTitle></CardHeader>
                    <CardContent>
                        <button
                            type="button"
                            onClick={() => {
                                openProtectedFile('vendor-inward-grn', grn.id, 'challan').catch((error) => {
                                    toast.error(`Unable to open challan attachment: ${error.message}`)
                                })
                            }}
                            className="inline-flex items-center gap-2 text-blue-600 hover:underline"
                        >
                            <Paperclip size={16} />
                            Open uploaded challan copy
                        </button>
                    </CardContent>
                </Card>
            )}
            <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Items Received</CardTitle></CardHeader><CardContent>
                <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] text-sm"><thead className="bg-gray-50"><tr><th className="p-3">#</th><th className="p-3 text-left">Item Code</th><th className="p-3 text-left">Description</th><th className="p-3 text-center">Unit</th><th className="p-3 text-right">Ordered</th><th className="p-3 text-right">Original Qty Received</th><th className="p-3 text-right">Rejected in Inspection</th><th className="p-3 text-right">Final Qty Received</th><th className="p-3 text-right">Pending</th></tr></thead>
                    <tbody>{(grn.items || []).map((item, idx) => (<tr key={idx} className="border-b"><td className="p-3 text-center">{idx + 1}</td><td className="p-3">{item.item_description}</td><td className="p-3 text-slate-600">{item.line_item_description || '-'}</td><td className="p-3 text-center">{item.unit}</td><td className="p-3 text-right">{formatQty(item.quantity_ordered)}</td><td className="p-3 text-right">{formatQty(item.original_quantity_received ?? item.quantity_received)}</td><td className="p-3 text-right text-red-600">{formatQty(item.rejected_in_inspection)}</td><td className="p-3 text-right font-semibold text-green-600">{formatQty(item.final_quantity_received ?? item.quantity_received)}</td><td className="p-3 text-right font-semibold text-slate-700">{formatQty(item.pending_quantity)}</td></tr>))}</tbody>
                </table>
                </div>
            </CardContent></Card>
            {grn.notes && <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Notes</CardTitle></CardHeader><CardContent><p>{grn.notes}</p></CardContent></Card>}
            <MaterialInspectionDialog
                open={inspectionOpen}
                onOpenChange={setInspectionOpen}
                sourceModule="vendor_inward_grn"
                sourceId={grn.id}
                title="Vendor Inward Inspection Report"
                onSaved={() => {
                    setInspectionHint(false)
                    refreshGrn()
                }}
            />
        </div>
    )
}
