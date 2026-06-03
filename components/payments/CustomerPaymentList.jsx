'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { Plus, RefreshCw, Eye, ArrowLeft } from 'lucide-react'
import CustomerPaymentCreate from './CustomerPaymentCreate'
import { formatDateDisplay } from '@/lib/date-input'

export default function CustomerPaymentList() {
    const [payments, setPayments] = useState([])
    const [customers, setCustomers] = useState([])
    const [showCreate, setShowCreate] = useState(false)
    const [viewingPayment, setViewingPayment] = useState(null)
    const [loading, setLoading] = useState(false)
    const [filters, setFilters] = useState({
        search: '',
        customer_id: 'all',
        status: 'all',
        from_date: '',
        to_date: ''
    })

    useEffect(() => {
        fetchPayments()
        fetchCustomers()
        checkUrlParams()

        // Listen for hash changes to handle deep links
        const handleHashChange = () => {
            checkUrlParams()
        }
        window.addEventListener('hashchange', handleHashChange)
        return () => window.removeEventListener('hashchange', handleHashChange)
    }, [])

    useEffect(() => {
        fetchPayments()
    }, [filters])

    const checkUrlParams = async () => {
        const hash = window.location.hash
        const params = new URLSearchParams(hash.split('?')[1])
        const viewId = params.get('view')
        if (viewId) {
            // Fetch and display the specific payment
            try {
                const res = await fetch(`/api/customer-payments/${viewId}`)
                const data = await res.json()
                if (data.success) {
                    setViewingPayment(data.data)
                }
            } catch (error) {
                console.error('Error fetching payment:', error)
            }
            // Clear the view param from URL
            window.history.replaceState(null, '', '#customer-payments')
        }
    }

    const fetchPayments = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.customer_id !== 'all') {
                params.set('customer_id', filters.customer_id)
            }
            if (filters.status !== 'all') {
                params.set('status', filters.status)
            }
            if (filters.from_date) {
                params.set('from_date', filters.from_date)
            }
            if (filters.to_date) {
                params.set('to_date', filters.to_date)
            }
            if (filters.search) {
                params.set('search', filters.search)
            }
            const queryString = params.toString()
            const url = queryString ? `/api/customer-payments?${queryString}` : '/api/customer-payments'
            const res = await fetch(url)
            const data = await res.json()
            if (data.success) {
                setPayments(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching payments:', error)
        }
        setLoading(false)
    }

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (error) {
            console.error('Error fetching customers:', error)
        }
    }

    const handleSave = () => {
        setShowCreate(false)
        setViewingPayment(null)
        fetchPayments()
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const getStatusLabel = (status) => {
        switch (status) {
            case 'fully_allocated': return 'Fully Allocated'
            case 'partially_allocated': return 'Partially Allocated'
            case 'recorded': return 'Recorded'
            case 'cancelled': return 'Cancelled'
            default: return status
        }
    }

    const getStatusColor = (status) => {
        switch (status) {
            case 'fully_allocated': return 'bg-green-100 text-green-800'
            case 'partially_allocated': return 'bg-orange-100 text-orange-800'
            case 'recorded': return 'bg-blue-100 text-blue-800'
            case 'cancelled': return 'bg-red-100 text-red-800'
            default: return 'bg-gray-100 text-gray-800'
        }
    }



    if (showCreate) {
        return (
            <CustomerPaymentCreate
                onSave={handleSave}
                onCancel={() => {
                    setShowCreate(false)
                }}
            />
        )
    }

    if (viewingPayment) {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" onClick={() => setViewingPayment(null)}>
                            <ArrowLeft size={16} className="mr-2" /> Back
                        </Button>
                        <h1 className="text-2xl font-bold">Payment {viewingPayment.payment_number}</h1>
                        <Badge className={getStatusColor(viewingPayment.status)}>{getStatusLabel(viewingPayment.status)}</Badge>
                    </div>
                </div>

                <Card className="p-6">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <div>
                            <label className="text-sm text-slate-500">Customer</label>
                            <p className="font-semibold">{viewingPayment.customer_name}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Payment Date</label>
                            <p className="font-semibold">{formatDateDisplay(viewingPayment.payment_date)}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Payment Mode</label>
                            <p className="font-semibold">{viewingPayment.payment_mode}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Reference</label>
                            <p className="font-semibold">{viewingPayment.payment_reference || '-'}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">New Payment</label>
                            <p className="font-semibold text-green-600">{formatCurrency(viewingPayment.new_payment_amount)}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Total Allocated</label>
                            <p className="font-semibold">{formatCurrency(viewingPayment.total_allocated)}</p>
                        </div>
                    </div>
                    {viewingPayment.notes && (
                        <div className="mt-4 p-3 bg-slate-50 rounded">
                            <label className="text-sm text-slate-500">Notes</label>
                            <p>{viewingPayment.notes}</p>
                        </div>
                    )}
                    {viewingPayment.status === 'cancelled' && viewingPayment.cancel_reason && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded">
                            <label className="text-sm font-medium text-red-700">Cancel Reason</label>
                            <p className="text-red-800 mt-1">{viewingPayment.cancel_reason}</p>
                            {viewingPayment.cancelled_at && (
                                <p className="text-xs text-red-500 mt-2">
                                    Cancelled on: {new Date(viewingPayment.cancelled_at).toLocaleString()}
                                </p>
                            )}
                        </div>
                    )}
                </Card>

                {viewingPayment.allocations && viewingPayment.allocations.length > 0 && (
                    <Card className="p-6">
                        <h3 className="font-semibold mb-4">Invoices Allocated</h3>
                        <table className="w-full">
                            <thead className="bg-slate-100">
                                <tr>
                                    <th className="text-left p-3">Invoice Number</th>
                                    <th className="text-right p-3">Invoice Amount</th>
                                    <th className="text-right p-3">Allocated Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {viewingPayment.allocations.map(alloc => (
                                    <tr key={alloc.id} className="border-b">
                                        <td className="p-3 font-mono">{alloc.invoice_number}</td>
                                        <td className="p-3 text-right">{formatCurrency(alloc.invoice_amount)}</td>
                                        <td className="p-3 text-right font-semibold text-green-600">{formatCurrency(alloc.allocated_amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Customer Inward Payments</h1>
                    <p className="text-slate-500 mt-1">Track payments received from customers</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchPayments} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={() => setShowCreate(true)}>
                        <Plus size={16} className="mr-2" />
                        Record Payment
                    </Button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-lg border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-700">Filters (Auto-apply)</span>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFilters({ search: '', customer_id: 'all', status: 'all', from_date: '', to_date: '' })}
                    >
                        Clear All
                    </Button>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    {/* Search */}
                    <div className="w-52">
                        <Input
                            placeholder="Search Payment#, Invoice#, WO..."
                            value={filters.search}
                            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        />
                    </div>
                    {/* Customer */}
                    <div className="w-64">
                        <SearchablePicker
                            items={customers}
                            value={filters.customer_id === 'all' ? '' : filters.customer_id}
                            placeholder="All Customers"
                            searchPlaceholder="Search customers"
                            onSelect={(value) => setFilters({ ...filters, customer_id: value || 'all' })}
                            getLabel={(item) => item.customer_name}
                            getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                            getSubtext={(item) => item.customer_code || ''}
                            allowClear
                            clearLabel="Show all customers"
                        />
                    </div>
                    {/* Status */}
                    <div className="w-44">
                        <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                            <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="recorded">Recorded</SelectItem>
                                <SelectItem value="partially_allocated">Partially Allocated</SelectItem>
                                <SelectItem value="fully_allocated">Fully Allocated</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {/* Date Range */}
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

            {/* Payment List */}
            {loading ? (
                <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading payments...</p>
                </div>
            ) : payments.length === 0 ? (
                <Card className="p-8 text-center">
                    <p className="text-slate-500 mb-4">No payments recorded yet.</p>
                    <Button onClick={() => setShowCreate(true)}>
                        <Plus size={16} className="mr-2" />
                        Record First Payment
                    </Button>
                </Card>
            ) : (
                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-100 border-b">
                                <tr>
                                    <th className="text-left p-4">Payment No.</th>
                                    <th className="text-left p-4">Date</th>
                                    <th className="text-left p-4">Customer</th>
                                    <th className="text-left p-4">Mode</th>
                                    <th className="text-right p-4">Amount</th>
                                    <th className="text-right p-4">Allocated</th>
                                    <th className="text-center p-4">Status</th>
                                    <th className="text-center p-4">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.map(payment => (
                                    <tr key={payment.id} className="border-b hover:bg-slate-50">
                                        <td className="p-4">
                                            <span className="font-mono font-semibold text-blue-600">{payment.payment_number}</span>
                                        </td>
                                        <td className="p-4 text-sm">{formatDateDisplay(payment.payment_date)}</td>
                                        <td className="p-4">{payment.customer_name}</td>
                                        <td className="p-4">{payment.payment_mode}</td>
                                        <td className="p-4 text-right font-semibold">{formatCurrency(payment.total_payment_amount)}</td>
                                        <td className="p-4 text-right text-green-600">{formatCurrency(payment.total_allocated)}</td>
                                        <td className="p-4 text-center">
                                            <Badge className={getStatusColor(payment.status)}>{getStatusLabel(payment.status)}</Badge>
                                        </td>
                                        <td className="p-4 text-center">
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={async () => {
                                                    const res = await fetch(`/api/customer-payments/${payment.id}`)
                                                    const data = await res.json()
                                                    if (data.success) setViewingPayment(data.data)
                                                }}
                                            >
                                                <Eye size={14} className="mr-1" /> View
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
        </div>
    )
}
