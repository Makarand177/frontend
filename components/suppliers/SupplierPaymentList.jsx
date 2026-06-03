'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, Edit, Trash2, Search, CreditCard, ArrowUpRight } from 'lucide-react'
import SupplierPaymentCreate from './SupplierPaymentCreate'
import SupplierPaymentView from './SupplierPaymentView'
import { formatDateDisplay } from '@/lib/date-input'

export default function SupplierPaymentList() {
    const [payments, setPayments] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list')
    const [editingPayment, setEditingPayment] = useState(null)
    const [viewingPayment, setViewingPayment] = useState(null)

    const [filters, setFilters] = useState({
        supplier_id: 'all',
        status: 'all',
        from_date: '',
        to_date: ''
    })

    useEffect(() => {
        fetchPayments()
        fetchSuppliers()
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
            const res = await fetch(`/api/supplier-payments/${viewId}`)
            const data = await res.json()
            if (data.success) {
                setViewingPayment(data.data)
                setView('view')
            }
        } catch (error) {
            console.error('Error fetching payment:', error)
        }

        window.history.replaceState(null, '', '#supplier-payments')
    }

    const fetchPayments = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.supplier_id !== 'all') params.set('supplier_id', filters.supplier_id)
            if (filters.status !== 'all') params.set('status', filters.status)
            if (filters.from_date) params.set('from_date', filters.from_date)
            if (filters.to_date) params.set('to_date', filters.to_date)
            const url = params.toString()
                ? `/api/supplier-payments?${params.toString()}`
                : '/api/supplier-payments'

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setPayments(data.data || [])
        } catch (error) {
            console.error('Error fetching payments:', error)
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

    const handleDelete = async (id) => {
        if (!(await confirm({
            title: 'Delete Supplier Payment?',
            message: 'Delete this payment?',
            danger: true,
            confirmText: 'Delete',
            cancelText: 'Keep'
        }))) return
        try {
            const res = await fetch(`/api/supplier-payments/${id}`, {
                method: 'DELETE'
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Payment deleted')
                fetchPayments()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error deleting payment:', error)
            toast.error(error.message || 'Error deleting payment')
        }
    }

    const handleView = async (payment) => {
        try {
            const res = await fetch(`/api/supplier-payments/${payment.id}`)
            const data = await res.json()
            if (data.success) {
                setViewingPayment(data.data)
                setView('view')
            }
        } catch (error) {
            console.error('Error fetching payment:', error)
        }
    }

    const handleEdit = async (payment) => {
        try {
            const res = await fetch(`/api/supplier-payments/${payment.id}`)
            const data = await res.json()
            if (data.success) {
                setEditingPayment(data.data)
                setView('edit')
            }
        } catch (error) {
            console.error('Error fetching payment:', error)
        }
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const formatDate = (dateStr) => formatDateDisplay(dateStr)

    const getStatusColor = (status) => {
        switch (status) {
            case 'Posted': return 'bg-green-100 text-green-800'
            case 'Draft': return 'bg-yellow-100 text-yellow-800'
            case 'Cancelled': return 'bg-red-100 text-red-800'
            default: return 'bg-slate-100 text-slate-800'
        }
    }

    if (view === 'create') {
        return <SupplierPaymentCreate
            onSave={() => { setView('list'); fetchPayments(); }}
            onCancel={() => setView('list')}
        />
    }

    if (view === 'edit' && editingPayment) {
        return <SupplierPaymentCreate
            editMode={true}
            editingPayment={editingPayment}
            onSave={() => { setView('list'); fetchPayments(); }}
            onCancel={() => setView('list')}
        />
    }

    if (view === 'view' && viewingPayment) {
        return <SupplierPaymentView
            payment={viewingPayment}
            onBack={() => { setView('list'); fetchPayments(); }}
            onEdit={() => handleEdit(viewingPayment)}
        />
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
                        <ArrowUpRight className="text-red-600" size={24} />
                        Supplier Outward Payments
                    </h1>
                    <p className="text-sm text-muted-foreground">Payments made to suppliers</p>
                </div>
                <Button onClick={() => setView('create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Plus size={16} className="mr-2" /> Record Payment
                </Button>
            </div>
            </div>

            {/* Filters */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="grid grid-cols-5 gap-4">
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
                    <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                        <SelectTrigger>
                            <SelectValue placeholder="All Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="Draft">Draft</SelectItem>
                            <SelectItem value="Posted">Posted</SelectItem>
                            <SelectItem value="Cancelled">Cancelled</SelectItem>
                        </SelectContent>
                    </Select>
                    <Input
                        type="date"
                        placeholder="From Date"
                        value={filters.from_date}
                        onChange={(e) => setFilters({ ...filters, from_date: e.target.value })}
                    />
                    <Input
                        type="date"
                        placeholder="To Date"
                        value={filters.to_date}
                        onChange={(e) => setFilters({ ...filters, to_date: e.target.value })}
                    />
                    <Button variant="outline" onClick={() => setFilters({ supplier_id: 'all', status: 'all', from_date: '', to_date: '' })}>
                        Clear
                    </Button>
                </div>
            </Card>

            {/* Payments Table */}
            <Card className="overflow-hidden rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-4 font-semibold">Payment #</th>
                                <th className="text-left p-4 font-semibold">Date</th>
                                <th className="text-left p-4 font-semibold">Supplier</th>
                                <th className="text-left p-4 font-semibold">Method</th>
                                <th className="text-right p-4 font-semibold">Amount</th>
                                <th className="text-right p-4 font-semibold">Allocated</th>

                                <th className="text-center p-4 font-semibold">Status</th>
                                <th className="text-center p-4 font-semibold">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : payments.length === 0 ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">No payments found</td></tr>
                            ) : (
                                payments.map(payment => (
                                    <tr key={payment.id} className="hover:bg-gray-50">
                                        <td className="p-4 font-medium text-blue-600">{payment.payment_number}</td>
                                        <td className="p-4">{formatDate(payment.payment_date)}</td>
                                        <td className="p-4">{payment.supplier_name}</td>
                                        <td className="p-4">
                                            <Badge className="bg-slate-100 text-slate-700">{payment.payment_method || '-'}</Badge>
                                        </td>
                                        <td className="p-4 text-right font-semibold">{formatCurrency(payment.total_amount)}</td>
                                        <td className="p-4 text-right text-green-600">{formatCurrency(payment.allocated_amount)}</td>

                                        <td className="p-4 text-center">
                                            <Badge className={getStatusColor(payment.status)}>{payment.status}</Badge>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex justify-center gap-2">
                                                <Button variant="ghost" size="sm" onClick={() => handleView(payment)}>
                                                    <Eye size={14} />
                                                </Button>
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
