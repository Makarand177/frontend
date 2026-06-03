'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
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
import { Pencil, RefreshCw, Truck, Eye, ArrowLeft, Search } from 'lucide-react'
import SupplierForm from './SupplierForm'
import SupplierView from './SupplierView'

export default function SupplierList() {
  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Auto-load suppliers when component mounts
  useEffect(() => {
    fetchSuppliers()
  }, [])

  // Hash-based routing for deep links
  useEffect(() => {
    const handleHashRoute = () => {
      const hash = window.location.hash.replace('#', '')

      if (hash.startsWith('suppliers/')) {
        const parts = hash.split('/')
        const subPath = parts[1]
        const action = parts[2]

        if (subPath === 'new') {
          setEditingItem(null)
          setViewingItem(null)
          setShowForm(true)
        } else if (subPath && !isNaN(parseInt(subPath))) {
          const supplierId = parseInt(subPath)
          const supplier = suppliers.find(s => s.id === supplierId)
          if (supplier) {
            if (action === 'edit') {
              setViewingItem(null)
              setEditingItem(supplier)
              setShowForm(true)
            } else {
              setShowForm(false)
              setEditingItem(null)
              setViewingItem(supplier)
            }
          }
        }
      }
    }

    if (suppliers.length > 0) {
      handleHashRoute()
    }

    window.addEventListener('hashchange', handleHashRoute)
    return () => window.removeEventListener('hashchange', handleHashRoute)
  }, [suppliers])

  const fetchSuppliers = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/suppliers')
      const data = await response.json()
      if (data.success) {
        setSuppliers(data.data || [])
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error(error.message || 'Error fetching suppliers')
    }
    setLoading(false)
  }

  const handleView = (supplier) => {
    window.location.hash = `suppliers/${supplier.id}`
    setViewingItem(supplier)
    setShowForm(false)
    setEditingItem(null)
  }

  const handleEdit = (supplier) => {
    window.location.hash = `suppliers/${supplier.id}/edit`
    setEditingItem(supplier)
    setShowForm(true)
    setViewingItem(null)
  }

  const handleFormClose = () => {
    window.location.hash = 'suppliers'
    setShowForm(false)
    setEditingItem(null)
    fetchSuppliers()
  }

  const handleViewClose = () => {
    window.location.hash = 'suppliers'
    setViewingItem(null)
  }

  const handleEditFromView = (supplier) => {
    window.location.hash = `suppliers/${supplier.id}/edit`
    setViewingItem(null)
    setEditingItem(supplier)
    setShowForm(true)
  }

  const handleNewSupplier = () => {
    window.location.hash = 'suppliers/new'
    setEditingItem(null)
    setViewingItem(null)
    setShowForm(true)
  }

  const handleBack = () => {
    window.location.hash = 'suppliers'
    setShowForm(false)
    setEditingItem(null)
    setViewingItem(null)
  }

  const normalizedSearchQuery = searchQuery.trim().toLowerCase()
  const filteredSuppliers = suppliers.filter((supplier) => {
    if (!normalizedSearchQuery) return true

    return [
      supplier.supplier_code,
      supplier.supplier_name,
      supplier.legal_name,
      supplier.material_supplied,
      supplier.contact_person,
      supplier.email,
      supplier.phone,
      supplier.city,
      supplier.state,
      supplier.gstin,
      supplier.msme_type,
    ].some((value) => String(value || '').toLowerCase().includes(normalizedSearchQuery))
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900">Suppliers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage your supplier database</p>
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
              <Button onClick={fetchSuppliers} variant="outline" disabled={loading}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                <span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNewSupplier} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                + New Supplier
              </Button>
            </>
          )}
        </div>
      </div>
      </div>

      {/* View Mode */}
      {viewingItem && (
        <SupplierView
          supplier={viewingItem}
          onClose={handleViewClose}
          onEdit={handleEditFromView}
        />
      )}

      {/* Form */}
      {showForm && (
        <SupplierForm
          editingItem={editingItem}
          onClose={handleFormClose}
        />
      )}

      {/* Table */}
      {loading ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-slate-500 mt-4">Loading suppliers...</p>
        </div>
      ) : suppliers.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Supplier Name</TableHead>
                <TableHead>Material Supplied</TableHead>
                <TableHead>MSME</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSuppliers.map((supplier) => (
                <TableRow key={supplier.id} className="hover:bg-gray-50">
                  <TableCell className="font-mono text-sm">{supplier.supplier_code}</TableCell>
                  <TableCell className="font-semibold">{supplier.supplier_name}</TableCell>
                  <TableCell className="text-slate-600">{supplier.material_supplied || '-'}</TableCell>
                  <TableCell>
                    {supplier.msme_registered ? (
                      <Badge variant="outline" className="text-green-600 border-green-300">
                        {supplier.msme_type || 'Yes'}
                      </Badge>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-slate-600">{supplier.phone || '-'}</TableCell>
                  <TableCell className="text-slate-600">{supplier.city || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={supplier.is_active ? 'default' : 'secondary'}>
                      {supplier.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleView(supplier)}
                      title="View Details"
                    >
                      <Eye size={16} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(supplier)}
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filteredSuppliers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                    No matching suppliers found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <Truck className="mx-auto h-12 w-12 text-slate-400" />
          <p className="text-slate-500 mt-4">No suppliers yet. Create your first one!</p>
          <Button onClick={handleNewSupplier} className="mt-4 bg-slate-900 text-white transition-all hover:bg-slate-800">
            + New Supplier
          </Button>
        </div>
      )}
    </div>
  )
}
