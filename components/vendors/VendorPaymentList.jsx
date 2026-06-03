'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { Plus, Eye, CreditCard } from 'lucide-react'
import VendorPaymentCreate from './VendorPaymentCreate'
import VendorPaymentView from './VendorPaymentView'
import { formatDateDisplay } from '@/lib/date-input'

export default function VendorPaymentList() {
    const [payments, setPayments] = useState([])
    const [vendors, setVendors] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [viewingPayment, setViewingPayment] = useState(null)
    const [filters, setFilters] = useState({ vendor_id: 'all', status: 'all' })

    useEffect(() => {
        fetchPayments()
        fetchVendors()
        checkUrlParams()

        const handleHashChange = () => {
            checkUrlParams()
        }
        window.addEventListener('hashchange', handleHashChange)
        return () => window.removeEventListener('hashchange', handleHashChange)
    }, [filters])

    const checkUrlParams = async () => {
        const hash = window.location.hash
        const params = new URLSearchParams(hash.split('?')[1])
        const viewId = params.get('view')
        if (!viewId) return

        try {
            const res = await fetch(`/api/vendor-payments/${viewId}`)
            const data = await res.json()
            if (data.success) {
                setViewingPayment(data.data)
                setView('view')
            }
        } catch (error) {
            console.error('Error fetching payment:', error)
        }

        window.history.replaceState(null, '', '#vendor-payments')
    }

    const fetchPayments = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.vendor_id !== 'all') params.set('vendor_id', filters.vendor_id)
            if (filters.status !== 'all') params.set('status', filters.status)
            const url = params.toString()
                ? `/api/vendor-payments?${params.toString()}`
                : '/api/vendor-payments'
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setPayments(data.data || [])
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

    const handleView = async (pmt) => {
        try {
            const res = await fetch(`/api/vendor-payments/${pmt.id}`)
            const data = await res.json()
            if (data.success) { setViewingPayment(data.data); setView('view') }
        } catch (error) { console.error('Error:', error) }
    }

    const formatCurrency = (amt) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amt || 0)
    const formatDate = (d) => formatDateDisplay(d)
    const getStatusColor = (s) => ({ Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800' }[s] || 'bg-slate-100')

    if (view === 'create') return <VendorPaymentCreate onSave={() => { setView('list'); fetchPayments() }} onCancel={() => setView('list')} />
    if (view === 'view' && viewingPayment) return <VendorPaymentView payment={viewingPayment} onBack={() => { setView('list'); fetchPayments() }} />

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                    <div><h1 className="flex items-center gap-2 text-2xl font-semibold"><CreditCard className="text-blue-600" size={24} /> Vendor Outward Payments</h1><p className="text-sm text-muted-foreground">Payments made to vendors</p></div>
                    <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> Record Payment</Button>
                </div>
            </div>
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <div className="grid grid-cols-4 gap-4">
                    <SearchablePicker items={vendors} value={filters.vendor_id === 'all' ? '' : filters.vendor_id} placeholder="All Vendors" searchPlaceholder="Search vendors" onSelect={(value) => setFilters({ ...filters, vendor_id: value || 'all' })} getLabel={(item) => item.vendor_name} getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''}`} getSubtext={(item) => item.vendor_code || ''} allowClear clearLabel="Show all vendors" />
                    <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}><SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger><SelectContent><SelectItem value="all">All Status</SelectItem><SelectItem value="Posted">Posted</SelectItem><SelectItem value="Cancelled">Cancelled</SelectItem></SelectContent></Select>
                    <Button variant="outline" onClick={() => setFilters({ vendor_id: 'all', status: 'all' })}>Clear</Button>
                </div>
            </Card>
            <Card className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50"><tr><th className="text-left p-4">Payment #</th><th className="text-left p-4">Date</th><th className="text-left p-4">Vendor</th><th className="text-left p-4">Method</th><th className="text-right p-4">Total</th><th className="text-right p-4">Allocated</th><th className="text-center p-4">Status</th><th className="text-center p-4">Actions</th></tr></thead>
                        <tbody className="divide-y">
                            {loading ? <tr><td colSpan={8} className="p-8 text-center text-slate-500">Loading...</td></tr> :
                                payments.length === 0 ? <tr><td colSpan={8} className="p-8 text-center text-slate-500">No payments found</td></tr> :
                                    payments.map(pmt => (
                                        <tr key={pmt.id} className="hover:bg-gray-50">
                                            <td className="p-4 font-medium text-purple-600">{pmt.payment_number}</td>
                                            <td className="p-4">{formatDate(pmt.payment_date)}</td>
                                            <td className="p-4">{pmt.vendor_name}</td>
                                            <td className="p-4">{pmt.payment_method || '-'}</td>
                                            <td className="p-4 text-right font-semibold">{formatCurrency(pmt.total_amount)}</td>
                                            <td className="p-4 text-right text-green-600">{formatCurrency(pmt.allocated_amount)}</td>

                                            <td className="p-4 text-center"><Badge className={getStatusColor(pmt.status)}>{pmt.status}</Badge></td>
                                            <td className="p-4 text-center"><Button variant="ghost" size="sm" onClick={() => handleView(pmt)}><Eye size={14} /></Button></td>
                                        </tr>
                                    ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    )
}
