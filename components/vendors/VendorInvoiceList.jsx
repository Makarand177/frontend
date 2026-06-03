'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, FileText } from 'lucide-react'
import VendorInvoiceCreate from './VendorInvoiceCreate'
import VendorInvoiceView from './VendorInvoiceView'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { formatDateDisplay } from '@/lib/date-input'

export default function VendorInvoiceList() {
    const [invoices, setInvoices] = useState([])
    const [vendors, setVendors] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [editingInv, setEditingInv] = useState(null)
    const [viewingInv, setViewingInv] = useState(null)
    const [filters, setFilters] = useState({ vendor_id: 'all', status: 'all', q: '', from_date: '', to_date: '' })

    useEffect(() => { fetchInvoices(); fetchVendors() }, [filters])

    const fetchInvoices = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.vendor_id !== 'all') params.set('vendor_id', filters.vendor_id)
            if (filters.status !== 'all') params.set('status', filters.status)
            if (filters.q) params.set('q', filters.q)
            if (filters.from_date) params.set('from_date', filters.from_date)
            if (filters.to_date) params.set('to_date', filters.to_date)
            const url = params.toString()
                ? `/api/vendor-invoices?${params.toString()}`
                : '/api/vendor-invoices'

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setInvoices(data.data || [])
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

    const handleView = async (inv) => {
        try {
            const res = await fetch(`/api/vendor-invoices/${inv.id}`)
            const data = await res.json()
            if (data.success) { setViewingInv(data.data); setView('view') }
        } catch (error) { console.error('Error:', error) }
    }

    const formatCurrency = (amt) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amt || 0)
    const formatDate = (d) => formatDateDisplay(d)
    const getStatusColor = (s) => ({ Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800', 'Partially Paid': 'bg-blue-100 text-blue-800', 'Fully Paid': 'bg-purple-100 text-purple-800' }[s] || 'bg-slate-100')

    if (view === 'create') return <VendorInvoiceCreate onSave={() => { setView('list'); fetchInvoices() }} onCancel={() => setView('list')} />
    if (view === 'view' && viewingInv) return <VendorInvoiceView invoice={viewingInv} onBack={() => { setView('list'); fetchInvoices() }} />

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                    <div><h1 className="flex items-center gap-2 text-2xl font-semibold"><FileText className="text-blue-600" size={24} /> Vendor Invoices</h1><p className="text-sm text-muted-foreground">Invoices from vendors for job work</p></div>
                    <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> Record Invoice</Button>
                </div>
            </div>

            {/* Filters (Auto-apply) */}
            <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-slate-900">Filters (Auto-apply)</h3>
                    <Button onClick={() => setFilters({ vendor_id: 'all', status: 'all', q: '', from_date: '', to_date: '' })} size="sm" variant="outline">Clear All</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <div>
                        <Input placeholder="Search Invoice#..." value={filters.q || ''} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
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
                                <SelectItem value="Partially Paid">Partially Paid</SelectItem>
                                <SelectItem value="Fully Paid">Fully Paid</SelectItem>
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
                        <thead className="bg-gray-50"><tr><th className="text-left p-4 whitespace-nowrap">Invoice #</th><th className="text-left p-4 whitespace-nowrap">Vendor Invoice</th><th className="text-left p-4">Linked POs</th><th className="text-left p-4">Date</th><th className="text-left p-4">Vendor</th><th className="text-right p-4">Total</th><th className="text-right p-4">Balance</th><th className="text-center p-4">Status</th><th className="text-center p-4">Actions</th></tr></thead>
                        <tbody className="divide-y">
                            {loading ? <tr><td colSpan={9} className="p-8 text-center text-slate-500">Loading...</td></tr> :
                                invoices.length === 0 ? <tr><td colSpan={9} className="p-8 text-center text-slate-500">No invoices found</td></tr> :
                                    invoices.map(inv => (
                                        <tr key={inv.id} className="hover:bg-gray-50">
                                            <td className="p-4 font-medium text-indigo-600 whitespace-nowrap">{inv.invoice_number}</td>
                                            <td className="p-4 whitespace-nowrap">{inv.vendor_invoice_no || '-'}</td>
                                            <td className="p-4 font-mono text-sm whitespace-nowrap">{inv.linked_pos || '-'}</td>
                                            <td className="p-4">{formatDate(inv.invoice_date)}</td>
                                            <td className="p-4">{inv.vendor_name}</td>
                                            <td className="p-4 text-right font-semibold">{formatCurrency(inv.grand_total)}</td>
                                            <td className="p-4 text-right text-orange-600">{formatCurrency(inv.balance_due)}</td>
                                            <td className="p-4 text-center"><Badge className={getStatusColor(inv.status)}>{inv.status}</Badge></td>
                                            <td className="p-4 text-center"><Button variant="ghost" size="sm" onClick={() => handleView(inv)}><Eye size={14} /></Button></td>
                                        </tr>
                                    ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    )
}
