'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, Edit, Download } from 'lucide-react'
import VendorInwardGRNCreate from './VendorInwardGRNCreate'
import VendorInwardGRNView from './VendorInwardGRNView'
import { formatDateDisplay } from '@/lib/date-input'

export default function VendorInwardGRNList() {
    const [grns, setGrns] = useState([])
    const [vendors, setVendors] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [viewingGRN, setViewingGRN] = useState(null)
    const [editingGRN, setEditingGRN] = useState(null)
    const [filters, setFilters] = useState({ vendor_id: 'all', status: 'all' })

    useEffect(() => { fetchGRNs(); fetchVendors() }, [filters])

    const fetchGRNs = async () => {
        setLoading(true)
        try {
            let url = '/api/vendor-inward-grn'
            if (filters.vendor_id !== 'all') url += `&vendor_id=${filters.vendor_id}`
            if (filters.status !== 'all') url += `&status=${filters.status}`
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setGrns(data.data || [])
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    const fetchVendors = async () => {
        try {
            const res = await fetch('/api/vendors')
            const data = await res.json()
            if (data.success) setVendors(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const handleView = async (grn) => {
        try {
            const res = await fetch(`/api/vendor-inward-grn/${grn.id}`)
            const data = await res.json()
            if (data.success) { setViewingGRN(data.data); setView('view') }
        } catch (error) { console.error('Error:', error) }
    }

    const handleEdit = async (grn) => {
        try {
            const res = await fetch(`/api/vendor-inward-grn/${grn.id}`)
            const data = await res.json()
            if (data.success) { setEditingGRN(data.data); setView('edit') }
        } catch (error) { console.error('Error:', error) }
    }

    const formatDate = (d) => formatDateDisplay(d)
    const getStatusColor = (s) => ({ Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800' }[s] || 'bg-slate-100')

    if (view === 'create') return <VendorInwardGRNCreate onSave={() => { setView('list'); fetchGRNs() }} onCancel={() => setView('list')} />
    if (view === 'edit' && editingGRN) return <VendorInwardGRNCreate editMode={true} editingGRN={editingGRN} onSave={() => { setView('list'); fetchGRNs() }} onCancel={() => setView('list')} />
    if (view === 'view' && viewingGRN) return <VendorInwardGRNView grn={viewingGRN} onBack={() => { setView('list'); fetchGRNs() }} onEdit={() => handleEdit(viewingGRN)} />

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                    <div><h1 className="flex items-center gap-2 text-2xl font-semibold"><Download className="text-blue-600" size={24} /> Vendor Inward GRN</h1><p className="text-sm text-muted-foreground">Materials received from vendors, either after job work or directly on vendor-owned material POs</p></div>
                    <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> Create Inward GRN</Button>
                </div>
            </div>
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <div className="grid grid-cols-4 gap-4">
                    <Select value={filters.vendor_id} onValueChange={(v) => setFilters({ ...filters, vendor_id: v })}><SelectTrigger><SelectValue placeholder="All Vendors" /></SelectTrigger><SelectContent><SelectItem value="all">All Vendors</SelectItem>{vendors.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.vendor_name}</SelectItem>)}</SelectContent></Select>
                    <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}><SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger><SelectContent><SelectItem value="all">All Status</SelectItem><SelectItem value="Draft">Draft</SelectItem><SelectItem value="Posted">Posted</SelectItem><SelectItem value="Cancelled">Cancelled</SelectItem></SelectContent></Select>
                    <Button variant="outline" onClick={() => setFilters({ vendor_id: 'all', status: 'all' })}>Clear</Button>
                </div>
            </Card>
            <Card className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50"><tr><th className="text-left p-4">GRN #</th><th className="text-left p-4">Date</th><th className="text-left p-4">Vendor</th><th className="text-left p-4">Challan #</th><th className="text-left p-4">E-Way Bill</th><th className="text-center p-4">Status</th><th className="text-center p-4">Actions</th></tr></thead>
                        <tbody className="divide-y">
                            {loading ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">Loading...</td></tr> :
                                grns.length === 0 ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">No inward GRNs found</td></tr> :
                                    grns.map(grn => (
                                        <tr key={grn.id} className="hover:bg-gray-50">
                                            <td className="p-4 font-medium text-green-600">{grn.grn_number}</td>
                                            <td className="p-4">{formatDate(grn.grn_date)}</td>
                                            <td className="p-4">{grn.vendor_name}</td>
                                            <td className="p-4">{grn.challan_number || '-'}</td>
                                            <td className="p-4">{grn.eway_bill_number || '-'}</td>
                                            <td className="p-4 text-center"><Badge className={getStatusColor(grn.status)}>{grn.status}</Badge></td>
                                            <td className="p-4 text-center">
                                                <div className="flex justify-center gap-1">
                                                    <Button variant="ghost" size="sm" onClick={() => handleView(grn)}><Eye size={14} /></Button>
                                                    {grn.doc_status === 0 && <Button variant="ghost" size="sm" onClick={() => handleEdit(grn)}><Edit size={14} /></Button>}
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
