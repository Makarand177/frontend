'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Pencil, RefreshCw, Users, Eye, ArrowLeft, Search } from 'lucide-react'
import VendorForm from './VendorForm'

export default function VendorList() {
  const [vendors, setVendors] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => { fetchVendors() }, [])

  // Hash-based routing
  useEffect(() => {
    const handleHashRoute = () => {
      const hash = window.location.hash.replace('#', '')
      if (hash.startsWith('vendors/')) {
        const parts = hash.split('/')
        const subPath = parts[1], action = parts[2]
        if (subPath === 'new') {
          setEditingItem(null); setViewingItem(null); setShowForm(true)
        } else if (subPath && !isNaN(parseInt(subPath))) {
          const vendor = vendors.find(v => v.id === parseInt(subPath))
          if (vendor) {
            if (action === 'edit') { setViewingItem(null); setEditingItem(vendor); setShowForm(true) }
            else { setShowForm(false); setEditingItem(null); setViewingItem(vendor) }
          }
        }
      }
    }
    if (vendors.length > 0) handleHashRoute()
    window.addEventListener('hashchange', handleHashRoute)
    return () => window.removeEventListener('hashchange', handleHashRoute)
  }, [vendors])

  const fetchVendors = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/vendors')
      const data = await response.json()
      if (data.success) setVendors(data.data || [])
    } catch (error) { toast.error(error.message || 'Something went wrong') }
    setLoading(false)
  }

  const handleView = (vendor) => { window.location.hash = `vendors/${vendor.id}`; setViewingItem(vendor); setShowForm(false); setEditingItem(null) }
  const handleEdit = (vendor) => { window.location.hash = `vendors/${vendor.id}/edit`; setEditingItem(vendor); setShowForm(true); setViewingItem(null) }
  const handleFormClose = () => { window.location.hash = 'vendors'; setShowForm(false); setEditingItem(null); fetchVendors() }
  const handleViewClose = () => { window.location.hash = 'vendors'; setViewingItem(null) }
  const handleEditFromView = (vendor) => { window.location.hash = `vendors/${vendor.id}/edit`; setViewingItem(null); setEditingItem(vendor); setShowForm(true) }
  const handleNewVendor = () => { window.location.hash = 'vendors/new'; setEditingItem(null); setViewingItem(null); setShowForm(true) }
  const handleBack = () => { window.location.hash = 'vendors'; setShowForm(false); setEditingItem(null); setViewingItem(null) }

  const normalizedSearchQuery = searchQuery.trim().toLowerCase()
  const filteredVendors = vendors.filter((vendor) => {
    if (!normalizedSearchQuery) return true

    return [
      vendor.vendor_code,
      vendor.vendor_name,
      vendor.legal_name,
      vendor.service_type,
      vendor.service_category,
      vendor.capabilities,
      vendor.contact_person,
      vendor.email,
      vendor.phone,
      vendor.city,
      vendor.state,
      vendor.gstin,
      vendor.msme_type,
      vendor.process_lead_time_days,
    ].some((value) => String(value || '').toLowerCase().includes(normalizedSearchQuery))
  })

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900">Vendors (Job Workers)</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage subcontracting vendors for job work</p>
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
              <ArrowLeft size={16} /><span className="ml-2">Back</span>
            </Button>
          )}
          {!showForm && !viewingItem && (
            <>
              <Button onClick={fetchVendors} variant="outline" disabled={loading}>
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /><span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNewVendor} className="bg-slate-900 text-white transition-all hover:bg-slate-800">+ New Vendor</Button>
            </>
          )}
        </div>
      </div>
      </div>

      {viewingItem && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-6">
            <span className="text-sm text-slate-500 font-mono">{viewingItem.vendor_code}</span>
            <button
              onClick={() => handleEditFromView(viewingItem)}
              className="flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white transition-all hover:bg-slate-800">
              Edit
            </button>
          </div>
          </div>
          <VendorForm editingItem={viewingItem} viewMode={true} onClose={handleViewClose} />
        </div>
      )}
      {showForm && <VendorForm editingItem={editingItem} onClose={handleFormClose} />}

      {loading ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-slate-500 mt-4">Loading vendors...</p>
        </div>
      ) : vendors.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Vendor Name</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>MSME</TableHead>
                <TableHead>Lead Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredVendors.map((vendor) => (
                <TableRow key={vendor.id} className="hover:bg-gray-50">
                  <TableCell className="font-mono text-sm">{vendor.vendor_code}</TableCell>
                  <TableCell className="font-semibold">{vendor.vendor_name}</TableCell>
                  <TableCell><Badge variant="outline">{vendor.service_type || vendor.service_category || '-'}</Badge></TableCell>
                  <TableCell>
                    {vendor.msme_registered ? (
                      <Badge variant="outline" className="text-green-600 border-green-300">{vendor.msme_type || 'Yes'}</Badge>
                    ) : <span className="text-slate-400">-</span>}
                  </TableCell>
                  <TableCell className="text-slate-600">{vendor.process_lead_time_days ? `${vendor.process_lead_time_days}d` : '-'}</TableCell>
                  <TableCell><Badge variant={vendor.is_active ? 'default' : 'secondary'}>{vendor.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleView(vendor)} title="View"><Eye size={16} /></Button>
                    <Button size="sm" variant="ghost" onClick={() => handleEdit(vendor)} title="Edit"><Pencil size={16} /></Button>
                  </TableCell>
                </TableRow>
              ))}
              {filteredVendors.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                    No matching vendors found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <Users className="mx-auto h-12 w-12 text-slate-400" />
          <p className="text-slate-500 mt-4">No vendors yet. Create your first one!</p>
          <Button onClick={handleNewVendor} className="mt-4 bg-slate-900 text-white transition-all hover:bg-slate-800">+ New Vendor</Button>
        </div>
      )}
    </div>
  )
}
