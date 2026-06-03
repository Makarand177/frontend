'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, RefreshCw, Eye, Edit, Trash2 } from 'lucide-react'
import SupplierGRNCreate from './SupplierGRNCreate'
import SupplierGRNView from './SupplierGRNView'
import { formatDateDisplay } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

export default function SupplierGRNList() {
    const [grns, setGrns] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [loading, setLoading] = useState(false)
    const [showCreate, setShowCreate] = useState(false)
    const [viewingGRN, setViewingGRN] = useState(null)
    const [editingGRN, setEditingGRN] = useState(null)
    const [filters, setFilters] = useState({
        status: 'all',
        supplier_id: 'all',
        from_date: '',
        to_date: ''
    })

    useEffect(() => {
        fetchGRNs()
        fetchSuppliers()
    }, [])

    useEffect(() => {
        fetchGRNs()
    }, [filters])

    const fetchGRNs = async () => {
        setLoading(true)
        try {
            let url = '/api/supplier-grns'
            if (filters.status !== 'all') url += `&status=${filters.status}`
            if (filters.supplier_id !== 'all') url += `&supplier_id=${filters.supplier_id}`
            if (filters.from_date) url += `&from_date=${filters.from_date}`
            if (filters.to_date) url += `&to_date=${filters.to_date}`

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setGrns(data.data || [])
        } catch (error) {
            console.error('Error fetching GRNs:', error)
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

    const handleViewGRN = async (grn) => {
        try {
            const res = await fetch(`/api/supplier-grns/${grn.id}`)
            const data = await res.json()
            if (data.success) setViewingGRN(data.data)
        } catch (error) {
            console.error('Error fetching GRN details:', error)
        }
    }

    const handleEdit = async (grn) => {
        try {
            const res = await fetch(`/api/supplier-grns/${grn.id}`)
            const data = await res.json()
            if (data.success) {
                setEditingGRN(data.data)
                setShowCreate(true)
            }
        } catch (error) {
            console.error('Error fetching GRN for edit:', error)
        }
    }

    const handleDelete = async (grn) => {
        const ok = await confirm({
            title: 'Delete GRN?',
            message: `Delete GRN ${grn.grn_number}?`,
            danger: true,
            confirmText: 'Delete',
            cancelText: 'Cancel'
        })
        if (!ok) return

        try {
            const res = await fetch(`/api/supplier-grns/${grn.id}`, {
                method: 'DELETE'
            })
            const data = await res.json()
            if (data.success) {
                toast.success('GRN deleted successfully')
                fetchGRNs()
            } else {
                toast.error(data.error)
            }
        } catch (error) {
            console.error('Error deleting GRN:', error)
            toast.error('Error deleting GRN')
        }
    }

    const getStatusColor = (status, docStatus) => {
        if (docStatus === 2 || status === 'Cancelled') return 'bg-red-100 text-red-800'
        if (docStatus === 1 || status === 'Posted') return 'bg-green-100 text-green-800'
        return 'bg-yellow-100 text-yellow-800'
    }

    const getStatusLabel = (status, docStatus) => {
        if (docStatus === 2 || status === 'Cancelled') return 'Cancelled'
        if (docStatus === 1 || status === 'Posted') return 'Posted'
        return 'Draft'
    }

    const formatDate = (dateStr) => formatDateDisplay(dateStr)

    if (showCreate) {
        return (
            <SupplierGRNCreate
                onSave={() => {
                    setShowCreate(false)
                    setEditingGRN(null)
                    fetchGRNs()
                }}
                onCancel={() => {
                    setShowCreate(false)
                    setEditingGRN(null)
                }}
                editMode={!!editingGRN}
                editingGRN={editingGRN}
            />
        )
    }

    if (viewingGRN) {
        return (
            <SupplierGRNView
                grn={viewingGRN}
                onBack={() => {
                    setViewingGRN(null)
                    fetchGRNs()
                }}
                onEdit={() => {
                    setViewingGRN(null)
                    handleEdit(viewingGRN)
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
                    <h1 className="text-2xl font-semibold text-slate-900">Supplier GRN</h1>
                    <p className="mt-1 text-sm text-muted-foreground">Goods Receipt Notes from Suppliers</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchGRNs} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={() => setShowCreate(true)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Plus size={16} className="mr-2" />
                        Create GRN
                    </Button>
                </div>
                </div>
            </div>

            {/* Filters */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center gap-4 flex-wrap">
                    <div className="w-40">
                        <Select value={filters.supplier_id} onValueChange={(v) => setFilters({ ...filters, supplier_id: v })}>
                            <SelectTrigger><SelectValue placeholder="All Suppliers" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Suppliers</SelectItem>
                                {suppliers.map(s => (
                                    <SelectItem key={s.id} value={String(s.id)}>{s.supplier_name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="w-36">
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
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFilters({ status: 'all', supplier_id: 'all', from_date: '', to_date: '' })}
                    >
                        Clear
                    </Button>
                </div>
            </Card>

            {/* GRN List */}
            <Card className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">GRN Number</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">GRN Date</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">Supplier</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">PO Number</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">Challan No</th>
                                <th className="p-4 text-center text-sm font-semibold text-slate-600">Status</th>
                                <th className="p-4 text-center text-sm font-semibold text-slate-600">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : grns.length === 0 ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-500">No GRNs found</td></tr>
                            ) : (
                                grns.map(grn => (
                                    <tr key={grn.id} className="hover:bg-gray-50">
                                        <td className="p-4">
                                            <span className="font-mono font-semibold text-blue-600">{grn.grn_number}</span>
                                        </td>
                                        <td className="p-4 text-sm">{formatDate(grn.grn_date)}</td>
                                        <td className="p-4">{grn.supplier_name}</td>
                                        <td className="p-4 text-sm font-mono">{grn.po_number}</td>
                                        <td className="p-4 text-sm">{grn.supplier_challan_no || '-'}</td>
                                        <td className="p-4 text-center">
                                            <Badge className={getStatusColor(grn.status, grn.doc_status)}>
                                                {getStatusLabel(grn.status, grn.doc_status)}
                                            </Badge>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex gap-1 justify-center">
                                                <Button size="sm" variant="ghost" onClick={() => handleViewGRN(grn)}>
                                                    <Eye size={14} className="mr-1" /> View
                                                </Button>
                                                {grn.doc_status === 0 && (
                                                    <>
                                                        <Button size="sm" variant="ghost" onClick={() => handleEdit(grn)}>
                                                            <Edit size={14} className="mr-1" /> Edit
                                                        </Button>
                                                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => handleDelete(grn)}>
                                                            <Trash2 size={14} />
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    )
}
