'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Pencil, RefreshCw, Store, Eye, ArrowLeft, Search } from 'lucide-react'
import CustomerForm from './CustomerForm'
import CustomerView from './CustomerView'
import { toast, confirm } from '@/lib/feedback'

export default function CustomerList() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Auto-load customers when component mounts
  useEffect(() => {
    fetchCustomers()
  }, [])

  // Hash-based routing for deep links
  useEffect(() => {
    const handleHashRoute = () => {
      const hash = window.location.hash.replace('#', '')

      // Check for customer deep links: customers/new, customers/123, customers/123/edit
      if (hash.startsWith('customers/')) {
        const parts = hash.split('/')
        const subPath = parts[1] // 'new' or customer ID
        const action = parts[2] // 'edit' or undefined

        if (subPath === 'new') {
          setEditingItem(null)
          setViewingItem(null)
          setShowForm(true)
        } else if (subPath && !isNaN(parseInt(subPath))) {
          const customerId = parseInt(subPath)
          // Find customer in loaded list
          const customer = customers.find(c => c.id === customerId)
          if (customer) {
            if (action === 'edit') {
              setViewingItem(null)
              setEditingItem(customer)
              setShowForm(true)
            } else {
              setShowForm(false)
              setEditingItem(null)
              setViewingItem(customer)
            }
          }
        }
      }
    }

    // Only run hash routing after customers are loaded
    if (customers.length > 0) {
      handleHashRoute()
    }

    window.addEventListener('hashchange', handleHashRoute)
    return () => window.removeEventListener('hashchange', handleHashRoute)
  }, [customers])


  const fetchCustomers = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/customers')
      const data = await response.json()
      if (data.success) {
        setCustomers(data.data || [])
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error(error.message || 'Error fetching customers')
    }
    setLoading(false)
  }

  const handleView = (customer) => {
    window.location.hash = `customers/${customer.id}`
    setViewingItem(customer)
    setShowForm(false)
    setEditingItem(null)
  }

  const handleEdit = (customer) => {
    window.location.hash = `customers/${customer.id}/edit`
    setEditingItem(customer)
    setShowForm(true)
    setViewingItem(null)
  }

  const handleFormClose = () => {
    window.location.hash = 'customers'
    setShowForm(false)
    setEditingItem(null)
    fetchCustomers()
  }

  const handleViewClose = () => {
    window.location.hash = 'customers'
    setViewingItem(null)
  }

  const handleEditFromView = (customer) => {
    window.location.hash = `customers/${customer.id}/edit`
    setViewingItem(null)
    setEditingItem(customer)
    setShowForm(true)
  }

  const handleNewCustomer = () => {
    window.location.hash = 'customers/new'
    setEditingItem(null)
    setViewingItem(null)
    setShowForm(true)
  }

  const handleBack = () => {
    window.location.hash = 'customers'
    setShowForm(false)
    setEditingItem(null)
    setViewingItem(null)
  }

  const normalizedSearchQuery = searchQuery.trim().toLowerCase()
  const filteredCustomers = customers.filter((customer) => {
    if (!normalizedSearchQuery) return true

    return [
      customer.customer_code,
      customer.customer_name,
      customer.legal_name,
      customer.customer_type,
      customer.gstin,
      customer.contact_person,
      customer.email,
      customer.phone,
      customer.city,
      customer.state,
      customer.address,
    ].some((value) => String(value || '').toLowerCase().includes(normalizedSearchQuery))
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900">Customers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage your customer database</p>
        </div>
        {!showForm && !viewingItem && (
          <div className="relative flex-1 max-w-xl pt-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by code, name, GST, phone, city..."
              className="pl-10"
            />
          </div>
        )}
        <div className="flex gap-2 shrink-0">
          {(showForm || viewingItem) && (
            <Button onClick={handleBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              <ArrowLeft size={16} />
              <span className="ml-2">Back</span>
            </Button>
          )}
          {!showForm && !viewingItem && (
            <>
              <Button onClick={fetchCustomers} variant="outline" disabled={loading}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                <span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNewCustomer} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                + New Customer
              </Button>
            </>
          )}
        </div>
      </div>
      </div>

      {/* View Mode */}
      {viewingItem && (
        <CustomerView
          customer={viewingItem}
          onClose={handleViewClose}
          onEdit={handleEditFromView}
        />
      )}

      {/* Form */}
      {showForm && (
        <CustomerForm
          editingItem={editingItem}
          onClose={handleFormClose}
        />
      )}

      {/* Table */}
      {loading ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-slate-500 mt-4">Loading customers...</p>
        </div>
      ) : customers.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Customer Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.map((customer) => (
                <TableRow key={customer.id} className="hover:bg-gray-50">
                  <TableCell className="font-mono text-sm">{customer.customer_code}</TableCell>
                  <TableCell className="font-semibold">{customer.customer_name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{customer.customer_type}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500">{customer.gstin || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={customer.is_active ? 'default' : 'secondary'}>
                      {customer.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleView(customer)}
                      title="View Details"
                    >
                      <Eye size={16} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(customer)}
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filteredCustomers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-slate-500">
                    No matching customers found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <Store className="mx-auto h-12 w-12 text-slate-400" />
          <p className="text-slate-500 mt-4">No customers yet. Create your first one!</p>
          <Button onClick={handleNewCustomer} className="mt-4 bg-slate-900 text-white transition-all hover:bg-slate-800">
            + New Customer
          </Button>
        </div>
      )}
    </div>
  )
}
