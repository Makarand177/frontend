'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Pencil, Trash2, Package, History } from 'lucide-react'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

export default function ItemView({ item, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const response = await fetch(`/api/items/${item.id}/audit`)
            const data = await response.json()
            if (data.success) {
                setAuditTrail(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
        setLoadingAudit(false)
        setShowAuditModal(true)
    }

    const handleDeactivate = async () => {
        const ok = await confirm({
            title: 'Deactivate Item?',
            message: 'Are you sure you want to deactivate this item?',
            danger: true,
            confirmText: 'Deactivate',
            cancelText: 'Cancel'
        })
        if (!ok) return

        try {
            const response = await fetch(
                `/api/items/${item.id}`,
                { method: 'DELETE' }
            )
            const data = await response.json()
            if (data.success) {
                toast.success('Item deactivated successfully!')
                onClose()
            } else {
                toast.error(data.error)
            }
        } catch (error) {
            toast.error(error.message)
        }
    }

    const formatCurrency = (amount) => {
        if (!amount) return '-'
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount)
    }

    const formatDate = (dateStr) => {
        if (!dateStr) return '-'
        return new Date(dateStr).toLocaleString('en-IN')
    }

    const getTypeColor = (type) => {
        switch (type) {
            case 'Product': return 'bg-blue-100 text-blue-800'
            case 'Service': return 'bg-purple-100 text-purple-800'
            case 'Raw Material': return 'bg-orange-100 text-orange-800'
            default: return 'bg-slate-100 text-slate-800'
        }
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={onClose}>
                        <ArrowLeft size={20} />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">{item.item_code}</h1>
                        <p className="text-slate-500">{item.item_name}</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        onClick={fetchAuditTrail}
                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                    >
                        <History size={16} className="mr-2" />
                        Audit Trail
                    </Button>
                    <Button variant="outline" onClick={onEdit}>
                        <Pencil size={16} className="mr-2" />
                        Edit
                    </Button>
                    {item.is_active && (
                        <Button variant="destructive" onClick={handleDeactivate}>
                            <Trash2 size={16} className="mr-2" />
                            Deactivate
                        </Button>
                    )}
                </div>
            </div>

            {/* Status Badge */}
            <div className="flex gap-2">
                <Badge className={getTypeColor(item.item_type)}>{item.item_type}</Badge>
                <Badge className={item.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                    {item.is_active ? 'Active' : 'Inactive'}
                </Badge>
            </div>

            {/* Details Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Package size={20} />
                        Item Details
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                        <div>
                            <p className="text-sm text-slate-600">Item Code</p>
                            <p className="font-mono font-semibold">{item.item_code}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-600">Item Name</p>
                            <p className="font-semibold">{item.item_name}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-600">Item Type</p>
                            <p className="font-semibold">{item.item_type}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-600">HSN/SAC Code</p>
                            <p className="font-mono font-semibold">{item.hsn_code || '-'}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-600">Default UOM</p>
                            <p className="font-semibold">{item.default_uom}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-600">GST Rate</p>
                            <p className="font-semibold">{item.gst_rate ? `${item.gst_rate}%` : '-'}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-600">Default Rate</p>
                            <p className="font-mono font-semibold">{formatCurrency(item.default_rate)}</p>
                        </div>
                        <div className="col-span-2">
                            <p className="text-sm text-slate-600">Description</p>
                            <p className="font-semibold">{item.description || '-'}</p>
                        </div>
                    </div>

                    {/* HSN Details if present */}
                    {item.hsn_description && (
                        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                            <p className="text-sm text-slate-600">HSN Description</p>
                            <p className="font-semibold">{item.hsn_description}</p>
                            <p className="text-xs text-slate-500 mt-1">{item.hsn_chapter}</p>
                        </div>
                    )}

                    {/* Timestamps */}
                    <div className="mt-6 pt-6 border-t grid grid-cols-2 gap-4 text-sm text-slate-500">
                        <div>
                            <p>Created: {formatDate(item.created_at)}</p>
                        </div>
                        <div>
                            <p>Last Updated: {formatDate(item.updated_at)}</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${item.item_code}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}
