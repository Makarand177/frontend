'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, Edit, Truck, Search, X } from 'lucide-react'
import CustomerOutwardGRNCreate from './CustomerOutwardGRNCreate'
import CustomerOutwardGRNView from './CustomerOutwardGRNView'
import { formatDateDisplay } from '@/lib/date-input'

export default function CustomerOutwardGRNList() {
    const [grns, setGrns] = useState([])
    const [customers, setCustomers] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [viewingGRN, setViewingGRN] = useState(null)
    const [editingGRN, setEditingGRN] = useState(null)
    const [filters, setFilters] = useState({ customer_id: 'all', status: 'all', search: '' })

    useEffect(() => { fetchGRNs(); fetchCustomers() }, [filters.customer_id, filters.status])

    const fetchGRNs = async (overrideSearch) => {
        setLoading(true)
        try {
            const search = overrideSearch !== undefined ? overrideSearch : filters.search
            const params = new URLSearchParams()
            if (search) params.set('search', search)
            const url = `/api/customer-outward-grn${params.toString() ? `?${params.toString()}` : ''}`

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) {
                let filtered = data.data || []
                if (filters.customer_id !== 'all') filtered = filtered.filter(g => String(g.customer_id) === filters.customer_id)
                if (filters.status !== 'all') filtered = filtered.filter(g => g.status === filters.status)
                setGrns(filtered)
            }
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const handleView = async (grn) => {
        try {
            const res = await fetch(`/api/customer-outward-grn/${grn.id}`)
            const data = await res.json()
            if (data.success) { setViewingGRN(data.data); setView('view') }
        } catch (error) { console.error('Error:', error) }
    }

    const handleEdit = async (grn) => {
        try {
            const res = await fetch(`/api/customer-outward-grn/${grn.id}`)
            const data = await res.json()
            if (data.success) { setEditingGRN(data.data); setView('edit') }
        } catch (error) { console.error('Error:', error) }
    }

    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter') fetchGRNs()
    }
    const clearSearch = () => {
        setFilters(f => ({ ...f, search: '' }))
        fetchGRNs('')
    }

    const formatDate = (d) => formatDateDisplay(d)
    const getStatusColor = (s) => ({
        Draft: 'bg-yellow-100 text-yellow-800',
        Posted: 'bg-green-100 text-green-800',
        Cancelled: 'bg-red-100 text-red-800'
    }[s] || 'bg-slate-100')

    if (view === 'create') return <CustomerOutwardGRNCreate onSave={() => { setView('list'); fetchGRNs() }} onCancel={() => setView('list')} />
    if (view === 'edit' && editingGRN) return <CustomerOutwardGRNCreate editMode={true} editingGRN={editingGRN} onSave={() => { setView('list'); fetchGRNs() }} onCancel={() => setView('list')} />
    if (view === 'view' && viewingGRN) return <CustomerOutwardGRNView grn={viewingGRN} onBack={() => { setView('list'); fetchGRNs() }} onUpdate={() => { setView('list'); fetchGRNs() }} onEdit={(g) => { setEditingGRN(g); setView('edit') }} />

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold"><Truck className="text-blue-600" size={24} /> Customer Outward GRN</h1>
                    <p className="text-sm text-muted-foreground">Delivery Challans sent TO customers</p>
                </div>
                <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> Create Delivery Challan</Button>
            </div>
            </div>

            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-4 md:items-end">
                    {/* Customer filter */}
                    <Select value={filters.customer_id} onValueChange={(v) => setFilters({ ...filters, customer_id: v })}>
                        <SelectTrigger><SelectValue placeholder="All Customers" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Customers</SelectItem>
                            {customers.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.customer_name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    {/* Status filter */}
                    <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                        <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="Draft">Draft</SelectItem>
                            <SelectItem value="Posted">Posted</SelectItem>
                            <SelectItem value="Cancelled">Cancelled</SelectItem>
                        </SelectContent>
                    </Select>
                    {/* Search bar */}
                    <div className="relative flex gap-2 col-span-1">
                        <div className="relative flex-1">
                            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <Input
                                value={filters.search}
                                onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                                onKeyDown={handleSearchKeyDown}
                                placeholder="Challan#, WO#, Customer..."
                                className="pl-8 pr-7"
                            />
                            {filters.search && (
                                <button onClick={clearSearch} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                        <Button variant="outline" onClick={() => fetchGRNs()}><Search size={14} /></Button>
                    </div>
                    <Button variant="outline" onClick={() => { setFilters({ customer_id: 'all', status: 'all', search: '' }); fetchGRNs('') }}>Clear All</Button>
                </div>
            </Card>

            <Card className="overflow-hidden rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-4">Challan #</th>
                                <th className="text-left p-4">Date</th>
                                <th className="text-left p-4">Customer</th>
                                <th className="text-left p-4">Work Order(s)</th>
                                <th className="text-left p-4">Vehicle</th>
                                <th className="text-center p-4">Status</th>
                                <th className="text-center p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading
                                ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">Loading...</td></tr>
                                : grns.length === 0
                                    ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">No outward challans found</td></tr>
                                    : grns.map(grn => (
                                        <tr key={grn.id} className="hover:bg-gray-50">
                                            <td className="p-4 font-medium text-blue-600">{grn.challan_number}</td>
                                            <td className="p-4">{formatDate(grn.challan_date)}</td>
                                            <td className="p-4">{grn.customer_name}</td>
                                            <td className="p-4">
                                                {grn.work_orders
                                                    ? grn.work_orders.split(', ').map(wo => (
                                                        <span key={wo} className="inline-block mr-1 mb-0.5 px-1.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded">{wo}</span>
                                                    ))
                                                    : <span className="text-slate-400 text-sm">-</span>
                                                }
                                            </td>
                                            <td className="p-4">{grn.vehicle_number || '-'}</td>
                                            <td className="p-4 text-center"><Badge className={getStatusColor(grn.status)}>{grn.status}</Badge></td>
                                            <td className="p-4 text-center">
                                                <div className="flex justify-center gap-2">
                                                    <Button variant="ghost" size="sm" onClick={() => handleView(grn)}><Eye size={14} /></Button>
                                                    {grn.status === 'Draft' && <Button variant="ghost" size="sm" onClick={() => handleEdit(grn)}><Edit size={14} className="text-blue-600" /></Button>}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                            }
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    )
}
