'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Pencil, RefreshCw, FileText, ArrowLeft } from 'lucide-react'
import WorkOrderForm from './WorkOrderForm'
import WorkOrderDetail from './WorkOrderDetail'
import { formatDateDisplay } from '@/lib/date-input'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { toast, confirm } from '@/lib/feedback'

export default function WorkOrderList() {
  const [workOrders, setWorkOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [selectedWO, setSelectedWO] = useState(null)

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    customer_id: 'all',
    wo_status: 'all',
    from_date: '',
    to_date: ''
  })

  useEffect(() => {
    fetchCustomers()

    // Handle hash-based edit/view mode
    const handleHashChange = () => {
      const hash = window.location.hash
      const params = new URLSearchParams(hash.split('?')[1])
      const editWO = params.get('edit')
      const viewWO = params.get('view')
      const isNew = params.get('new')

      if (editWO) {
        fetchCustomers()
        fetchWorkOrderForEdit(editWO)
      } else if (viewWO) {
        fetchCustomers()
        fetchWorkOrderForView(viewWO)
      } else if (isNew !== null) {
        // New work order mode
        fetchCustomers()
        setEditingItem(null)
        setShowDetail(false)
        setShowForm(true)
      } else if (hash === '#workorders' || hash === '') {
        setShowForm(false)
        setShowDetail(false)
        setEditingItem(null)
        setSelectedWO(null)
      }
    }

    handleHashChange()
    window.addEventListener('hashchange', handleHashChange)

    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    if (showForm) {
      fetchCustomers()
    }
  }, [showForm])

  const fetchWorkOrderForEdit = async (woNumber) => {
    try {
      const response = await fetch(`/api/workorders?search=${woNumber}`)
      const data = await response.json()
      if (data.success && data.data.length > 0) {
        const wo = data.data.find(w => w.wo_number === woNumber)
        if (wo) {
          setEditingItem(wo)
          setShowForm(true)
        }
      }
    } catch (error) {
      console.error('Error fetching work order:', error)
    }
  }

  const fetchWorkOrderForView = async (woNumber) => {
    try {
      const response = await fetch(`/api/workorders?search=${woNumber}`)
      const data = await response.json()
      if (data.success && data.data.length > 0) {
        const wo = data.data.find(w => w.wo_number === woNumber)
        if (wo) {
          setSelectedWO(wo)
          setEditingItem(wo)  // Use same item for form
          setShowForm(true)   // Show form instead of detail
          // showDetail is for backwards compat, we now use form with viewMode
        }
      }
    } catch (error) {
      console.error('Error fetching work order:', error)
    }
  }

  // Auto-fetch when filters change
  useEffect(() => {
    fetchWorkOrders()
  }, [filters])

  const fetchWorkOrders = async () => {
    setLoading(true)
    try {
      const filteredParams = Object.fromEntries(
        Object.entries(filters).filter(([_, v]) => v !== '' && v !== 'all')
      )

      const params = new URLSearchParams({
        ...filteredParams
      })

      const response = await fetch(`/api/workorders?${params}`)
      const data = await response.json()
      if (data.success) {
        setWorkOrders(data.data || [])
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error(error.message || 'Error fetching work orders')
    }
    setLoading(false)
  }

  const fetchCustomers = async () => {
    try {
      const response = await fetch('/api/customers')
      const data = await response.json()
      if (data.success) {
        setCustomers(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching customers:', error)
    }
  }

  const handleEdit = (wo) => {
    // Use hash-based routing instead of state
    window.location.hash = `workorders?edit=${wo.wo_number}`
  }

  const handleView = (wo) => {
    // Use hash-based routing instead of state
    window.location.hash = `workorders?view=${wo.wo_number}`
  }

  const handleFormClose = () => {
    // Return to work orders list
    window.location.hash = 'workorders'
    fetchWorkOrders()
  }

  const handleDetailClose = () => {
    // Return to work orders list
    window.location.hash = 'workorders'
    fetchWorkOrders()
  }

  const handleNewWO = () => {
    fetchCustomers()
    // Use hash-based navigation so closing the form works properly
    window.location.hash = 'workorders?new'
  }

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const clearFilters = () => {
    setFilters({
      search: '',
      customer_id: 'all',
      wo_status: 'all',
      from_date: '',
      to_date: ''
    })
  }

  const isWorkOrderFormViewMode = showForm && selectedWO !== null && typeof window !== 'undefined' && window.location.hash.includes('view')
  const showTopSubmitButton = showForm && !isWorkOrderFormViewMode && (!editingItem || editingItem.wo_status === 'Draft')

  const getStatusColor = (status) => {
    switch (status) {
      case 'Draft':
        return 'bg-gray-100 text-gray-800 border-gray-200'
      case 'Posted':
        return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'Partially Filled':
        return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'Fulfilled':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'Closed':
        return 'bg-purple-100 text-purple-800 border-purple-200'
      case 'Cancelled':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount || 0)
  }

  // Safe Date Formatter (Avoids Timezone shifts)
  // Input: "2026-01-09T00:00:00.000Z" or "2026-01-09"
  // Output: "09/01/2026"
  const formatDateSafe = (dateStr) => {
    return formatDateDisplay(dateStr, 'en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex items-center justify-start gap-12">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Work Orders / POs raised against us by Customers</h1>
          <p className="text-slate-500 mt-1">Manage the work orders and purchase orders raised against us by Customers</p>
        </div>
        <div className="flex gap-2">
          {!showForm && !showDetail && (
            <>
              <Button onClick={fetchWorkOrders} variant="outline" disabled={loading}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                <span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNewWO}>
                + New Work Order
              </Button>
            </>
          )}
          {(showForm || showDetail) && (
            <>
              {showTopSubmitButton && (
                <Button type="submit" form="work-order-form">
                  {editingItem ? 'Update' : 'Submit'}
                </Button>
              )}
              <Button onClick={handleFormClose}>
                <ArrowLeft size={16} className="mr-2" />
                Back to List
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters - HIDE when form is open */}
      {!showForm && !showDetail && (
        <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Filters (Auto-apply)</h3>
            <Button onClick={clearFilters} size="sm" variant="outline">
              Clear All
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <Input
                placeholder="Search WO#, Customer PO#..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
              />
            </div>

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

            <div>
              <Select value={filters.wo_status} onValueChange={(value) => handleFilterChange('wo_status', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Draft">Draft</SelectItem>
                  <SelectItem value="Posted">Posted</SelectItem>
                  <SelectItem value="Partially Filled">Partially Filled</SelectItem>
                  <SelectItem value="Fulfilled">Fulfilled</SelectItem>
                  <SelectItem value="Closed">Closed</SelectItem>
                  <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Input
                type="date"
                value={filters.from_date}
                onChange={(e) => handleFilterChange('from_date', e.target.value)}
              />
            </div>

            <div>
              <Input
                type="date"
                value={filters.to_date}
                onChange={(e) => handleFilterChange('to_date', e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Form - for both edit and view */}
      {showForm && (
        <WorkOrderForm
          editingItem={editingItem}
          customers={customers}
          onClose={handleFormClose}
          viewMode={selectedWO !== null && window.location.hash.includes('view')}
        />
      )}

      {/* Detail View */}
      {showDetail && (
        <WorkOrderDetail
          workOrder={selectedWO}
          onClose={handleDetailClose}
          onEdit={() => {
            setShowDetail(false)
            handleEdit(selectedWO)
          }}
        />
      )}

      {/* Table - HIDE when form or detail is showing */}
      {!showForm && !showDetail && (
        loading ? (
          <div className="text-center py-12 bg-white rounded-lg border">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-slate-500 mt-4">Loading work orders...</p>
          </div>
        ) : workOrders.length > 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Our WO#</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>PO Date</TableHead>
                  <TableHead>Delivery Date</TableHead>
                  <TableHead>Work Status</TableHead>
                  <TableHead>Vendor Status</TableHead>
                  <TableHead>Payment Status</TableHead>
                  <TableHead className="text-right">Grand Total</TableHead>
                  <TableHead>Doc Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workOrders.map((wo) => (
                  <TableRow key={wo.id} className="hover:bg-slate-50">
                    <TableCell className="font-mono text-sm font-semibold text-blue-600">
                      {wo.wo_number}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{wo.customer_name}</div>
                      {/* Show PO# in small text since column was removed, optional but helpful context */}
                      {wo.customer_po_number && <div className="text-xs text-slate-500">PO: {wo.customer_po_number}</div>}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDateSafe(wo.customer_po_date)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDateSafe(wo.delivery_date)}
                    </TableCell>

                    {/* Work Status (Delivery) */}
                    <TableCell>
                      <Badge className={
                        wo.work_status === 'Fully Delivered' ? 'bg-green-100 text-green-800' :
                          wo.work_status === 'Production Completed' ? 'bg-green-100 text-green-800' :
                            wo.work_status === 'WIP' ? 'bg-orange-100 text-orange-800' :
                              wo.work_status === 'Partially Delivered' ? 'bg-orange-100 text-orange-800' :
                                'bg-slate-100 text-slate-800'
                      }>{wo.work_status || 'Planned'}</Badge>
                    </TableCell>

                    {/* Vendor Status (Outsourcing) */}
                    <TableCell>
                      <Badge className={
                        wo.vendor_status === 'Fully Vendor Paid' ? 'bg-green-100 text-green-800' :
                          wo.vendor_status === 'Partially Vendor Paid' ? 'bg-red-100 text-red-800' :
                            wo.vendor_status === 'Fully Vendor Invoiced' ? 'bg-orange-100 text-orange-800' :
                              wo.vendor_status === 'Partially Vendor Invoiced' ? 'bg-slate-100 text-slate-800' :
                                wo.vendor_status === 'Fully Received' ? 'bg-green-100 text-green-800' :
                                  wo.vendor_status === 'Partially Received' ? 'bg-purple-100 text-purple-800' :
                                    wo.vendor_status === 'Fully Subcontracted' ? 'bg-blue-100 text-blue-800' :
                                      wo.vendor_status === 'Partially Subcontracted' ? 'bg-indigo-100 text-indigo-800' :
                                        'bg-slate-100 text-slate-800'
                      }>{wo.vendor_status || 'Pending'}</Badge>
                    </TableCell>

                    {/* Payment Status (Billing) */}
                    <TableCell>
                      <Badge className={
                        wo.payment_status === 'Fully Paid' ? 'bg-green-100 text-green-800' :
                          wo.payment_status === 'Partially Paid' ? 'bg-purple-100 text-purple-800' :
                            wo.payment_status === 'Fully Invoiced' ? 'bg-blue-100 text-blue-800' :
                              wo.payment_status === 'Partially Invoiced' ? 'bg-orange-100 text-orange-800' :
                                'bg-slate-100 text-slate-800'
                      }>{wo.payment_status || 'Unbilled'}</Badge>
                    </TableCell>

                    <TableCell className="text-right font-mono text-sm font-semibold">
                      {formatCurrency(wo.grand_total)}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(wo.wo_status)}>
                        {wo.wo_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleView(wo)}
                          title="View Details"
                        >
                          <FileText size={16} />
                        </Button>
                        {wo.wo_status === 'Draft' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEdit(wo)}
                            title="Edit"
                          >
                            <Pencil size={16} />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-12 bg-white rounded-lg border border-slate-200">
            <FileText className="mx-auto h-12 w-12 text-slate-400" />
            <p className="text-slate-500 mt-4">No work orders yet. Create your first one!</p>
            <Button onClick={handleNewWO} className="mt-4">
              + New Work Order
            </Button>
          </div>
        ))}
    </div>
  )
}

