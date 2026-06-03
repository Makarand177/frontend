'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, RefreshCw, Eye, ArrowLeft, Edit, XCircle, FileText, Truck } from 'lucide-react'
import SupplierPOCreate from './SupplierPOCreate'
import SupplierPOView from './SupplierPOView'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { formatDateDisplay } from '@/lib/date-input'

export default function SupplierPOList() {
    const [purchaseOrders, setPurchaseOrders] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [showCreate, setShowCreate] = useState(false)
    const [viewingPO, setViewingPO] = useState(null)
    const [editingPO, setEditingPO] = useState(null)
    const [loading, setLoading] = useState(false)
    const [showCancelModal, setShowCancelModal] = useState(false)
    const [cancellingPO, setCancellingPO] = useState(null)
    const [cancelReason, setCancelReason] = useState('')
    const [filters, setFilters] = useState({
        supplier_id: 'all',
        status: 'all',
        from_date: '',
        to_date: ''
    })

    useEffect(() => {
        fetchPurchaseOrders()
        fetchSuppliers()
        checkUrlParams()
    }, [])

    useEffect(() => {
        fetchPurchaseOrders()
    }, [filters])

    const checkUrlParams = async () => {
        const hash = window.location.hash
        if (hash.includes('?view=')) {
            const viewId = hash.split('?view=')[1]
            if (viewId) {
                try {
                    const res = await fetch(`/api/supplier-purchase-orders/${viewId}`)
                    const data = await res.json()
                    if (data.success) {
                        setViewingPO(data.data)
                    }
                } catch (error) {
                    console.error('Error fetching PO from URL:', error)
                }
            }
        }
    }

    const fetchPurchaseOrders = async () => {
        setLoading(true)
        try {
            let url = '/api/supplier-purchase-orders'
            if (filters.supplier_id !== 'all') {
                url += `&supplier_id=${filters.supplier_id}`
            }
            if (filters.status !== 'all') {
                url += `&status=${filters.status}`
            }
            if (filters.from_date) {
                url += `&from_date=${filters.from_date}`
            }
            if (filters.to_date) {
                url += `&to_date=${filters.to_date}`
            }
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) {
                setPurchaseOrders(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching POs:', error)
        }
        setLoading(false)
    }

    const fetchSuppliers = async () => {
        try {
            const res = await fetch('/api/suppliers')
            const data = await res.json()
            if (data.success) setSuppliers(data.data || [])
        } catch (error) {
            console.error('Error fetching suppliers:', error)
        }
    }

    const handleSave = () => {
        setShowCreate(false)
        setViewingPO(null)
        setEditingPO(null)
        fetchPurchaseOrders()
    }

    const handleEdit = async (po) => {
        try {
            const res = await fetch(`/api/supplier-purchase-orders/${po.id}`)
            const data = await res.json()
            if (data.success) {
                setEditingPO(data.data)
            }
        } catch (error) {
            console.error('Error fetching PO:', error)
            toast.error(error.message || 'Error loading PO for edit')
        }
    }

    const openCancelModal = (po) => {
        setCancellingPO(po)
        setCancelReason('')
        setShowCancelModal(true)
    }

    const closeCancelModal = () => {
        setShowCancelModal(false)
        setCancellingPO(null)
        setCancelReason('')
    }

    const handleCancelConfirm = async () => {
        if (!cancelReason.trim()) {
            toast.warning('Please enter a cancel reason')
            return
        }

        if (!(await confirm({
            title: 'Cancel Supplier PO?',
            message: `Are you sure you want to cancel PO ${cancellingPO.po_number}?`,
            danger: true,
            confirmText: 'Yes, cancel',
            cancelText: 'Keep'
        }))) {
            return
        }

        try {
            const res = await fetch(`/api/supplier-purchase-orders/${cancellingPO.id}/cancel`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: cancelReason.trim(),  })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(data.message)
                closeCancelModal()
                setViewingPO(null)
                fetchPurchaseOrders()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error cancelling PO:', error)
            toast.error(error.message || 'Error cancelling PO')
        }
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const getStatusColor = (status, docStatus) => {
        // Check specific statuses FIRST before fallback to docStatus
        if (status === 'Fulfilled') {
            return 'bg-purple-100 text-purple-800'
        }
        if (status === 'Partially Received') {
            return 'bg-blue-100 text-blue-800'
        }
        // Handle doc_status pattern
        if (docStatus === 2 || status === 'Cancelled' || status === 'cancelled') {
            return 'bg-red-100 text-red-800'
        }
        if (docStatus === 1 || status === 'Posted' || status === 'issued') {
            return 'bg-green-100 text-green-800'
        }
        if (docStatus === 0 || status === 'Draft' || status === 'created') {
            return 'bg-yellow-100 text-yellow-800'
        }
        return 'bg-slate-100 text-slate-800'
    }

    const getStatusLabel = (status, docStatus) => {
        // Check specific statuses FIRST before fallback to docStatus
        if (status === 'Fulfilled') return 'Fulfilled'
        if (status === 'Partially Received') return 'Partially Received'
        if (docStatus === 2 || status === 'Cancelled' || status === 'cancelled') return 'Cancelled'
        if (docStatus === 1 || status === 'Posted' || status === 'issued') return 'Posted'
        if (docStatus === 0 || status === 'Draft' || status === 'created') return 'Draft'
        return status
    }

    if (showCreate || editingPO) {
        return (
            <SupplierPOCreate
                onSave={handleSave}
                onCancel={() => {
                    setShowCreate(false)
                    setEditingPO(null)
                }}
                editMode={!!editingPO}
                editingPO={editingPO}
            />
        )
    }

    if (viewingPO) {
        return (
            <SupplierPOView
                po={viewingPO}
                onBack={() => {
                    setViewingPO(null)
                    fetchPurchaseOrders()
                }}
                onEdit={() => {
                    setViewingPO(null)
                    handleEdit(viewingPO)
                }}
            />
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-900">Supplier Purchase Orders</h1>
                    <p className="mt-1 text-sm text-muted-foreground">Manage purchase orders to suppliers</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchPurchaseOrders} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={() => setShowCreate(true)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Plus size={16} className="mr-2" />
                        Create PO
                    </Button>
                </div>
            </div>
            </div>

            {/* Filters */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-700">Filters</span>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFilters({ supplier_id: 'all', status: 'all', from_date: '', to_date: '' })}
                    >
                        Clear All
                    </Button>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <div className="w-64">
                        <SearchablePicker
                            items={suppliers}
                            value={filters.supplier_id === 'all' ? '' : filters.supplier_id}
                            placeholder="All Suppliers"
                            searchPlaceholder="Search suppliers"
                            onSelect={(value) => setFilters({ ...filters, supplier_id: value || 'all' })}
                            getLabel={(item) => item.supplier_name}
                            getSearchText={(item) => `${item.supplier_name || ''} ${item.supplier_code || ''}`}
                            getSubtext={(item) => item.supplier_code || ''}
                            allowClear
                            clearLabel="Show all suppliers"
                        />
                    </div>
                    <div className="w-40">
                        <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                            <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Draft">Draft</SelectItem>
                                <SelectItem value="Posted">Posted</SelectItem>
                                <SelectItem value="Cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="w-40">
                        <Input
                            type="date"
                            value={filters.from_date}
                            onChange={(e) => setFilters({ ...filters, from_date: e.target.value })}
                            placeholder="From Date"
                        />
                    </div>
                    <div className="w-40">
                        <Input
                            type="date"
                            value={filters.to_date}
                            onChange={(e) => setFilters({ ...filters, to_date: e.target.value })}
                            placeholder="To Date"
                        />
                    </div>
                </div>
            </div>

            {/* PO List */}
            {loading ? (
                <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading purchase orders...</p>
                </div>
            ) : purchaseOrders.length === 0 ? (
                <Card className="rounded-xl border-0 bg-white p-6 py-12 text-center shadow-sm">
                    <Truck size={48} className="mx-auto text-slate-300 mb-4" />
                    <p className="text-slate-500 mb-4">No purchase orders found.</p>
                    <Button onClick={() => setShowCreate(true)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Plus size={16} className="mr-2" />
                        Create First PO
                    </Button>
                </Card>
            ) : (
                <Card className="overflow-hidden rounded-xl border-0 bg-white p-6 shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="text-left p-4">PO No.</th>
                                    <th className="text-left p-4">Date</th>
                                    <th className="text-left p-4">Supplier</th>
                                    <th className="text-left p-4">Work Orders</th>
                                    <th className="text-right p-4">Amount</th>
                                    <th className="text-center p-4">Status</th>
                                    <th className="text-center p-4">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {purchaseOrders.map(po => (
                                    <tr key={po.id} className="hover:bg-gray-50">
                                        <td className="p-4">
                                            <span className="font-mono font-semibold text-blue-600">{po.po_number}</span>
                                        </td>
                                        <td className="p-4 text-sm">{formatDateDisplay(po.po_date)}</td>
                                        <td className="p-4">{po.supplier_name}</td>
                                        <td className="p-4 text-sm text-slate-600">
                                            {po.linked_work_orders || '-'}
                                        </td>
                                        <td className="p-4 text-right font-semibold">{formatCurrency(po.grand_total)}</td>
                                        <td className="p-4 text-center">
                                            <Badge className={getStatusColor(po.status, po.doc_status)}>
                                                {getStatusLabel(po.status, po.doc_status)}
                                            </Badge>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex gap-1 justify-center">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={async () => {
                                                        const res = await fetch(`/api/supplier-purchase-orders/${po.id}`)
                                                        const data = await res.json()
                                                        if (data.success) setViewingPO(data.data)
                                                    }}
                                                >
                                                    <Eye size={14} className="mr-1" /> View
                                                </Button>
                                                {(po.status === 'Draft' || po.doc_status === 0) && (
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => handleEdit(po)}
                                                    >
                                                        <Edit size={14} className="mr-1" /> Edit
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {/* Cancel PO Modal */}
            {showCancelModal && cancellingPO && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md">
                        <h2 className="text-xl font-bold mb-4">Cancel PO {cancellingPO.po_number}</h2>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Cancel Reason <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                className="w-full border border-slate-300 rounded-md p-3 min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="Please enter the reason for cancelling this PO..."
                            />
                        </div>

                        <div className="flex gap-3 justify-end">
                            <Button variant="outline" onClick={closeCancelModal}>
                                Back
                            </Button>
                            <Button variant="destructive" onClick={handleCancelConfirm}>
                                Proceed to Cancel
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

