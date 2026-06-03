'use client'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
    ArrowLeft, Edit, FileText, Package, History, XCircle,
    Loader2, CheckCircle, Calendar, User, X
} from 'lucide-react'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

export default function BOMView({ bom: initialBom, onBack, onEdit }) {
    const [bom, setBom] = useState(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)

    useEffect(() => {
        if (initialBom?.id) {
            fetchBomDetails()
        }
    }, [initialBom])

    const fetchBomDetails = async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/boms/${initialBom.id}`)
            const data = await res.json()
            if (data.success) {
                setBom(data.data)
            }
        } catch (error) {
            console.error('Error fetching BOM:', error)
        }
        setLoading(false)
    }

    const fetchAuditTrail = async () => {
        try {
            const res = await fetch(`/api/boms/${initialBom.id}/audit`)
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
            title: 'Finalize BOM?',
            message: 'Finalize this BOM? After finalization: BOM becomes read-only, total cost will be calculated, and you cannot edit the BOM.',
            confirmText: 'Yes, finalize'
        }))) {
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/boms/${bom.id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({  })
            })

            const data = await res.json()
            if (data.success) {
                toast.success(`BOM finalized successfully! Total Estimated Cost: Rs. ${parseFloat(data.data.total_estimated_cost).toLocaleString()}`)
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to finalize BOM')
            }
        } catch (error) {
            console.error('Error finalizing BOM:', error)
            toast.error(error.message || 'Error finalizing BOM')
        }
        setSaving(false)
    }

    const handleCancel = async () => {
        const reason = prompt('Please enter the reason for cancellation:')
        if (!reason || reason.trim() === '') {
            toast.info('Cancel reason is required')
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/boms/${bom.id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason,  })
            })

            const data = await res.json()
            if (data.success) {
                toast.success('BOM cancelled successfully!')
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to cancel BOM')
            }
        } catch (error) {
            console.error('Error cancelling BOM:', error)
            toast.error(error.message || 'Error cancelling BOM')
        }
        setSaving(false)
    }

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const formatQty = (value) => {
        const numeric = Number(value || 0)
        if (!Number.isFinite(numeric)) return '0'
        return numeric.toLocaleString('en-IN', {
            maximumFractionDigits: 3
        })
    }

    const renderChanges = (oldValues, newValues, action) => {
        if (action === 'CREATE') {
            return <span className="text-green-600">Record created</span>
        }
        if (action === 'FINALIZE') {
            return <span className="text-green-600">BOM finalized (Draft -&gt; Posted)</span>
        }
        if (action === 'STATUS_UPDATE') {
            return <span className="text-purple-600">BOM marked as Fulfilled (PO raised)</span>
        }
        if (action === 'CANCEL') {
            return <span className="text-red-600">BOM cancelled</span>
        }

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

        if (changes.length === 0) {
            return <span className="text-slate-400">No visible changes</span>
        }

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

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Draft':
                return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200 text-base px-3 py-1">Draft</Badge>
            case 'Posted':
                return <Badge className="bg-green-100 text-green-800 border-green-200 text-base px-3 py-1">Posted</Badge>
            case 'Fulfilled':
                return <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-base px-3 py-1">Fulfilled</Badge>
            case 'Cancelled':
                return <Badge className="bg-red-100 text-red-800 border-red-200 text-base px-3 py-1">Cancelled</Badge>
            default:
                return <Badge variant="outline">{status}</Badge>
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="animate-spin" size={32} />
            </div>
        )
    }

    if (!bom) {
        return (
            <div className="p-6 text-center text-slate-500">
                BOM not found
            </div>
        )
    }

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button type="button" onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">{bom.bom_number}</h1>
                        <p className="text-sm text-slate-500">Work Order: {bom.wo_number}</p>
                    </div>
                    {getStatusBadge(bom.status)}
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        onClick={fetchAuditTrail}
                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                    >
                        <History size={16} className="mr-1" /> Audit Trail
                    </Button>

                    {/* Actions for Draft BOM */}
                    {bom.doc_status === 0 && (
                        <>
                            <Button onClick={onEdit}>
                                <Edit size={16} className="mr-1" /> Edit BOM
                            </Button>
                            <Button onClick={handleFinalize} disabled={saving} className="bg-green-600 hover:bg-green-700">
                                {saving ? <Loader2 size={16} className="animate-spin mr-1" /> : <CheckCircle size={16} className="mr-1" />}
                                Finalize
                            </Button>
                        </>
                    )}

                    {/* Cancel button - for Draft and Posted */}
                    {bom.doc_status !== 2 && (
                        <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                            <XCircle size={16} className="mr-1" /> Cancel BOM
                        </Button>
                    )}
                </div>
            </div>

            {/* BOM Info Cards */}
            <div className="grid grid-cols-4 gap-4">
                {/* Customer Info */}
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">Customer</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold">{bom.customer_name}</div>
                    </CardContent>
                </Card>

                {/* Work Order Info */}
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">Work Order</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold text-blue-600">{bom.wo_number}</div>
                    </CardContent>
                </Card>

                {/* Base Cost (without GST) */}
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-500">Base Cost + GST</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg font-semibold text-slate-700">
                            Rs. {parseFloat(bom.total_estimated_cost || 0).toLocaleString()}
                            <span className="text-sm text-green-600 ml-1">
                                + {parseFloat(bom.total_gst_amount || 0).toLocaleString()}
                            </span>
                        </div>
                    </CardContent>
                </Card>

                {/* Total with GST */}
                <Card className="bg-green-50 border-green-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-green-600">Total with GST</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-700">
                            Rs. {parseFloat(bom.total_with_gst || 0).toLocaleString()}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Timestamps */}
            <div className="flex gap-6 text-sm text-slate-500">
                <div className="flex items-center gap-2">
                    <Calendar size={14} />
                    Created: {new Date(bom.created_at).toLocaleString()}
                </div>
                {bom.finalized_at && (
                    <div className="flex items-center gap-2">
                        <CheckCircle size={14} className="text-green-600" />
                        Finalized: {new Date(bom.finalized_at).toLocaleString()}
                    </div>
                )}
                {bom.cancelled_at && (
                    <div className="flex items-center gap-2">
                        <XCircle size={14} className="text-red-600" />
                        Cancelled: {new Date(bom.cancelled_at).toLocaleString()}
                    </div>
                )}
            </div>

            {/* Cancel Reason */}
            {bom.cancel_reason && (
                <Card className="bg-red-50 border-red-200">
                    <CardContent className="p-4">
                        <div className="text-sm font-medium text-red-700">Cancellation Reason:</div>
                        <div className="text-red-800">{bom.cancel_reason}</div>
                    </CardContent>
                </Card>
            )}

            {/* Remarks */}
            {bom.remarks && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                            <FileText size={16} /> Remarks
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-slate-600">{bom.remarks}</p>
                    </CardContent>
                </Card>
            )}

            {/* Materials Table */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Package size={20} /> Materials ({bom.items?.length || 0} items)
                    </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto p-0">
                    <table className="w-full min-w-[1500px]">
                        <thead>
                            <tr className="bg-slate-50 border-b">
                                <th className="text-left p-4 font-medium text-slate-600">#</th>
                                <th className="text-left p-4 font-medium text-slate-600">Material</th>
                                <th className="text-left p-4 font-medium text-slate-600">HSN Code</th>
                                <th className="text-center p-4 font-medium text-slate-600">Units</th>
                                <th className="text-right p-4 font-medium text-slate-600">Inventory Qty</th>
                                <th className="text-right p-4 font-medium text-slate-600">Required Qty</th>
                                <th className="text-right p-4 font-medium text-slate-600">Stock Used</th>
                                <th className="text-right p-4 font-medium text-slate-600">Ordered Qty</th>
                                <th className="text-right p-4 font-medium text-slate-600">Pending Qty</th>
                                <th className="text-right p-4 font-medium text-slate-600">Rate</th>
                                <th className="text-right p-4 font-medium text-slate-600">Amount</th>
                                <th className="text-right p-4 font-medium text-slate-600">GST %</th>
                                <th className="text-right p-4 font-medium text-slate-600">GST Amt</th>
                                <th className="text-right p-4 font-medium text-slate-600">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {bom.items?.map((item, index) => (
                                <tr key={item.id} className="border-b hover:bg-slate-50">
                                    <td className="p-4 text-slate-500">{index + 1}</td>
                                    <td className="p-4">
                                        <div className="font-medium">{item.material_name}</div>
                                        <div className="text-xs text-slate-500">{item.material_code}</div>
                                    </td>
                                    <td className="p-4 font-mono text-sm">{item.hsn_code}</td>
                                    <td className="p-4 text-center">
                                        <Badge variant="outline">{item.uom}</Badge>
                                    </td>
                                    <td className={`p-4 text-right font-semibold ${Number(item.current_stock || 0) < 0 ? 'text-red-600' : 'text-[#3F5A3A]'}`}>
                                        {item.is_stockable === false ? 'Not tracked' : formatQty(item.current_stock || 0)}
                                    </td>
                                    <td className="p-4 text-right font-medium">
                                        {formatQty(item.required_qty)}
                                    </td>
                                    <td className="p-4 text-right font-semibold text-[#3F5A3A]">
                                        {formatQty(item.allocated_stock_qty || 0)}
                                    </td>
                                    <td className="p-4 text-right font-semibold text-blue-700">
                                        {formatQty(item.ordered_qty)}
                                    </td>
                                    <td className={`p-4 text-right font-semibold ${Number(item.pending_qty || 0) > 0 ? 'text-amber-700' : 'text-green-700'}`}>
                                        {formatQty(item.pending_qty)}
                                    </td>
                                    <td className="p-4 text-right whitespace-nowrap">
                                        {item.estimated_rate ? `Rs. ${parseFloat(item.estimated_rate).toLocaleString()}` : '-'}
                                    </td>
                                    <td className="p-4 text-right font-medium whitespace-nowrap">
                                        {item.estimated_amount ? `Rs. ${parseFloat(item.estimated_amount).toLocaleString()}` : '-'}
                                    </td>
                                    <td className="p-4 text-right text-sm">
                                        {item.gst_rate !== null && item.gst_rate !== undefined && item.gst_rate !== ''
                                            ? `${item.gst_rate}%`
                                            : '-'}
                                    </td>
                                    <td className="p-4 text-right text-green-600 whitespace-nowrap">
                                        {item.gst_amount ? `Rs. ${parseFloat(item.gst_amount).toLocaleString()}` : '-'}
                                    </td>
                                    <td className="p-4 text-right font-bold text-green-700 whitespace-nowrap">
                                        {item.total_with_gst ? `Rs. ${parseFloat(item.total_with_gst).toLocaleString()}` : '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-50 border-b">
                                <td colSpan={10} className="p-3 text-right font-medium">Base Cost:</td>
                                <td className="p-3 text-right font-medium whitespace-nowrap">
                                    Rs. {parseFloat(bom.total_estimated_cost || 0).toLocaleString()}
                                </td>
                                <td colSpan={3}></td>
                            </tr>
                            <tr className="bg-slate-50 border-b">
                                <td colSpan={10} className="p-3 text-right font-medium">Total GST:</td>
                                <td colSpan={2}></td>
                                <td className="p-3 text-right font-medium text-green-600 whitespace-nowrap">
                                    Rs. {parseFloat(bom.total_gst_amount || 0).toLocaleString()}
                                </td>
                                <td></td>
                            </tr>
                            <tr className="bg-green-100 font-semibold">
                                <td colSpan={10} className="p-4 text-right text-green-800">Grand Total (with GST):</td>
                                <td colSpan={3}></td>
                                <td className="p-4 text-right text-xl text-green-800 whitespace-nowrap">
                                    Rs. {parseFloat(bom.total_with_gst || 0).toLocaleString()}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </CardContent>
            </Card>

            <div className="flex justify-start">
                <Button type="button" onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
            </div>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${bom.bom_number}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}

