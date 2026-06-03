'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Pencil, RefreshCw, Wrench, Eye, ArrowLeft, Search } from 'lucide-react'
import MachineVendorForm from './MachineVendorForm'
import MachineVendorView from './MachineVendorView'
import { toast, confirm } from '@/lib/feedback'

export default function MachineVendorList() {
  const [vendors, setVendors] = useState([])
  const [filtered, setFiltered] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)

  useEffect(() => { fetchVendors() }, [])

  useEffect(() => {
    const q = search.toLowerCase()
    setFiltered(vendors.filter(v =>
      v.vendor_name?.toLowerCase().includes(q) ||
      v.vendor_code?.toLowerCase().includes(q) ||
      v.service_type?.toLowerCase().includes(q) ||
      v.contact_person?.toLowerCase().includes(q)
    ))
  }, [search, vendors])

  useEffect(() => {
    const handleHashRoute = () => {
      const hash = window.location.hash.replace('#', '')
      if (hash.startsWith('machine-vendors/')) {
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
      const response = await fetch('/api/machine-vendors')
      const data = await response.json()
      if (data.success) setVendors(data.data || [])
    } catch (error) { toast.error(error.message) }
    setLoading(false)
  }

  const handleView = (v) => { window.location.hash = `machine-vendors/${v.id}`; setViewingItem(v); setShowForm(false); setEditingItem(null) }
  const handleEdit = (v) => { window.location.hash = `machine-vendors/${v.id}/edit`; setEditingItem(v); setShowForm(true); setViewingItem(null) }
  const handleFormClose = () => { window.location.hash = 'machine-vendors'; setShowForm(false); setEditingItem(null); fetchVendors() }
  const handleViewClose = () => { window.location.hash = 'machine-vendors'; setViewingItem(null) }
  const handleEditFromView = (v) => { window.location.hash = `machine-vendors/${v.id}/edit`; setViewingItem(null); setEditingItem(v); setShowForm(true) }
  const handleNew = () => { window.location.hash = 'machine-vendors/new'; setEditingItem(null); setViewingItem(null); setShowForm(true) }
  const handleBack = () => { window.location.hash = 'machine-vendors'; setShowForm(false); setEditingItem(null); setViewingItem(null) }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Machine Management</p>
          <h1 className="text-2xl font-semibold text-slate-900">Machine Vendors</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage vendors used for servicing, calibration, maintenance, and repairs.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {(showForm || viewingItem) && (
            <Button onClick={handleBack} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              <ArrowLeft size={16} /><span className="ml-2">Back to List</span>
            </Button>
          )}
          {!showForm && !viewingItem && (
            <>
              <Button onClick={fetchVendors} variant="outline" disabled={loading} className="transition-all hover:-translate-y-0.5">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /><span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNew} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">+ New Machine Vendor</Button>
            </>
          )}
        </div>
      </div>
      </div>

      {viewingItem && <MachineVendorView vendor={viewingItem} onClose={handleViewClose} onEdit={handleEditFromView} />}
      {showForm && <MachineVendorForm editingItem={editingItem} onClose={handleFormClose} />}

      {!showForm && !viewingItem && (
        <>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="relative flex-1 max-w-xs">
              <Search size={16} className="absolute left-3 top-3 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search vendors..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="rounded-xl bg-white p-6 text-center shadow-sm">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-sm text-muted-foreground">Loading vendors...</p>
            </div>
          ) : filtered.length > 0 ? (
            <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                    <TableHead>Code</TableHead>
                    <TableHead>Vendor Name</TableHead>
                    <TableHead>Service Type</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Credit Days</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100">
                  {filtered.map((vendor) => (
                    <TableRow key={vendor.id} className="border-0 hover:bg-gray-50">
                      <TableCell className="font-mono text-sm font-medium text-blue-600">{vendor.vendor_code}</TableCell>
                      <TableCell className="font-semibold">{vendor.vendor_name}</TableCell>
                      <TableCell><Badge variant="outline">{vendor.service_type || '-'}</Badge></TableCell>
                      <TableCell className="text-slate-600">{vendor.contact_person || '-'}</TableCell>
                      <TableCell className="text-slate-600">{vendor.phone || '-'}</TableCell>
                      <TableCell className="text-slate-600">{vendor.credit_days ? `${vendor.credit_days} days` : '-'}</TableCell>
                      <TableCell><Badge variant={vendor.is_active ? 'default' : 'secondary'}>{vendor.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="ghost" onClick={() => handleView(vendor)} title="View" className="transition-all hover:bg-gray-100"><Eye size={16} /></Button>
                        <Button size="sm" variant="ghost" onClick={() => handleEdit(vendor)} title="Edit" className="transition-all hover:bg-gray-100"><Pencil size={16} /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="rounded-xl bg-white p-6 text-center shadow-sm">
              <Wrench className="mx-auto h-12 w-12 text-slate-400" />
              <p className="mt-4 text-sm text-muted-foreground">No machine vendors yet. Add the first vendor here.</p>
              <Button onClick={handleNew} className="mt-4 bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">+ New Machine Vendor</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
