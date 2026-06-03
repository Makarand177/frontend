'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Pencil, RefreshCw, Wrench, Eye, AlertTriangle, ArrowLeft, Ruler, Gauge } from 'lucide-react'
import MachineForm from './MachineForm'
import MachineView from './MachineView'
import { formatDateLabel, isDateOnOrBeforeToday, isDateWithinNextDays } from './dateUtils'
import { toast, confirm } from '@/lib/feedback'

export default function MachineList() {
  const [machines, setMachines] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)

  // Auto-load machines when component mounts
  useEffect(() => {
    fetchMachines()
  }, [])

  // Hash-based routing
  useEffect(() => {
    const handleHashRoute = () => {
      const hash = window.location.hash.replace('#', '')
      if (hash.startsWith('machines/')) {
        const parts = hash.split('/')
        const subPath = parts[1], action = parts[2]
        if (subPath === 'new') {
          setEditingItem(null); setViewingItem(null); setShowForm(true)
        } else if (subPath && !isNaN(parseInt(subPath))) {
          const machine = machines.find(m => m.id === parseInt(subPath))
          if (machine) {
            if (action === 'edit') { setViewingItem(null); setEditingItem(machine); setShowForm(true) }
            else { setShowForm(false); setEditingItem(null); setViewingItem(machine) }
          }
        }
      }
    }
    if (machines.length > 0) handleHashRoute()
    window.addEventListener('hashchange', handleHashRoute)
    return () => window.removeEventListener('hashchange', handleHashRoute)
  }, [machines])

  const fetchMachines = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/machines')
      const data = await response.json()
      if (data.success) {
        setMachines(data.data || [])
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Error fetching machines: ' + error.message)
    }
    setLoading(false)
  }

  const handleView = (machine) => { window.location.hash = `machines/${machine.id}`; setViewingItem(machine); setShowForm(false); setEditingItem(null) }
  const handleEdit = (machine) => { window.location.hash = `machines/${machine.id}/edit`; setEditingItem(machine); setShowForm(true); setViewingItem(null) }
  const handleFormClose = () => { window.location.hash = 'machines'; setShowForm(false); setEditingItem(null); fetchMachines() }
  const handleViewClose = () => { window.location.hash = 'machines'; setViewingItem(null) }
  const handleEditFromView = (machine) => { window.location.hash = `machines/${machine.id}/edit`; setViewingItem(null); setEditingItem(machine); setShowForm(true) }
  const handleNewMachine = () => { window.location.hash = 'machines/new'; setEditingItem(null); setViewingItem(null); setShowForm(true) }
  const handleBack = () => { window.location.hash = 'machines'; setShowForm(false); setEditingItem(null); setViewingItem(null) }

  const getStatusColor = (status) => {
    switch (status) {
      case 'Available': return 'default'
      case 'In-Production': return 'secondary'
      case 'Under Maintenance': return 'outline'
      case 'Breakdown': return 'destructive'
      default: return 'default'
    }
  }

  const isServiceDue = (machine) => isDateOnOrBeforeToday(machine.next_service_due)
  const isCalibrationDue = (machine) => isDateOnOrBeforeToday(machine.next_calibration_due)
  const isWarrantyExpiring = (machine) => isDateWithinNextDays(machine.warranty_expiry_date, 30)

  // Count alerts
  const breakdownCount = machines.filter(m => m.machine_status === 'Breakdown').length
  const serviceDueCount = machines.filter(m => isServiceDue(m)).length
  const calibrationDueCount = machines.filter(m => isCalibrationDue(m)).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Machine Management</p>
          <h1 className="text-2xl font-semibold text-slate-900">Machines</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage production machines, service dates, calibration due dates, and costing data.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {(showForm || viewingItem) && (
            <Button onClick={handleBack} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              <ArrowLeft size={16} />
              <span className="ml-2">Back</span>
            </Button>
          )}
          {!showForm && !viewingItem && (
            <>
              <Button onClick={fetchMachines} variant="outline" disabled={loading} className="transition-all hover:-translate-y-0.5">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                <span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNewMachine} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                + New Machine
              </Button>
            </>
          )}
        </div>
        </div>
      </div>

      {/* Alert Banner */}
      {(breakdownCount > 0 || serviceDueCount > 0 || calibrationDueCount > 0) && (
        <div className="grid gap-6 md:grid-cols-3">
          {breakdownCount > 0 && (
            <div className="flex items-center gap-3 rounded-xl bg-white p-6 text-red-600 shadow-sm">
              <AlertTriangle size={18} />
              <div>
                <p className="text-xl font-bold">{breakdownCount}</p>
                <p className="text-sm text-muted-foreground">machine(s) in breakdown</p>
              </div>
            </div>
          )}
          {serviceDueCount > 0 && (
            <div className="flex items-center gap-3 rounded-xl bg-white p-6 text-red-600 shadow-sm">
              <Wrench size={18} />
              <div>
                <p className="text-xl font-bold">{serviceDueCount}</p>
                <p className="text-sm text-muted-foreground">machine(s) due for service</p>
              </div>
            </div>
          )}
          {calibrationDueCount > 0 && (
            <div className="flex items-center gap-3 rounded-xl bg-white p-6 text-blue-600 shadow-sm">
              <Gauge size={18} />
              <div>
                <p className="text-xl font-bold">{calibrationDueCount}</p>
                <p className="text-sm text-muted-foreground">machine(s) due for calibration</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* View */}
      {viewingItem && <MachineView machine={viewingItem} onClose={handleViewClose} onEdit={handleEditFromView} />}

      {/* Form */}
      {showForm && (
        <MachineForm
          editingItem={editingItem}
          onClose={handleFormClose}
        />
      )}

      {/* Table */}
      {!showForm && !viewingItem && (loading ? (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-sm text-muted-foreground">Loading machines...</p>
        </div>
      ) : machines.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                <TableHead>Code</TableHead>
                <TableHead>Machine Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Cost/Hr</TableHead>
                <TableHead>Next Service</TableHead>
                <TableHead>Next Calibration</TableHead>
                <TableHead>Record Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100">
              {machines.map((machine) => (
                <TableRow key={machine.id} className={machine.machine_status === 'Breakdown' ? 'border-0 bg-red-50 hover:bg-red-50' : 'border-0 hover:bg-gray-50'}>
                  <TableCell className="font-mono text-sm font-medium text-blue-600">{machine.machine_code}</TableCell>
                  <TableCell className="font-semibold">
                    {machine.machine_name}
                    {machine.manufacturer && <span className="text-slate-400 font-normal ml-2">({machine.manufacturer})</span>}
                  </TableCell>
                  <TableCell className="text-slate-600">{machine.category || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusColor(machine.machine_status)}>
                      {machine.machine_status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-slate-600">
                    {machine.operating_cost_per_hour ? `Rs. ${parseFloat(machine.operating_cost_per_hour).toLocaleString()}` : '-'}
                  </TableCell>
                  <TableCell>
                    {machine.next_service_due ? (
                      <span className={isServiceDue(machine) ? 'font-medium text-red-600' : 'text-slate-600'}>
                        {formatDateLabel(machine.next_service_due, { day: '2-digit', month: 'short' })}
                        {isServiceDue(machine) && <Wrench size={14} className="inline ml-1" />}
                      </span>
                    ) : '-'}
                  </TableCell>
                  <TableCell>
                    {machine.next_calibration_due ? (
                      <span className={isCalibrationDue(machine) ? 'font-medium text-red-600' : 'text-slate-600'}>
                        {formatDateLabel(machine.next_calibration_due)}
                        {isCalibrationDue(machine) && <Gauge size={14} className="inline ml-1" />}
                      </span>
                    ) : '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={machine.is_active ? 'default' : 'secondary'}>
                      {machine.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleView(machine)} title="View" className="transition-all hover:bg-gray-100">
                      <Eye size={16} />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleEdit(machine)} title="Edit" className="transition-all hover:bg-gray-100">
                      <Pencil size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <Wrench className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-4 text-sm text-muted-foreground">No machines yet. Add the first production asset here.</p>
          <Button onClick={handleNewMachine} className="mt-4 bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
            + New Machine
          </Button>
        </div>
      ))}
    </div>
  )
}
