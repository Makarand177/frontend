'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, CreditCard } from 'lucide-react'
import MachineVendorPaymentCreate from './MachineVendorPaymentCreate'
import MachineVendorPaymentView from './MachineVendorPaymentView'
import { formatDateDisplay } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

const API = ''
const formatINR = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v || 0)
const formatDate = (d) => formatDateDisplay(d)

export default function MachineVendorPaymentList() {
    const [payments, setPayments] = useState([])
    const [vendors, setVendors] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [viewingPayment, setViewingPayment] = useState(null)
    const [filters, setFilters] = useState({ vendor_id: 'all', status: 'all' })

    useEffect(() => { fetchPayments(); fetchVendors() }, [filters])

    const fetchPayments = async () => {
        setLoading(true)
        try {
            let url = `${API}/api/machine-vendor-payments`
            if (filters.vendor_id !== 'all') url += `&vendor_id=${filters.vendor_id}`
            if (filters.status !== 'all') url += `&status=${filters.status}`
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setPayments(data.data || [])
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    const fetchVendors = async () => {
        try {
            const res = await fetch(`${API}/api/machine-vendors`)
            const data = await res.json()
            if (data.success) setVendors(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const handleView = async (pmt) => {
        try {
            const res = await fetch(`${API}/api/machine-vendor-payments/${pmt.id}`)
            const data = await res.json()
            if (data.success) { setViewingPayment(data.data); setView('view') }
            else toast.error(data.error)
        } catch (error) { console.error('Error:', error) }
    }

    const statusColor = (s) => s === 'Cancelled' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'

    if (view === 'create') return <MachineVendorPaymentCreate vendors={vendors} onSave={() => { setView('list'); fetchPayments() }} onCancel={() => setView('list')} />
    if (view === 'view' && viewingPayment) return <MachineVendorPaymentView payment={viewingPayment} onBack={() => { setView('list'); fetchPayments() }} />

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <p className="text-sm text-muted-foreground">Machine Management</p>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
                        <CreditCard className="text-blue-600" size={24} /> MV Outward Payments
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">Record outward payments to machine vendors.</p>
                </div>
                <Button onClick={() => setView('create')} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                    <Plus size={16} className="mr-2" /> Record Payment
                </Button>
            </div>
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
                    <Select value={filters.vendor_id} onValueChange={v => setFilters(f => ({ ...f, vendor_id: v }))}>
                        <SelectTrigger><SelectValue placeholder="All Vendors" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Vendors</SelectItem>
                            {vendors.map(v => <SelectItem key={v.id} value={String(v.id)}>{v.vendor_name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Select value={filters.status} onValueChange={v => setFilters(f => ({ ...f, status: v }))}>
                        <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="Posted">Posted</SelectItem>
                            <SelectItem value="Cancelled">Cancelled</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button variant="outline" onClick={() => setFilters({ vendor_id: 'all', status: 'all' })}>Clear</Button>
                </div>
            </Card>

            <Card className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-4">Payment #</th>
                                <th className="text-left p-4">Date</th>
                                <th className="text-left p-4">Vendor</th>
                                <th className="text-left p-4">Method</th>
                                <th className="text-right p-4">Total</th>
                                <th className="text-right p-4">Allocated</th>

                                <th className="text-center p-4">Status</th>
                                <th className="text-center p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : payments.length === 0 ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">No payments found</td></tr>
                            ) : payments.map(pmt => (
                                <tr key={pmt.id} className="border-b hover:bg-gray-50">
                                    <td className="p-4 font-medium text-blue-600">{pmt.payment_number}</td>
                                    <td className="p-4">{formatDate(pmt.payment_date)}</td>
                                    <td className="p-4">{pmt.vendor_name}</td>
                                    <td className="p-4">{pmt.payment_method || '-'}</td>
                                    <td className="p-4 text-right font-semibold">{formatINR(pmt.total_amount)}</td>
                                    <td className="p-4 text-right text-green-600">{formatINR(pmt.allocated_amount)}</td>

                                    <td className="p-4 text-center"><Badge className={statusColor(pmt.status)}>{pmt.status}</Badge></td>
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
