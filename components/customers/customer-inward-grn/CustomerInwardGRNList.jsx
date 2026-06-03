'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, Edit, Search, Truck } from 'lucide-react'
import CustomerInwardGRNCreate from './CustomerInwardGRNCreate'
import CustomerInwardGRNView from './CustomerInwardGRNView'
import { formatDateDisplay } from '@/lib/date-input'

export default function CustomerInwardGRNList() {
    const [grns, setGrns] = useState([])
    const [customers, setCustomers] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [viewingGRN, setViewingGRN] = useState(null)
    const [editingGRN, setEditingGRN] = useState(null)
    const [filters, setFilters] = useState({ customer_id: 'all', search: '' })

    useEffect(() => { fetchGRNs(); fetchCustomers() }, [filters])

    const fetchGRNs = async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/customer-inward-grn')
            const data = await res.json()
            if (data.success) {
                let list = data.data || []
                if (filters.customer_id !== 'all') list = list.filter(g => String(g.customer_id) === filters.customer_id)
                if (filters.search.trim()) {
                    const query = filters.search.trim().toLowerCase()
                    list = list.filter(g =>
                        String(g.grn_number || '').toLowerCase().includes(query) ||
                        String(g.customer_name || '').toLowerCase().includes(query) ||
                        String(g.linked_wo_number || '').toLowerCase().includes(query) ||
                        String(g.vehicle_number || '').toLowerCase().includes(query) ||
                        String(g.driver_name || '').toLowerCase().includes(query)
                    )
                }
                setGrns(list)
            }
        } catch (err) { console.error(err) }
        setLoading(false)
    }

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (err) { console.error(err) }
    }

    const handleView = async (grn) => {
        try {
            const res = await fetch(`/api/customer-inward-grn/${grn.id}`)
            const data = await res.json()
            if (data.success) { setViewingGRN(data.data); setView('view') }
        } catch (err) { console.error(err) }
    }

    const handleEdit = async (grn) => {
        try {
            const res = await fetch(`/api/customer-inward-grn/${grn.id}`)
            const data = await res.json()
            if (data.success) { setEditingGRN(data.data); setView('edit') }
        } catch (err) { console.error(err) }
    }

    const formatDate = d => formatDateDisplay(d)
    const statusColor = s => ({
        Draft: 'bg-yellow-100 text-yellow-800',
        Posted: 'bg-green-100 text-green-800'
    }[s] || 'bg-slate-100 text-slate-600')

    if (view === 'create') return (
        <CustomerInwardGRNCreate onSave={() => { setView('list'); fetchGRNs() }} onCancel={() => setView('list')} />
    )
    if (view === 'edit' && editingGRN) return (
        <CustomerInwardGRNCreate
            editMode={true}
            editingGRN={editingGRN}
            onSave={() => { setView('list'); fetchGRNs() }}
            onCancel={() => setView('list')}
        />
    )
    if (view === 'view' && viewingGRN) return (
        <CustomerInwardGRNView
            grn={viewingGRN}
            onBack={() => { setView('list'); fetchGRNs() }}
            onUpdate={() => { setView('list'); fetchGRNs() }}
            onEdit={g => { setEditingGRN(g); setView('edit') }}
        />
    )

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold">
                        <Truck className="text-green-600" size={24} /> Customer Inward GRN
                    </h1>
                    <p className="text-sm text-muted-foreground">Material received FROM customers (labour job work)</p>
                </div>
                <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Plus size={16} className="mr-2" /> Create Inward GRN
                </Button>
            </div>
            </div>

            {/* Filters */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
                    <Select value={filters.customer_id} onValueChange={v => setFilters({ ...filters, customer_id: v })}>
                        <SelectTrigger><SelectValue placeholder="All Customers" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Customers</SelectItem>
                            {customers.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.customer_name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <div className="relative col-span-2">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <Input
                            value={filters.search}
                            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                            placeholder="Search GRN#, customer, WO, vehicle, driver..."
                            className="pl-9"
                        />
                    </div>
                    <Button variant="outline" onClick={() => setFilters({ customer_id: 'all', search: '' })}>
                        Clear Filters
                    </Button>
                </div>
            </Card>

            {/* Table */}
            <Card className="overflow-hidden rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-4">GRN #</th>
                                <th className="text-left p-4">Date</th>
                                <th className="text-left p-4">Customer</th>
                                <th className="text-left p-4">Driver</th>
                                <th className="text-left p-4">Vehicle</th>
                                <th className="text-left p-4">Linked WO</th>
                                <th className="text-center p-4">Status</th>
                                <th className="text-center p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : grns.length === 0 ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">No inward GRNs found</td></tr>
                            ) : grns.map(grn => (
                                <tr key={grn.id} className="hover:bg-gray-50">
                                    <td className="p-4 font-medium text-green-700">{grn.grn_number}</td>
                                    <td className="p-4">{formatDate(grn.grn_date)}</td>
                                    <td className="p-4">{grn.customer_name}</td>
                                    <td className="p-4">{grn.driver_name || '-'}</td>
                                    <td className="p-4">{grn.vehicle_number || '-'}</td>
                                    <td className="p-4">
                                        {grn.linked_wo_number
                                            ? <span className="text-purple-700 font-medium">{grn.linked_wo_number}</span>
                                            : <span className="text-slate-400">-</span>}
                                    </td>
                                    <td className="p-4 text-center">
                                        <Badge className={statusColor(grn.status)}>{grn.status}</Badge>
                                    </td>
                                    <td className="p-4 text-center">
                                        <div className="flex justify-center gap-2">
                                            <Button variant="ghost" size="sm" onClick={() => handleView(grn)}>
                                                <Eye size={14} />
                                            </Button>
                                            {grn.status === 'Draft' && (
                                                <Button variant="ghost" size="sm" onClick={() => handleEdit(grn)}>
                                                    <Edit size={14} className="text-blue-600" />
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
        </div>
    )
}
