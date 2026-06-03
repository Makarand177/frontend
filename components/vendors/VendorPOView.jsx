'use client'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, CheckCircle, XCircle, Edit, Link, History, X, Truck, PackageCheck, Download } from 'lucide-react'
import { ConfirmDialog, FeedbackDialog, ReasonDialog } from '@/components/ui/app-dialogs'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/date-input'
import { formatSmartCurrency, formatSmartQuantity } from '@/lib/format-number'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { buildGstBreakdownRows, getTaxTreatmentLabel } from '@/lib/gst-breakdown'

export default function VendorPOView({ po, onBack, onEdit }) {
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [outwardGRNs, setOutwardGRNs] = useState([])
    const [inwardGRNs, setInwardGRNs] = useState([])
    const [confirmPostOpen, setConfirmPostOpen] = useState(false)
    const [cancelOpen, setCancelOpen] = useState(false)
    const [notice, setNotice] = useState(null)

    useEffect(() => {
        if (po?.id) {
            fetchOutwardGRNs()
            fetchInwardGRNs()
        }
    }, [po?.id])

    const fetchOutwardGRNs = async () => {
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/outward-grns`)
            const data = await res.json()
            if (data.success) setOutwardGRNs(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const fetchInwardGRNs = async () => {
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/inward-grns`)
            const data = await res.json()
            if (data.success) setInwardGRNs(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const handlePost = async () => {
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/finalize`, { method: 'POST' })
            const data = await res.json()
            if (data.success) {
                setSaving(false)
                setConfirmPostOpen(false)
                onBack()
                return
            }
            else setNotice({ title: 'Could not post Vendor PO', message: data.error || 'Please try again.', tone: 'danger' })
        } catch (error) { console.error('Error:', error); setNotice({ title: 'Could not post Vendor PO', message: 'The server did not complete the request.', tone: 'danger' }) }
        setSaving(false)
        setConfirmPostOpen(false)
    }

    const handleCancel = async (reason) => {
        setSaving(true)
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/cancel`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason })
            })
            const data = await res.json()
            if (data.success) {
                setSaving(false)
                setCancelOpen(false)
                onBack()
                return
            }
            else setNotice({ title: 'Could not cancel Vendor PO', message: data.error || 'Please try again.', tone: 'danger' })
        } catch (error) { console.error('Error:', error); setNotice({ title: 'Could not cancel Vendor PO', message: 'The server did not complete the request.', tone: 'danger' }) }
        setSaving(false)
        setCancelOpen(false)
    }

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/audit`)
            const contentType = res.headers.get('content-type') || ''
            if (!contentType.includes('application/json')) {
                throw new Error('Audit trail endpoint returned a non-JSON response.')
            }
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditModal(true)
            } else {
                setNotice({ title: 'Could not load audit trail', message: data.error || 'Please try again.', tone: 'danger' })
            }
        } catch (error) {
            console.error('Error:', error)
            setNotice({ title: 'Could not load audit trail', message: error.message || 'The server did not complete the request.', tone: 'danger' })
        }
    }

    const formatDate = (d) => formatDateDisplay(d)
    const formatDateTime = (d) => formatDateTimeDisplay(d)
    const formatCurrency = (amt) => formatSmartCurrency(amt)
    const taxBreakdownRows = buildGstBreakdownRows(po.items || [], po.tax_treatment)

    const getStatusBadge = (status, docStatus) => {
        const colors = {
            Draft: 'bg-yellow-100 text-yellow-800',
            Posted: 'bg-green-100 text-green-800',
            Cancelled: 'bg-red-100 text-red-800',
            'Partially Subcontracted': 'bg-orange-100 text-orange-800',
            'Fully Subcontracted': 'bg-blue-100 text-blue-800',
            'Partially Received': 'bg-indigo-100 text-indigo-800',
            'Fully Received': 'bg-purple-100 text-purple-800'
        }
        return <Badge className={`text-base px-3 py-1 ${colors[status] || 'bg-slate-100'}`}>{status}</Badge>
    }

    const getGRNStatusBadge = (status) => {
        const colors = { Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800' }
        return <Badge className={colors[status] || 'bg-slate-100'}>{status}</Badge>
    }

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                            <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                            <div className="inline-flex h-7 items-center gap-1.5 rounded-full border border-sky-200 bg-white/75 px-3 text-xs font-semibold text-sky-900 shadow-sm whitespace-nowrap">
                                <PackageCheck size={14} />
                                <span>Vendor Document</span>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl font-semibold leading-none text-slate-950">{po.po_number}</h1>
                            {getStatusBadge(po.status, po.doc_status)}
                        </div>
                        <p className="mt-1 text-sm leading-5 text-slate-600">{po.vendor_name}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 xl:pt-1">
                        <Button
                            variant="outline"
                            className="erp-vpo-primary"
                            onClick={() => openAuthenticatedApiUrl(`/api/vendor-purchase-orders/${po.id}/pdf?t=${Date.now()}`)}
                        >
                            <Download size={16} className="mr-2" /> Generate PDF
                        </Button>
                        <Button variant="outline" className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900" onClick={fetchAuditTrail}><History size={16} className="mr-2" /> Audit Trail</Button>
                        {po.doc_status === 0 && (
                            <>
                                <Button className="bg-slate-900 text-white transition-all hover:bg-slate-800" onClick={onEdit}><Edit size={16} className="mr-2" /> Edit</Button>
                                <Button className="bg-green-600 hover:bg-green-700" onClick={() => setConfirmPostOpen(true)} disabled={saving}><CheckCircle size={16} className="mr-2" /> Finalize</Button>
                            </>
                        )}
                        {po.doc_status !== 2 && <Button variant="destructive" onClick={() => setCancelOpen(true)} disabled={saving}><XCircle size={16} className="mr-2" /> Cancel</Button>}
                    </div>
                </div>

                <div className="erp-vpo-metric-strip mt-3 grid rounded-lg md:grid-cols-5">
                    <div className="px-4 py-2.5">
                        <div className="text-[11px] font-semibold uppercase text-slate-500">PO Date</div>
                        <div className="mt-1 text-sm font-bold text-slate-950">{formatDate(po.po_date)}</div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2.5 md:border-l md:border-t-0">
                        <div className="text-[11px] font-semibold uppercase text-slate-500">Workflow</div>
                        <div className="mt-1 text-sm font-bold text-slate-950">{po.fulfillment_type === 'vendor_own_material' ? 'Vendor Own Material' : 'Our Material'}</div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2.5 md:border-l md:border-t-0">
                        <div className="text-[11px] font-semibold uppercase text-slate-500">Inspection</div>
                        <div className="mt-1 text-sm font-bold text-slate-950">{po.inspection_required ? 'Required' : 'Not required'}</div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2.5 md:border-l md:border-t-0">
                        <div className="text-[11px] font-semibold uppercase text-slate-500">GST Treatment</div>
                        <div className="mt-1 text-sm font-bold text-slate-950">{getTaxTreatmentLabel(po.tax_treatment)}</div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2.5 md:border-l md:border-t-0">
                        <div className="text-[11px] font-semibold uppercase text-slate-500">Grand Total</div>
                        <div className="erp-numeric mt-1 text-lg font-black text-cyan-800">{formatCurrency(po.grand_total)}</div>
                    </div>
                </div>
            </div>

            {po.cancel_reason && <Card className="rounded-xl bg-red-50 p-6 text-red-700 shadow-sm"><strong>Cancellation Reason:</strong> {po.cancel_reason}</Card>}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>PO Details</CardTitle></CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">PO Date:</span><span>{formatDate(po.po_date)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Expected Delivery:</span><span>{formatDate(po.expected_delivery_date)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Fulfillment Type:</span><span>{po.fulfillment_type === 'vendor_own_material' ? 'Vendor Own Material' : 'Job Work with Our Material'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Inspection Required:</span><span>{po.inspection_required ? 'Yes' : 'No'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">GST Treatment:</span><span>{getTaxTreatmentLabel(po.tax_treatment)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-500">Linked Work Order:</span>
                            {po.linked_wo_number ? <Badge variant="outline" className="text-blue-600"><Link size={12} className="mr-1" />{po.linked_wo_number}</Badge> : <span>-</span>}
                        </div>
                        {po.delivery_address && <div><span className="text-slate-500">Delivery Address:</span><p className="mt-1">{po.delivery_address}</p></div>}
                    </CardContent>
                </Card>
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Amount Summary</CardTitle></CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Subtotal:</span><span>{formatCurrency(po.subtotal)}</span></div>
                        {taxBreakdownRows.map((row) => (
                            <div key={row.label} className="flex justify-between">
                                <span className="text-slate-500">{row.label}:</span>
                                <span>{formatCurrency(row.amount)}</span>
                            </div>
                        ))}
                        <div className="flex justify-between"><span className="text-slate-500">Total GST:</span><span>{formatCurrency(po.gst_amount)}</span></div>
                        <div className="flex justify-between text-lg font-bold border-t pt-2"><span>Grand Total:</span><span className="text-green-600">{formatCurrency(po.grand_total)}</span></div>
                    </CardContent>
                </Card>
            </div>

            {po.fulfillment_type === 'job_work_our_material' && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Materials to Send</CardTitle></CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="p-3 text-left">#</th>
                                    <th className="p-3 text-left">Item / Material</th>
                                    <th className="p-3 text-left">Description</th>
                                    <th className="p-3 text-left">Drawing</th>
                                    <th className="p-3 text-center">Unit</th>
                                    <th className="p-3 text-right">Qty to Send</th>
                                    <th className="p-3 text-right">Sent</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {(po.material_items || []).length === 0 ? (
                                    <tr><td colSpan={7} className="p-4 text-center text-slate-500">No send-material lines added</td></tr>
                                ) : (po.material_items || []).map((item, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50">
                                        <td className="p-3 text-center text-slate-500">{idx + 1}</td>
                                        <td className="p-3">{item.material_code || item.item_description}</td>
                                        <td className="p-3 text-slate-600">{item.specifications || '-'}</td>
                                        <td className="p-3 text-slate-600">{item.drawing || '-'}</td>
                                        <td className="p-3 text-center">{item.unit}</td>
                                        <td className="erp-numeric p-3 text-right">{formatSmartQuantity(item.quantity || 0)}</td>
                                        <td className="erp-numeric p-3 text-right text-orange-600">{formatSmartQuantity(item.sent_qty || 0)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Items to Receive</CardTitle></CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="p-3 text-left">#</th>
                                <th className="p-3 text-left">Item Code</th>
                                <th className="p-3 text-left">Description</th>
                                <th className="p-3 text-center">Unit</th>
                                <th className="p-3 text-right">Qty</th>
                                <th className="p-3 text-right">Rate</th>
                                <th className="p-3 text-right">Amount</th>
                                <th className="p-3 text-right">GST</th>
                                <th className="p-3 text-right">Total</th>
                                <th className="p-3 text-right">Received</th>
                                <th className="p-3 text-right">Shortfall</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {(po.items || []).map((item, idx) => (
                                <tr key={idx} className="hover:bg-gray-50">
                                    <td className="p-3 text-center text-slate-500">{idx + 1}</td>
                                    <td className="p-3">{item.item_description}</td>
                                    <td className="p-3 text-slate-600">{item.specifications || '-'}</td>
                                    <td className="p-3 text-center">{item.unit}</td>
                                    <td className="erp-numeric p-3 text-right">{formatSmartQuantity(item.quantity)}</td>
                                    <td className="erp-numeric p-3 text-right">{formatCurrency(item.rate)}</td>
                                    <td className="erp-numeric p-3 text-right">{formatCurrency(item.amount)}</td>
                                    <td className="erp-numeric p-3 text-right">{formatCurrency(item.gst_amount)}</td>
                                    <td className="erp-numeric p-3 text-right font-semibold">{formatCurrency(item.total)}</td>
                                    <td className="erp-numeric p-3 text-right text-green-600">{formatSmartQuantity(item.received_qty || 0)}</td>
                                    <td className="erp-numeric p-3 text-right text-rose-600">{formatSmartQuantity(item.short_closed_qty || 0)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                </CardContent>
            </Card>

            {/* Outward GRN/Challans Section */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader className="flex flex-row items-center gap-2">
                    <Truck size={20} className="text-orange-600" />
                    <CardTitle>Outward GRN / Challans</CardTitle>
                    <span className="text-sm text-slate-500 ml-2">
                        {po.fulfillment_type === 'vendor_own_material' ? '(Not applicable for Vendor Own Material POs)' : '(Materials sent to vendor)'}
                    </span>
                </CardHeader>
                <CardContent>
                    {outwardGRNs.length === 0 ? (
                        <p className="text-slate-500 text-center py-4">
                            {po.fulfillment_type === 'vendor_own_material' ? 'Outward GRN is not used for this PO type' : 'No outward GRNs created yet'}
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="p-3 text-left">GRN Number</th>
                                    <th className="p-3 text-left">Date</th>
                                    <th className="p-3 text-left">Challan #</th>
                                    <th className="p-3 text-left">Vehicle</th>
                                    <th className="p-3 text-left">E-Way Bill</th>
                                    <th className="p-3 text-right">Items</th>
                                    <th className="p-3 text-right">Qty Sent</th>
                                    <th className="p-3 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {outwardGRNs.map((grn, idx) => (
                                    <tr key={idx} className="border-b hover:bg-slate-50">
                                        <td className="p-3 font-medium text-blue-600">{grn.grn_number}</td>
                                        <td className="p-3">{formatDate(grn.grn_date)}</td>
                                        <td className="p-3">{grn.challan_number || '-'}</td>
                                        <td className="p-3">{grn.vehicle_number || '-'}</td>
                                        <td className="p-3">{grn.eway_bill_number || '-'}</td>
                                        <td className="p-3 text-right">{grn.item_count}</td>
                                        <td className="erp-numeric p-3 text-right font-semibold text-orange-600">{formatSmartQuantity(grn.total_sent || 0)}</td>
                                        <td className="p-3 text-center">{getGRNStatusBadge(grn.status)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Inward GRN/Challans Section */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader className="flex flex-row items-center gap-2">
                    <PackageCheck size={20} className="text-green-600" />
                    <CardTitle>Inward GRN / Challans</CardTitle>
                    <span className="text-sm text-slate-500 ml-2">
                        {po.fulfillment_type === 'vendor_own_material' ? '(Direct receipt from vendor on vendor-owned material)' : '(Materials received from vendor)'}
                    </span>
                </CardHeader>
                <CardContent>
                    {inwardGRNs.length === 0 ? (
                        <p className="text-slate-500 text-center py-4">No inward GRNs created yet</p>
                    ) : (
                        <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px] text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="p-3 text-left">GRN Number</th>
                                    <th className="p-3 text-left">Date</th>
                                    <th className="p-3 text-left">Challan #</th>
                                    <th className="p-3 text-left">Vehicle</th>
                                    <th className="p-3 text-left">E-Way Bill</th>
                                    <th className="p-3 text-right">Items</th>
                                    <th className="p-3 text-right">Qty Received</th>
                                    <th className="p-3 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {inwardGRNs.map((grn, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50">
                                        <td className="p-3 font-medium text-blue-600">{grn.grn_number}</td>
                                        <td className="p-3">{formatDate(grn.grn_date)}</td>
                                        <td className="p-3">{grn.challan_number || '-'}</td>
                                        <td className="p-3">{grn.vehicle_number || '-'}</td>
                                        <td className="p-3">{grn.eway_bill_number || '-'}</td>
                                        <td className="p-3 text-right">{grn.item_count}</td>
                                        <td className="erp-numeric p-3 text-right font-semibold text-green-600">{formatSmartQuantity(grn.total_received || 0)}</td>
                                        <td className="p-3 text-center">{getGRNStatusBadge(grn.status)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {po.terms_conditions && <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Terms & Conditions</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap">{po.terms_conditions}</p></CardContent></Card>}
            {po.notes && <Card className="rounded-xl bg-white p-6 shadow-sm"><CardHeader><CardTitle>Notes</CardTitle></CardHeader><CardContent><p>{po.notes}</p></CardContent></Card>}

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${po.po_number}`}
                auditTrail={auditTrail}
            />
            <ConfirmDialog
                open={confirmPostOpen}
                onOpenChange={setConfirmPostOpen}
                title="Finalize Vendor PO?"
                message="After posting, this Vendor PO cannot be edited. Related GRN and invoice flows will use the posted quantities and amounts."
                tone="warning"
                confirmLabel="Finalize"
                loading={saving}
                onConfirm={handlePost}
            />
            <ReasonDialog
                open={cancelOpen}
                onOpenChange={setCancelOpen}
                title="Cancel Vendor PO"
                message="Add a cancellation reason. This will be stored with the document audit trail."
                tone="danger"
                confirmLabel="Cancel PO"
                loading={saving}
                onConfirm={handleCancel}
            />
            <FeedbackDialog
                open={Boolean(notice)}
                onOpenChange={() => setNotice(null)}
                title={notice?.title}
                message={notice?.message}
                tone={notice?.tone || 'info'}
            />
        </div>
    )
}
