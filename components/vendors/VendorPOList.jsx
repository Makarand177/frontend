'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, Edit, Trash2, Briefcase, Link, Search, RefreshCw, Filter } from 'lucide-react'
import VendorPOCreate from './VendorPOCreate'
import VendorPOView from './VendorPOView'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ConfirmDialog, FeedbackDialog } from '@/components/ui/app-dialogs'
import { formatDateDisplay } from '@/lib/date-input'
import { formatSmartCurrency } from '@/lib/format-number'

export default function VendorPOList() {
    const [pos, setPos] = useState([])
    const [vendors, setVendors] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [editingPO, setEditingPO] = useState(null)
    const [viewingPO, setViewingPO] = useState(null)
    const [filters, setFilters] = useState({ vendor_id: 'all', status: 'all' })
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [notice, setNotice] = useState(null)
    const hasFilters = Boolean(filters.q || filters.from_date || filters.to_date || (filters.vendor_id && filters.vendor_id !== 'all') || (filters.status && filters.status !== 'all'))

    useEffect(() => {
        fetchPOs()
        fetchVendors()
    }, [filters])

    const fetchPOs = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.vendor_id && filters.vendor_id !== 'all') params.set('vendor_id', filters.vendor_id)
            if (filters.status && filters.status !== 'all') params.set('status', filters.status)
            if (filters.q) params.set('q', filters.q)
            if (filters.from_date) params.set('from_date', filters.from_date)
            if (filters.to_date) params.set('to_date', filters.to_date)

            const query = params.toString()
            const url = query ? `/api/vendor-purchase-orders?${query}` : '/api/vendor-purchase-orders'
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setPos(data.data || [])
        } catch (error) {
            console.error('Error fetching POs:', error)
        }
        setLoading(false)
    }

    const fetchVendors = async () => {
        try {
            const res = await fetch('/api/vendors')
            const data = await res.json()
            if (data.success) setVendors(data.data || [])
        } catch (error) {
            console.error('Error fetching vendors:', error)
        }
    }

    const handleDelete = async () => {
        if (!deleteTarget) return
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${deleteTarget.id}`, { method: 'DELETE' })
            const data = await res.json()
            if (data.success) {
                setDeleteTarget(null)
                fetchPOs()
            } else {
                setNotice({ title: 'Could not delete Vendor PO', message: data.error || 'Please try again.', tone: 'danger' })
            }
        } catch (error) {
            console.error('Error deleting PO:', error)
            setNotice({ title: 'Could not delete Vendor PO', message: 'The server did not complete the request.', tone: 'danger' })
        }
    }

    const handleView = async (po) => {
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}`)
            const data = await res.json()
            if (data.success) { setViewingPO(data.data); setView('view') }
        } catch (error) {
            console.error('Error fetching PO:', error)
        }
    }

    const handleEdit = async (po) => {
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}`)
            const data = await res.json()
            if (data.success) { setEditingPO(data.data); setView('edit') }
        } catch (error) {
            console.error('Error fetching PO:', error)
        }
    }

    const formatCurrency = (amount) => formatSmartCurrency(amount)
    const formatDate = (dateStr) => formatDateDisplay(dateStr)
    const summary = {
        total: pos.length,
        draft: pos.filter(po => po.doc_status === 0 || po.status === 'Draft').length,
        posted: pos.filter(po => po.doc_status === 1 && po.status !== 'Cancelled').length,
        pendingPayment: pos.filter(po => ['Posted', 'Unpaid', 'Partially Paid'].includes(po.payment_status)).length,
        value: pos.reduce((sum, po) => sum + (Number(po.grand_total) || 0), 0)
    }
    const getFulfillmentTypeLabel = (type) => (
        type === 'vendor_own_material' ? 'Vendor Own Material' : 'Job Work'
    )

    const getStatusColor = (status) => {
        switch (status) {
            case 'Posted': return 'bg-green-100 text-green-800'
            case 'Draft': return 'bg-yellow-100 text-yellow-800'
            case 'Cancelled': return 'bg-red-100 text-red-800'
            case 'Partially Subcontracted': return 'bg-orange-100 text-orange-800'
            case 'Fully Subcontracted': return 'bg-blue-100 text-blue-800'
            case 'Partially Received': return 'bg-indigo-100 text-indigo-800'
            case 'Fully Received': return 'bg-purple-100 text-purple-800'
            default: return 'bg-slate-100 text-slate-800'
        }
    }

    const getPaymentStatusColor = (status) => {
        switch (status) {
            case 'Draft': return 'bg-slate-100 text-slate-800'
            case 'Posted': return 'bg-green-100 text-green-800'
            case 'Unpaid': return 'bg-red-100 text-red-800'
            case 'Partially Paid': return 'bg-amber-100 text-amber-800'
            case 'Fully Paid': return 'bg-emerald-100 text-emerald-800'
            default: return 'bg-slate-100 text-slate-800'
        }
    }

    if (view === 'create') return <VendorPOCreate onSave={() => { setView('list'); fetchPOs(); }} onCancel={() => setView('list')} />
    if (view === 'edit' && editingPO) return <VendorPOCreate editMode={true} editingPO={editingPO} onSave={() => { setView('list'); fetchPOs(); }} onCancel={() => setView('list')} />
    if (view === 'view' && viewingPO) return <VendorPOView po={viewingPO} onBack={() => { setView('list'); fetchPOs(); }} onEdit={() => handleEdit(viewingPO)} />

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
                            <Briefcase size={13} />
                            Vendor Operations
                        </div>
                        <h1 className="text-2xl font-semibold text-slate-950">Vendor Purchase Orders</h1>
                        <p className="mt-1 max-w-2xl text-sm leading-5 text-muted-foreground">
                            Track job work, material movement, receipts, invoices, and payment status.
                        </p>
                    </div>
                    <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Plus size={16} className="mr-2" /> Create Vendor PO
                    </Button>
                </div>

                <div className="mt-4 grid overflow-hidden rounded-md border border-slate-200 bg-slate-50/70 sm:grid-cols-3">
                    <div className="px-4 py-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Visible POs</div>
                        <div className="mt-1 flex items-baseline gap-2">
                            <span className="erp-numeric text-xl font-black text-slate-950">{summary.total}</span>
                            <span className="text-xs text-slate-500">{summary.draft} draft, {summary.posted} posted</span>
                        </div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2.5 sm:border-l sm:border-t-0">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Open Payment</div>
                        <div className="mt-1 flex items-baseline gap-2">
                            <span className="erp-numeric text-xl font-black text-amber-700">{summary.pendingPayment}</span>
                            <span className="text-xs text-slate-500">posted, unpaid, partial</span>
                        </div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2.5 sm:border-l sm:border-t-0">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Filtered Value</div>
                        <div className="erp-numeric mt-1 text-xl font-black text-emerald-700">{formatCurrency(summary.value)}</div>
                    </div>
                </div>
            </div>

            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <Filter size={16} className="text-slate-500" />
                        <h3 className="font-bold text-slate-950">Filters</h3>
                        <span className="text-xs text-slate-500">Auto-applied</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button onClick={fetchPOs} size="sm" variant="outline">
                            <RefreshCw size={14} /> Refresh
                        </Button>
                        <Button onClick={() => setFilters({ vendor_id: 'all', status: 'all', q: '', from_date: '', to_date: '' })} size="sm" variant="outline" disabled={!hasFilters}>Clear All</Button>
                    </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                    <div className="relative">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input className="pl-9" placeholder="Search PO or vendor..." value={filters.q || ''} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
                    </div>
                    <div>
                        <SearchablePicker
                            items={vendors}
                            value={filters.vendor_id === 'all' ? '' : filters.vendor_id}
                            placeholder="All Vendors"
                            searchPlaceholder="Search vendors"
                            onSelect={(value) => setFilters({ ...filters, vendor_id: value || 'all' })}
                            getLabel={(item) => item.vendor_name}
                            getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''}`}
                            getSubtext={(item) => item.vendor_code || ''}
                            allowClear
                            clearLabel="Show all vendors"
                        />
                    </div>
                    <div>
                        <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                            <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Draft">Draft</SelectItem>
                                <SelectItem value="Posted">Posted</SelectItem>
                                <SelectItem value="Partially Subcontracted">Partially Subcontracted</SelectItem>
                                <SelectItem value="Fully Subcontracted">Fully Subcontracted</SelectItem>
                                <SelectItem value="Partially Received">Partially Received</SelectItem>
                                <SelectItem value="Fully Received">Fully Received</SelectItem>
                                <SelectItem value="Cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div><Input type="date" value={filters.from_date || ''} onChange={(e) => setFilters({ ...filters, from_date: e.target.value })} /></div>
                    <div><Input type="date" value={filters.to_date || ''} onChange={(e) => setFilters({ ...filters, to_date: e.target.value })} /></div>
                </div>
            </div>

            <Card className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-3">PO #</th>
                                <th className="text-left p-3">Date</th>
                                <th className="text-left p-3">Vendor</th>
                                <th className="text-right p-3">Amount</th>
                                <th className="text-center p-3">Status</th>
                                <th className="text-center p-3">Payment Status</th>
                                <th className="text-center p-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading ? (
                                Array.from({ length: 6 }).map((_, index) => (
                                    <tr key={index}>
                                        <td colSpan={7} className="p-3">
                                            <div className="h-7 animate-pulse rounded-md bg-slate-100" />
                                        </td>
                                    </tr>
                                ))
                            ) : pos.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center">
                                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                                            <Briefcase size={22} />
                                        </div>
                                        <div className="mt-3 font-semibold text-slate-900">No vendor POs found</div>
                                        <div className="mt-1 text-sm text-slate-500">{hasFilters ? 'Try clearing filters or changing the search text.' : 'Create the first Vendor PO to start tracking job work.'}</div>
                                    </td>
                                </tr>
                            ) : pos.map(po => (
                                <tr key={po.id} onDoubleClick={() => handleView(po)} className="cursor-default">
                                    <td className="p-3 font-mono text-sm font-semibold whitespace-nowrap text-blue-600">{po.po_number}</td>
                                    <td className="p-3 whitespace-nowrap text-sm text-slate-700">{formatDate(po.po_date)}</td>
                                    <td className="p-3">
                                        <div className="font-medium text-slate-900">{po.vendor_name}</div>
                                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                                            <span>{getFulfillmentTypeLabel(po.fulfillment_type)}</span>
                                            {po.linked_wo_number ? (
                                                <>
                                                    <span className="text-slate-300">|</span>
                                                    <span className="inline-flex items-center gap-1 text-blue-600">
                                                        <Link size={12} /> WO: {po.linked_wo_number}
                                                    </span>
                                                </>
                                            ) : null}
                                        </div>
                                    </td>
                                    <td className="erp-numeric p-3 text-right font-semibold">{formatCurrency(po.grand_total)}</td>
                                    <td className="p-3 text-center"><Badge className={getStatusColor(po.status)}>{po.status}</Badge></td>
                                    <td className="p-3 text-center"><Badge className={getPaymentStatusColor(po.payment_status)}>{po.payment_status || 'Draft'}</Badge></td>
                                    <td className="p-3">
                                        <div className="flex justify-center gap-2">
                                            <Button variant="ghost" size="sm" onClick={() => handleView(po)}><Eye size={14} /></Button>
                                            {po.doc_status === 0 && (
                                                <>
                                                    <Button variant="ghost" size="sm" onClick={() => handleEdit(po)}><Edit size={14} /></Button>
                                                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(po)}><Trash2 size={14} className="text-red-500" /></Button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
                title="Delete Vendor PO?"
                message={deleteTarget ? `${deleteTarget.po_number} will be removed if the system allows it.` : ''}
                tone="danger"
                confirmLabel="Delete"
                onConfirm={handleDelete}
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
