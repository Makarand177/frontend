'use client'
import { useState, useRef } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, CheckCircle, XCircle, Download, ClipboardCheck, ArrowUp } from 'lucide-react'
import { formatAddressSummary, getAddressLabel, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import MaterialInspectionDialog from '@/components/inspections/MaterialInspectionDialog'
import { formatSmartQuantity } from '@/lib/format-number'
import { useInspectionStatus } from '@/lib/use-inspection-status'

export default function VendorOutwardGRNView({ grn: initialGrn, onBack }) {
    const [grn, setGrn] = useState(initialGrn)
    const [saving, setSaving] = useState(false)
    const [inspectionOpen, setInspectionOpen] = useState(false)
    const [inspectionPulse, setInspectionPulse] = useState(false)
    const [inspectionHint, setInspectionHint] = useState(false)
    const inspectionButtonRef = useRef(null)
    const { buttonClassName: inspectionButtonClassName, title: inspectionButtonTitle, refreshInspectionStatus } = useInspectionStatus('vendor_outward_grn', grn?.id, inspectionPulse)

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
        const res = await fetch(`/api/vendor-outward-grn/${grn.id}`)
        const data = await res.json()
        if (data.success) {
            setGrn(data.data)
            refreshInspectionStatus()
        }
    }

    const handlePost = async () => {
        if (!(await confirm({
            title: 'Post Outward GRN?',
            message: 'This will update sent quantities on the PO.',
            confirmText: 'Post GRN',
            cancelText: 'Cancel'
        }))) return
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-outward-grn/${grn.id}/finalize`, { method: 'POST' })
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
            const res = await fetch(`/api/vendor-outward-grn/${grn.id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cancel_reason: reason }) })
            const data = await res.json()
            if (data.success) { toast.success('GRN cancelled'); onBack() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { toast.error(error.message || 'Error cancelling GRN') }
        setSaving(false)
    }

    const formatDate = (d) => formatDateDisplay(d)
    const formatQty = (value) => formatSmartQuantity(value)
    const getStatusColor = (s) => ({ Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800' }[s] || 'bg-slate-100')
    const deliveryAddress = mapSnapshotToAddress({
        id: grn.delivery_address_id,
        label: grn.delivery_address_label,
        address_line1: grn.delivery_address_line1,
        address_line2: grn.delivery_address_line2,
        city: grn.delivery_city,
        state: grn.delivery_state,
        pincode: grn.delivery_pincode,
        country: grn.delivery_country
    }, 'Delivery Address')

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
                    {grn.doc_status !== 2 && <Button variant="outline" className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white" onClick={() => openAuthenticatedApiUrl(`/api/vendor-outward-grn/${grn.id}/pdf?t=${Date.now()}`)}><Download size={16} className="mr-2" /> Generate PDF</Button>}
                    {grn.doc_status === 0 && <Button className="bg-green-600 hover:bg-green-700" onClick={handlePost} disabled={saving}><CheckCircle size={16} className="mr-2" /> Finalize</Button>}
                    {grn.doc_status !== 2 && <Button variant="destructive" onClick={handleCancel} disabled={saving}><XCircle size={16} className="mr-2" /> Cancel</Button>}
                </div>
            </div>
            {grn.cancel_reason && <Card className="p-4 bg-red-50 border-red-200"><strong>Cancelled:</strong> {grn.cancel_reason}</Card>}
            <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>GRN Details</CardTitle></CardHeader><CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1"><div className="text-slate-500">GRN Date</div><div>{formatDate(grn.grn_date)}</div></div>
                <div className="space-y-1"><div className="text-slate-500">Vendor</div><div>{grn.vendor_name || '-'}</div></div>
                <div className="space-y-1"><div className="text-slate-500">PO Number</div><div>{grn.po_number || '-'}</div></div>
                <div className="space-y-1"><div className="text-slate-500">PO Type</div><div>{grn.po_fulfillment_type === 'vendor_own_material' ? 'Vendor Own Material' : 'Job Work with Our Material'}</div></div>
                <div className="space-y-1"><div className="text-slate-500">Challan #</div><div>{grn.challan_number || '-'}</div></div>
                <div className="space-y-1"><div className="text-slate-500">Vehicle</div><div>{grn.vehicle_number || '-'}</div></div>
                {deliveryAddress && (
                    <div className="space-y-1 md:col-span-2">
                        <div className="text-slate-500">{getAddressLabel(deliveryAddress, 'Delivery Address')}</div>
                        <div className="whitespace-pre-line break-words">{formatAddressSummary(deliveryAddress).split(', ').join('\n')}</div>
                    </div>
                )}
            </CardContent></Card>
            <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Items Sent</CardTitle></CardHeader><CardContent>
                <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] text-sm"><thead className="bg-gray-50"><tr><th className="p-3">#</th><th className="p-3 text-left">Item Code</th><th className="p-3 text-left">Description</th><th className="p-3 text-center">Unit</th><th className="p-3 text-right">Ordered</th><th className="p-3 text-right">Original Qty Sent</th><th className="p-3 text-right">Rejected in PDIR</th><th className="p-3 text-right">Final Qty Sent</th><th className="p-3 text-right">Pending</th></tr></thead>
                    <tbody>{(grn.items || []).map((item, idx) => (<tr key={idx} className="border-b"><td className="p-3 text-center">{idx + 1}</td><td className="p-3">{item.item_description}</td><td className="p-3 text-slate-600">{item.line_item_description || '-'}</td><td className="p-3 text-center">{item.unit}</td><td className="p-3 text-right">{formatQty(item.quantity_ordered)}</td><td className="p-3 text-right">{formatQty(item.original_quantity_sent ?? item.quantity_sent)}</td><td className="p-3 text-right text-red-600">{formatQty(item.rejected_in_pdir)}</td><td className="p-3 text-right font-semibold text-orange-600">{formatQty(item.final_quantity_sent ?? item.quantity_sent)}</td><td className="p-3 text-right font-semibold text-slate-700">{formatQty(item.pending_quantity)}</td></tr>))}</tbody>
                </table>
                </div>
            </CardContent></Card>
            {grn.terms_conditions && <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Terms & Conditions</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap">{grn.terms_conditions}</p></CardContent></Card>}
            {grn.notes && <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Notes</CardTitle></CardHeader><CardContent><p>{grn.notes}</p></CardContent></Card>}
            <MaterialInspectionDialog
                open={inspectionOpen}
                onOpenChange={setInspectionOpen}
                sourceModule="vendor_outward_grn"
                sourceId={grn.id}
                title="Vendor Pre-Dispatch Inspection Report"
                onSaved={() => {
                    setInspectionHint(false)
                    refreshGrn()
                }}
            />
        </div>
    )
}
