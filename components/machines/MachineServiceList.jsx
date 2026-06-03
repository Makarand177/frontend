'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { RefreshCw, Plus, Wrench, Eye, Edit } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import MachineServiceForm from './MachineServiceForm'
import { formatDateDisplay, isDateBeforeTodayValue } from '@/lib/date-input'

export default function MachineServiceList() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [viewMode, setViewMode] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    fetchRecords()

    const handleHashChange = () => {
      const hash = window.location.hash
      const params = new URLSearchParams(hash.split('?')[1])
      const isNew = params.get('new')
      const machineId = params.get('machine_id')

      if (isNew === 'true') {
        setEditingRecord(machineId ? { prefill_machine_id: machineId } : null)
        setShowForm(true)
      } else if (hash === '#machine-service' || hash === '') {
        setShowForm(false)
        setEditingRecord(null)
      }
    }

    handleHashChange()
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const fetchRecords = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/machine-services')
      const data = await res.json()
      if (data.success) setRecords(data.data || [])
    } catch (err) {
      console.error('Error fetching service records:', err)
    }
    setLoading(false)
  }

  const handleFormClose = () => {
    window.location.hash = 'machine-service'
    setShowForm(false)
    setEditingRecord(null)
    setViewMode(false)
    fetchRecords()
  }

  const handleNew = () => {
    window.location.hash = 'machine-service?new=true'
  }

  const handleView = (record) => {
    setEditingRecord(record)
    setViewMode(true)
    setShowForm(true)
  }

  const handleEdit = (record) => {
    setEditingRecord(record)
    setViewMode(false)
    setShowForm(true)
  }

  const formatDate = (d) => {
    return formatDateDisplay(d, 'en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  const formatCurrency = (v) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(v || 0)

  const filtered = records.filter(r =>
    r.service_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.machine_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.machine_code?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Machine Management</p>
          <h1 className="text-2xl font-semibold text-slate-900">Machine Servicing / AMC</h1>
          <p className="mt-1 text-sm text-muted-foreground">Track maintenance records, AMC work, service costs, and next service schedules.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {!showForm && (
            <>
              <Button onClick={fetchRecords} variant="outline" disabled={loading} className="transition-all hover:-translate-y-0.5">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                <span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNew} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                <Plus size={16} className="mr-2" />
                New Service Record
              </Button>
            </>
          )}
          {showForm && (
            <Button onClick={handleFormClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              &larr; Back to List
            </Button>
          )}
        </div>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <MachineServiceForm
          editingRecord={editingRecord}
          onClose={handleFormClose}
          viewMode={viewMode}
        />
      )}

      {/* List */}
      {!showForm && (
        <>
          {/* Search */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <Input
              placeholder="Search by Service No, Machine Name, Machine Code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="max-w-md"
            />
          </div>

          {loading ? (
            <div className="rounded-xl bg-white p-6 text-center shadow-sm">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-sm text-muted-foreground">Loading service records...</p>
            </div>
          ) : filtered.length > 0 ? (
            <div className="overflow-x-auto rounded-xl bg-white p-6 shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                    <TableHead>Service No</TableHead>
                    <TableHead>Machine</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Service Date</TableHead>
                    <TableHead>Next Due</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total Cost</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100">
                  {filtered.map((r) => {
                    const isOverdue = isDateBeforeTodayValue(r.next_service_due_date)
                    return (
                      <TableRow key={r.id} className="border-0 hover:bg-gray-50">
                        <TableCell className="font-mono text-sm font-semibold text-blue-600">{r.service_number}</TableCell>
                        <TableCell>
                          <div className="font-medium">{r.machine_name}</div>
                          <div className="text-xs text-slate-500">{r.machine_code}</div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">{r.category || '-'}</TableCell>
                        <TableCell className="text-sm">{formatDate(r.service_date)}</TableCell>
                        <TableCell>
                          <span className={isOverdue ? 'text-red-600 font-medium' : 'text-slate-700'}>
                            {formatDate(r.next_service_due_date)}
                          </span>
                          {isOverdue && (
                            <Badge className="ml-2 bg-red-100 text-red-600 text-xs">Overdue</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-[10px] font-semibold tracking-wide uppercase ${r.payment_status === 'Fully Paid' ? 'bg-green-100 text-green-600' : r.payment_status === 'Partially Paid' ? 'bg-blue-100 text-blue-600' : r.payment_status === 'Fully Invoiced' ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-700'}`}>{r.payment_status || 'Invoice Pending'}</span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold">
                          {formatCurrency(r.grand_total)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <Button size="sm" variant="ghost" onClick={() => handleView(r)} title="View record" className="transition-all hover:bg-gray-100">
                            <Eye size={16} />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-blue-600 transition-all hover:bg-gray-100" onClick={() => handleEdit(r)} title="Edit record">
                            <Edit size={16} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="rounded-xl bg-white p-6 text-center shadow-sm">
              <Wrench className="mx-auto h-12 w-12 text-slate-400" />
              <p className="mt-4 text-sm text-muted-foreground">No service records yet. Create the first service record here.</p>
              <Button onClick={handleNew} className="mt-4 bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                <Plus size={16} className="mr-2" />
                New Service Record
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
