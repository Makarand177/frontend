'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, Download, Eye, Edit, RefreshCw, ChevronDown } from 'lucide-react'
import InvoiceCreate from './InvoiceCreate'
import InvoiceView from './InvoiceView'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

import { useRef } from 'react'

export default function InvoiceList() {
  const [invoices, setInvoices] = useState([])
  const [customers, setCustomers] = useState([])
  const [showCreate, setShowCreate] = useState(false)
  const [editingInvoice, setEditingInvoice] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [viewingInvoiceId, setViewingInvoiceId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const statusRef = useRef(null)
  const [filters, setFilters] = useState({
    search: '',
    customer_id: 'all',
    status: [], // Changed to array for multi-select
    from_date: '',
    to_date: ''
  })

  useEffect(() => {
    fetchInvoices()
    fetchCustomers()

    // Check if there's a view parameter in URL on mount
    const checkUrlParams = () => {
      const hash = window.location.hash
      const params = new URLSearchParams(hash.split('?')[1])
      const viewId = params.get('view')
      if (viewId) {
        setViewingInvoiceId(parseInt(viewId))
      }
    }

    checkUrlParams()

    // Listen for hash changes
    const handleHashChange = () => {
      checkUrlParams()
    }

    window.addEventListener('hashchange', handleHashChange)

    const handleClickOutside = (event) => {
      if (statusRef.current && !statusRef.current.contains(event.target)) {
        setStatusOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [filters])

  const fetchInvoices = async () => {
    setLoading(true)
    try {
      const filteredParams = { ...filters }
      if (filteredParams.customer_id === 'all') delete filteredParams.customer_id
      if (filteredParams.status.length === 0) delete filteredParams.status
      else filteredParams.status = filteredParams.status.join(',')
      if (!filteredParams.from_date) delete filteredParams.from_date
      if (!filteredParams.to_date) delete filteredParams.to_date
      if (!filteredParams.search) delete filteredParams.search

      const params = new URLSearchParams({
        ...filteredParams
      })

      const res = await fetch(`/api/invoices?${params}`)
      const data = await res.json()
      if (data.success) {
        // Sort by invoice_id descending (latest first)
        const sorted = (data.data || []).sort((a, b) => b.invoice_id - a.invoice_id)
        setInvoices(sorted)
      }
    } catch (error) {
      console.error('Error fetching invoices:', error)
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

  const handleEditInvoice = async (invoice) => {
    // Fetch full invoice details
    try {
      const res = await fetch(`/api/invoices/${invoice.invoice_id}`)
      const data = await res.json()
      if (data.success) {
        setEditingInvoice(data.data)
        setViewOnly(false) // Edit mode
        setShowCreate(true)
        setViewingInvoiceId(null) // Close view if open
      }
    } catch (error) {
      console.error('Error fetching invoice:', error)
      toast.error(error.message || 'Error loading invoice')
    }
  }

  const handleViewInvoice = async (invoiceId) => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`)
      const data = await res.json()
      if (data.success) {
        setEditingInvoice(data.data)
        setViewOnly(true) // Set View Only mode
        setShowCreate(true)
      }
    } catch (error) {
      console.error('Error fetching invoice:', error)
      toast.error(error.message || 'Error loading invoice')
    }
  }

  const handleCloseForm = () => {
    setShowCreate(false)
    setEditingInvoice(null)
    setEditingInvoice(null)
    setViewingInvoiceId(null)
    setViewOnly(false) // Reset View Only state

    // Check if we should return to a previous page
    const returnTo = sessionStorage.getItem('invoiceViewReturnTo')
    if (returnTo) {
      sessionStorage.removeItem('invoiceViewReturnTo')
      window.location.hash = returnTo
    } else {
      fetchInvoices()
    }
  }

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const clearFilters = () => {
    setFilters({
      search: '',
      customer_id: 'all',
      status: [],
      from_date: '',
      to_date: ''
    })
  }

  const statusOptions = [
    { value: 'Draft', label: 'Draft' },
    { value: 'Posted', label: 'Posted' },
    { value: 'partially_paid', label: 'Partially Paid' },
    { value: 'fully_paid', label: 'Fully Paid' },
    { value: 'cancelled', label: 'Cancelled' }
  ]

  const getStatusColor = (status) => {
    const colors = {
      'Draft': 'bg-white text-slate-600 border border-slate-200',
      'Posted': 'bg-indigo-100 text-indigo-800',
      'partially_paid': 'bg-orange-100 text-orange-800',
      'fully_paid': 'bg-green-100 text-green-800',
      'partially_paid_overdue': 'bg-red-100 text-red-800',
      'overdue': 'bg-red-100 text-red-800',
      'cancelled': 'bg-gray-100 text-gray-500 line-through'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const getStatusLabel = (status) => {
    const labels = {
      'Draft': 'Draft',
      'Posted': 'Posted',
      'partially_paid': 'Partially Paid',
      'fully_paid': 'Fully Paid',
      'partially_paid_overdue': 'Partial - Overdue',
      'overdue': 'Overdue',
      'cancelled': 'Cancelled'
    }
    return labels[status] || status
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(amount || 0)
  }

  const getInvoiceListAmount = (invoice) => {
    return parseFloat(invoice?.grand_total || 0)
  }

  if (showCreate || editingInvoice) {
    return (
      <InvoiceCreate
        editMode={editingInvoice !== null}
        editingInvoice={editingInvoice}
        onSave={handleCloseForm}
        onCancel={handleCloseForm}
        readOnly={viewOnly}
      />
    )
  }

  // InvoiceView is deprecated/removed in favor of InvoiceCreate with readOnly prop
  // if (viewingInvoiceId) ...

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Invoices</h1>
          <p className="text-slate-500 mt-1">Manage invoices sent to customers</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={fetchInvoices} variant="outline" disabled={loading}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            <span className="ml-2">Refresh</span>
          </Button>
          <Button onClick={() => { setShowCreate(true); setViewOnly(false); }}>
            <Plus size={16} className="mr-2" />
            Create Invoice
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Filters (Auto-apply)</h3>
          <Button onClick={clearFilters} size="sm" variant="outline">
            Clear All
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <Input
              placeholder="Search Invoice#, WO#..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
            />
          </div>

          {/* Customer Filter */}
          <div>
            <SearchablePicker
              items={customers}
              value={filters.customer_id === 'all' ? '' : filters.customer_id}
              placeholder="All Customers"
              searchPlaceholder="Search customers"
              onSelect={(value) => handleFilterChange('customer_id', value || 'all')}
              getLabel={(item) => item.customer_name}
              getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
              getSubtext={(item) => item.customer_code || ''}
              allowClear
              clearLabel="Show all customers"
            />
          </div>

          {/* Status Filter (Multi-select) */}
          <div className="relative" ref={statusRef}>
            <Button
              variant="outline"
              className="w-full justify-between font-normal"
              onClick={() => setStatusOpen(!statusOpen)}
            >
              {filters.status.length > 0 ? `${filters.status.length} Statuses` : "All Status"}
              <ChevronDown size={16} className="opacity-50" />
            </Button>
            {statusOpen && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg p-3 max-h-60 overflow-y-auto space-y-2">
                {statusOptions.map(opt => (
                  <div key={opt.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`status-${opt.value}`}
                      checked={filters.status.includes(opt.value)}
                      onCheckedChange={(checked) => {
                        const newStatus = checked
                          ? [...filters.status, opt.value]
                          : filters.status.filter(s => s !== opt.value)
                        handleFilterChange('status', newStatus)
                      }}
                    />
                    <label htmlFor={`status-${opt.value}`} className="text-sm cursor-pointer select-none leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                      {opt.label}
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Date Range (Merged or Stacked? User said remove All Doc Status to keep in single line. 
              We have Search, Customer, Status. 
              Only 2 date fields remaining. 
              Grid cols 4? 
              1. Search 
              2. Customer
              3. Status
              4. From/To Date? No 5 fields.
              User wants single line. 
              Grid cols 5.
          */}
          <div>
            <div className="flex gap-2">
              <Input type="date" value={filters.from_date} onChange={(e) => handleFilterChange('from_date', e.target.value)} placeholder="From" className="w-1/2" />
              <Input type="date" value={filters.to_date} onChange={(e) => handleFilterChange('to_date', e.target.value)} placeholder="To" className="w-1/2" />
            </div>
          </div>
        </div>
      </div>

      {/* Invoice List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-slate-500 mt-4">Loading invoices...</p>
        </div>
      ) : invoices.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-slate-500 mb-4">No invoices found. {filters.search || filters.customer_id !== 'all' || filters.status !== 'all' ? 'Try adjusting your filters.' : 'Create your first one!'}</p>
          <Button onClick={() => { setShowCreate(true); setViewOnly(false); }}>
            <Plus size={16} className="mr-2" />
            Create Invoice
          </Button>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-100 border-b">
                <tr>
                  <th className="text-left p-4">Invoice No.</th>
                  <th className="text-left p-4">Date</th>
                  <th className="text-left p-4">Customer</th>
                  <th className="text-left p-4">Work Orders</th>
                  <th className="text-right p-4">Amount</th>
                  <th className="text-center p-4">Payment</th>
                  <th className="text-center p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map(inv => (
                  <tr key={inv.invoice_id} className="border-b hover:bg-slate-50">
                    <td className="p-4 whitespace-nowrap">
                      <span className="font-mono font-semibold text-blue-600">
                        {inv.invoice_number}
                      </span>
                    </td>
                    <td className="p-4 text-sm">
                      {formatDateDisplay(inv.invoice_date)}
                    </td>
                    <td className="p-4">{inv.customer_name}</td>
                    <td className="p-4">
                      <span className="font-mono text-xs">
                        {inv.work_order_ids?.slice(0, 2).join(', ') || 'N/A'}
                        {inv.work_order_ids?.length > 2 && ` +${inv.work_order_ids.length - 2} more`}
                      </span>
                    </td>
                    <td className="p-4 text-right font-semibold">
                      {formatCurrency(getInvoiceListAmount(inv))}
                    </td>
                    <td className="p-4 text-center">
                      <Badge className={getStatusColor(inv.status)}>
                        {getStatusLabel(inv.status)}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2 justify-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleViewInvoice(inv.invoice_id)}
                          title="View Invoice"
                        >
                          <Eye size={14} className="mr-1" />
                          View
                        </Button>
                        {inv.doc_status === 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEditInvoice(inv)}
                            title="Edit Invoice"
                          >
                            <Edit size={14} className="mr-1" />
                            Edit
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openAuthenticatedApiUrl(`/api/invoices/${inv.invoice_id}/pdf?t=${Date.now()}`)}
                          title="Download PDF"
                        >
                          <Download size={14} />
                        </Button>
                      </div>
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

