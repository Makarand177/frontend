'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, RefreshCw, Eye, Edit, Trash2 } from 'lucide-react'
import SupplierInvoiceCreate from './SupplierInvoiceCreate'
import SupplierInvoiceView from './SupplierInvoiceView'
import { formatDateDisplay } from '@/lib/date-input'

export default function SupplierInvoiceList() {
    const [invoices, setInvoices] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [loading, setLoading] = useState(false)
    const [showCreate, setShowCreate] = useState(false)
    const [viewingInvoice, setViewingInvoice] = useState(null)
    const [editingInvoice, setEditingInvoice] = useState(null)
    const [filters, setFilters] = useState({
        status: 'all',
        supplier_id: 'all',
        from_date: '',
        to_date: ''
    })

    useEffect(() => {
        fetchInvoices()
        fetchSuppliers()
    }, [])

    useEffect(() => {
        fetchInvoices()
    }, [filters])

    const fetchInvoices = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.status !== 'all') params.set('status', filters.status)
            if (filters.supplier_id !== 'all') params.set('supplier_id', filters.supplier_id)
            if (filters.from_date) params.set('from_date', filters.from_date)
            if (filters.to_date) params.set('to_date', filters.to_date)
            const url = params.toString()
                ? `/api/supplier-invoices?${params.toString()}`
                : '/api/supplier-invoices'

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setInvoices(data.data || [])
        } catch (error) {
            console.error('Error fetching invoices:', error)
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

    const handleViewInvoice = async (invoice) => {
        try {
            const res = await fetch(`/api/supplier-invoices/${invoice.id}`)
            const data = await res.json()
            if (data.success) setViewingInvoice(data.data)
        } catch (error) {
            console.error('Error fetching invoice details:', error)
        }
    }

    const handleEdit = async (invoice) => {
        try {
            const res = await fetch(`/api/supplier-invoices/${invoice.id}`)
            const data = await res.json()
            if (data.success) {
                setEditingInvoice(data.data)
                setShowCreate(true)
            }
        } catch (error) {
            console.error('Error fetching invoice for edit:', error)
        }
    }

    const handleDelete = async (invoice) => {
        if (!(await confirm({
            title: 'Delete Supplier Invoice?',
            message: `Delete Invoice ${invoice.invoice_number}?`,
            danger: true,
            confirmText: 'Delete',
            cancelText: 'Keep'
        }))) return

        try {
            const res = await fetch(`/api/supplier-invoices/${invoice.id}`, {
                method: 'DELETE'
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Invoice deleted successfully')
                fetchInvoices()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error deleting invoice:', error)
            toast.error(error.message || 'Error deleting invoice')
        }
    }

    const getStatusColor = (status, docStatus) => {
        if (status === 'Fully Paid') return 'bg-purple-100 text-purple-800'
        if (status === 'Partially Paid') return 'bg-blue-100 text-blue-800'
        if (docStatus === 2 || status === 'Cancelled') return 'bg-red-100 text-red-800'
        if (docStatus === 1 || status === 'Posted') return 'bg-green-100 text-green-800'
        return 'bg-yellow-100 text-yellow-800'
    }

    const getStatusLabel = (status, docStatus) => {
        if (status === 'Fully Paid') return 'Fully Paid'
        if (status === 'Partially Paid') return 'Partially Paid'
        if (docStatus === 2 || status === 'Cancelled') return 'Cancelled'
        if (docStatus === 1 || status === 'Posted') return 'Posted'
        return 'Draft'
    }

    const formatDate = (dateStr) => formatDateDisplay(dateStr)

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    if (showCreate) {
        return (
            <SupplierInvoiceCreate
                onSave={() => {
                    setShowCreate(false)
                    setEditingInvoice(null)
                    fetchInvoices()
                }}
                onCancel={() => {
                    setShowCreate(false)
                    setEditingInvoice(null)
                }}
                editMode={!!editingInvoice}
                editingInvoice={editingInvoice}
            />
        )
    }

    if (viewingInvoice) {
        return (
            <SupplierInvoiceView
                invoice={viewingInvoice}
                onBack={() => {
                    setViewingInvoice(null)
                    fetchInvoices()
                }}
                onEdit={() => {
                    setViewingInvoice(null)
                    handleEdit(viewingInvoice)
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
                    <h1 className="text-2xl font-semibold text-slate-900">Supplier Invoices</h1>
                    <p className="mt-1 text-sm text-muted-foreground">Invoices received from suppliers</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchInvoices} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={() => setShowCreate(true)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Plus size={16} className="mr-2" />
                        Create Invoice
                    </Button>
                </div>
            </div>
            </div>

            {/* Filters */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-4 flex-wrap">
                    <div className="w-64">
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
                    </div>
                    <div className="w-36">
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

            {/* Invoice List */}
            <Card className="overflow-hidden rounded-xl border-0 bg-white p-6 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">Invoice Number</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">Date</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">Supplier</th>
                                <th className="p-4 text-left text-sm font-semibold text-slate-600">Supplier Inv #</th>
                                <th className="p-4 text-right text-sm font-semibold text-slate-600">Amount</th>
                                <th className="p-4 text-right text-sm font-semibold text-slate-600">Balance</th>
                                <th className="p-4 text-center text-sm font-semibold text-slate-600">Status</th>
                                <th className="p-4 text-center text-sm font-semibold text-slate-600">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading ? (
                                <tr><td colSpan="8" className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : invoices.length === 0 ? (
                                <tr><td colSpan="8" className="p-8 text-center text-slate-500">No invoices found</td></tr>
                            ) : (
                                invoices.map(invoice => (
                                    <tr key={invoice.id} className="hover:bg-gray-50">
                                        <td className="p-4">
                                            <span className="font-mono font-semibold text-blue-600">{invoice.invoice_number}</span>
                                        </td>
                                        <td className="p-4 text-sm">{formatDate(invoice.invoice_date)}</td>
                                        <td className="p-4">{invoice.supplier_name}</td>
                                        <td className="p-4 text-sm">{invoice.supplier_invoice_no || '-'}</td>
                                        <td className="p-4 text-right font-medium">{formatCurrency(invoice.grand_total)}</td>
                                        <td className="p-4 text-right text-red-600 font-medium">{formatCurrency(invoice.balance_due)}</td>
                                        <td className="p-4 text-center">
                                            <Badge className={getStatusColor(invoice.status, invoice.doc_status)}>
                                                {getStatusLabel(invoice.status, invoice.doc_status)}
                                            </Badge>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex gap-1 justify-center">
                                                <Button size="sm" variant="ghost" onClick={() => handleViewInvoice(invoice)}>
                                                    <Eye size={14} className="mr-1" /> View
                                                </Button>
                                                {invoice.doc_status === 0 && (
                                                    <>
                                                        <Button size="sm" variant="ghost" onClick={() => handleEdit(invoice)}>
                                                            <Edit size={14} className="mr-1" /> Edit
                                                        </Button>
                                                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => handleDelete(invoice)}>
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
