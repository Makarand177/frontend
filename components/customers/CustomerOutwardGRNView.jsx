'use client'
import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, CheckCircle, Edit, Download, ClipboardCheck, ArrowUp } from 'lucide-react'
import { formatAddressSummary, getAddressLabel, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import { formatSmartQuantity } from '@/lib/format-number'
import MaterialInspectionDialog from '@/components/inspections/MaterialInspectionDialog'
import { useInspectionStatus } from '@/lib/use-inspection-status'
import { toast, confirm } from '@/lib/feedback'

export default function CustomerOutwardGRNView({ grn: initialGrn, onBack, onEdit, onUpdate }) {
    const [grn, setGrn] = useState(initialGrn)
    const [finalizing, setFinalizing] = useState(false)
    const [inspectionOpen, setInspectionOpen] = useState(false)
    const [inspectionPulse, setInspectionPulse] = useState(false)
    const [inspectionHint, setInspectionHint] = useState(false)
    const inspectionButtonRef = useRef(null)
    const { buttonClassName: inspectionButtonClassName, title: inspectionButtonTitle, refreshInspectionStatus } = useInspectionStatus('customer_outward_grn', grn?.id, inspectionPulse)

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
        const res = await fetch(`/api/customer-outward-grn/${grn.id}`)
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

    const handleFinalize = async () => {
        if (!(await confirm({
            title: 'Finalize Challan?',
            message: 'Are you sure you want to Finalize this Challan? This will post the stock decrease and update Work Order status. This cannot be undone.',
            confirmText: 'Yes, finalize'
        }))) return

        setFinalizing(true)
        try {
            const res = await fetch(`/api/customer-outward-grn/${grn.id}/finalize`, {
                method: 'POST'
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Challan Finalized Successfully!')
                onUpdate() // Refresh list
            } else {
                if ((data.error || '').toLowerCase().includes('inspection report')) {
                    triggerInspectionWarning()
                    return
                }
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error:', error)
            toast.error(error.message || 'Error finalizing challan')
        } finally {
            setFinalizing(false)
        }
    }

    const formatDate = (d) => formatDateDisplay(d)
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
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <div>
                        <h1 className="flex items-center gap-3 text-2xl font-semibold">
                            {grn.challan_number}
                            <Badge className={grn.status === 'Draft' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}>
                                {grn.status}
                            </Badge>
                        </h1>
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
                            <Button variant="outline" onClick={() => onEdit(grn)}><Edit size={16} className="mr-2" /> Edit Draft</Button>
                            <Button className="bg-green-600 hover:bg-green-700" onClick={handleFinalize} disabled={finalizing}>
                                <CheckCircle size={16} className="mr-2" /> Finalize
                            </Button>
                        </>
                    )}
                    {grn.status === 'Posted' && (
                        <>
                            <Button variant="outline" className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white" onClick={() => openAuthenticatedApiUrl(`/api/customer-outward-grn/${grn.id}/pdf?t=${Date.now()}`)}><Download size={16} className="mr-2" /> Generate PDF</Button>
                        </>
                    )}
                    <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                </div>
            </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Customer Details</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-1">
                            <span className="text-slate-500 text-sm block">Customer Name</span>
                            <span className="font-medium">{grn.customer_name}</span>
                        </div>
                        <div className="space-y-1">
                            <span className="text-slate-500 text-sm block">Reference / PO</span>
                            <span className="font-medium">-</span>
                        </div>
                        {deliveryAddress && (
                            <div className="space-y-1">
                                <span className="text-slate-500 text-sm block">{getAddressLabel(deliveryAddress, 'Delivery Address')}</span>
                                <span className="font-medium whitespace-pre-line">{formatAddressSummary(deliveryAddress).split(', ').join('\n')}</span>
                            </div>
                        )}
                    </CardContent>
                </Card>
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Transport Details</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-2 gap-x-4 gap-y-5">
                        <div className="space-y-1">
                            <span className="text-slate-500 text-sm block">Challan Date</span>
                            <span className="font-medium">{formatDate(grn.challan_date)}</span>
                        </div>
                        <div className="space-y-1">
                            <span className="text-slate-500 text-sm block">Vehicle No</span>
                            <span className="font-medium">{grn.vehicle_number || '-'}</span>
                        </div>
                        <div className="space-y-1">
                            <span className="text-slate-500 text-sm block">Transporter</span>
                            <span className="font-medium">{grn.transporter_name || '-'}</span>
                        </div>
                        <div className="space-y-1">
                            <span className="text-slate-500 text-sm block">E-Way Bill</span>
                            <span className="font-medium">{grn.e_way_bill_number || '-'}</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Items</CardTitle></CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[1200px] text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="p-3 text-left">Ref WO #</th>
                                <th className="p-3 text-left">Item Description</th>
                                <th className="p-3 text-right">Ordered</th>
                                <th className="p-3 text-right text-orange-600">Prev. Sent</th>
                                <th className="p-3 text-right">HSN/SAC</th>
                                <th className="p-3 text-right">Original Qty Sent</th>
                                <th className="p-3 text-right">Rejected in PDIR</th>
                                <th className="p-3 text-right">Final Qty Sent</th>
                                <th className="p-3 text-right text-green-700">Pending</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {grn.items && grn.items.map((item, i) => (
                                <tr key={i} className="hover:bg-gray-50">
                                    <td className="p-3 font-medium text-slate-600">{item.wo_number}</td>
                                    <td className="p-3">{item.item_description}</td>
                                    <td className="p-3 text-right">{formatSmartQuantity(item.quantity_ordered || 0)}</td>
                                    <td className="p-3 text-right text-orange-600">{formatSmartQuantity(item.quantity_delivered_history || 0)}</td>
                                    <td className="p-3 text-right">{item.hsn_sac_code || '-'}</td>
                                    <td className="p-3 text-right">{formatSmartQuantity(item.original_quantity_sent ?? item.sent_quantity)}</td>
                                    <td className="p-3 text-right text-red-600">{formatSmartQuantity(item.rejected_in_pdir || 0)}</td>
                                    <td className="p-3 text-right font-bold text-lg">{formatSmartQuantity(item.final_quantity_sent ?? item.sent_quantity)}</td>
                                    <td className="p-3 text-right text-green-700 font-semibold">{formatSmartQuantity(item.quantity_pending || 0)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                </CardContent>
            </Card>

            {grn.terms_conditions && (
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Terms & Conditions</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-slate-600 whitespace-pre-wrap">{grn.terms_conditions}</p>
                    </CardContent>
                </Card>
            )}

            {grn.remarks && (
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle className="text-base">Remarks</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-slate-600">{grn.remarks}</p>
                    </CardContent>
                </Card>
            )}

            <MaterialInspectionDialog
                open={inspectionOpen}
                onOpenChange={handleInspectionOpenChange}
                sourceModule="customer_outward_grn"
                sourceId={grn.id}
                title="Customer Pre-Dispatch Inspection Report"
                onSaved={() => {
                    setInspectionHint(false)
                    refreshGrn()
                }}
            />
        </div>
    )
}
