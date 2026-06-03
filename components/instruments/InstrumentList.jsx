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
import { Pencil, RefreshCw, Eye, ArrowLeft, Ruler, AlertTriangle } from 'lucide-react'
import InstrumentForm from './InstrumentForm'
import InstrumentView from './InstrumentView'

export default function InstrumentList() {
  const [instruments, setInstruments] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)

  useEffect(() => {
    fetchInstruments()
  }, [])

  useEffect(() => {
    const handleHashRoute = () => {
      const hash = window.location.hash.replace('#', '')
      if (hash.startsWith('instruments/')) {
        const parts = hash.split('/')
        const subPath = parts[1], action = parts[2]
        if (subPath === 'new') {
          setEditingItem(null); setViewingItem(null); setShowForm(true)
        } else if (subPath && !isNaN(parseInt(subPath))) {
          const instrument = instruments.find(i => i.id === parseInt(subPath))
          if (instrument) {
            if (action === 'edit') { setViewingItem(null); setEditingItem(instrument); setShowForm(true) }
            else { setShowForm(false); setEditingItem(null); setViewingItem(instrument) }
          }
        }
      }
    }
    if (instruments.length > 0) handleHashRoute()
    window.addEventListener('hashchange', handleHashRoute)
    return () => window.removeEventListener('hashchange', handleHashRoute)
  }, [instruments])

  const fetchInstruments = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/instruments')
      const data = await response.json()
      if (data.success) setInstruments(data.data || [])
    } catch (error) {
      console.error('Error:', error)
    }
    setLoading(false)
  }

  const handleView = (instrument) => { window.location.hash = `instruments/${instrument.id}`; setViewingItem(instrument); setShowForm(false); setEditingItem(null) }
  const handleEdit = (instrument) => { window.location.hash = `instruments/${instrument.id}/edit`; setEditingItem(instrument); setShowForm(true); setViewingItem(null) }
  const handleFormClose = () => { window.location.hash = 'instruments'; setShowForm(false); setEditingItem(null); fetchInstruments() }
  const handleViewClose = () => { window.location.hash = 'instruments'; setViewingItem(null) }
  const handleEditFromView = (instrument) => { window.location.hash = `instruments/${instrument.id}/edit`; setViewingItem(null); setEditingItem(instrument); setShowForm(true) }
  const handleNewInstrument = () => { window.location.hash = 'instruments/new'; setEditingItem(null); setViewingItem(null); setShowForm(true) }
  const handleBack = () => { window.location.hash = 'instruments'; setShowForm(false); setEditingItem(null); setViewingItem(null) }

  const getStatusColor = (status) => {
    switch (status) {
      case 'Active': return 'default'
      case 'Under Calibration': return 'outline'
      case 'Inactive': return 'secondary'
      case 'Condemned': return 'destructive'
      default: return 'default'
    }
  }

  const isCalibrationDue = (instrument) => instrument.next_calibration_due && new Date(instrument.next_calibration_due) <= new Date()
  const calibrationDueCount = instruments.filter(i => isCalibrationDue(i)).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Machine Management</p>
          <h1 className="text-2xl font-semibold text-slate-900">Instrument Master</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage measuring instruments, gauges, calibration due dates, and QC assets.</p>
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
              <Button onClick={fetchInstruments} variant="outline" disabled={loading} className="transition-all hover:-translate-y-0.5">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                <span className="ml-2">Refresh</span>
              </Button>
              <Button onClick={handleNewInstrument} className="bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
                + New Instrument
              </Button>
            </>
          )}
        </div>
        </div>
      </div>

      {/* Alert Banner */}
      {calibrationDueCount > 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-white p-6 text-red-600 shadow-sm">
          <AlertTriangle size={18} />
          <div>
            <p className="text-xl font-bold">{calibrationDueCount}</p>
            <p className="text-sm text-muted-foreground">instrument(s) due for calibration</p>
          </div>
        </div>
      )}

      {/* View */}
      {viewingItem && <InstrumentView instrument={viewingItem} onClose={handleViewClose} onEdit={handleEditFromView} />}

      {/* Form */}
      {showForm && (
        <InstrumentForm
          editingItem={editingItem}
          onClose={handleFormClose}
        />
      )}

      {/* Table */}
      {!showForm && !viewingItem && (
        loading ? (
          <div className="text-center py-12 bg-white rounded-lg border">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-sm text-muted-foreground">Loading instruments...</p>
          </div>
        ) : instruments.length > 0 ? (
          <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
            <Table>
              <TableHeader>
                <TableRow className="border-0 bg-gray-50 hover:bg-gray-50">
                  <TableHead>Code</TableHead>
                  <TableHead>Instrument Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Range</TableHead>
                  <TableHead>Last Calibration</TableHead>
                  <TableHead>Next Calibration Due</TableHead>
                  <TableHead>Record Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100">
                {instruments.map((instrument) => (
                  <TableRow key={instrument.id} className="border-0 hover:bg-gray-50">
                    <TableCell className="font-mono text-sm font-medium text-blue-600">{instrument.instrument_code}</TableCell>
                    <TableCell className="font-semibold">
                      {instrument.instrument_name}
                      {instrument.manufacturer && <span className="text-slate-400 font-normal ml-2">({instrument.manufacturer})</span>}
                    </TableCell>
                    <TableCell className="text-slate-600">{instrument.category || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(instrument.instrument_status)}>
                        {instrument.instrument_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-600 text-sm">{instrument.range_measurement || '-'}</TableCell>
                    <TableCell className="text-slate-600 text-sm">
                      {instrument.last_calibration_date
                        ? new Date(instrument.last_calibration_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                        : '-'}
                    </TableCell>
                    <TableCell>
                      {instrument.next_calibration_due ? (
                        <span className={isCalibrationDue(instrument) ? 'text-red-600 font-medium' : 'text-slate-600'}>
                          {new Date(instrument.next_calibration_due).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                          {isCalibrationDue(instrument) && <AlertTriangle size={14} className="inline ml-1" />}
                        </span>
                      ) : '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={instrument.is_active ? 'default' : 'secondary'}>
                        {instrument.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleView(instrument)} title="View" className="transition-all hover:bg-gray-100">
                        <Eye size={16} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleEdit(instrument)} title="Edit" className="transition-all hover:bg-gray-100">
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
            <Ruler className="mx-auto h-12 w-12 text-slate-400" />
            <p className="mt-4 text-sm text-muted-foreground">No instruments yet. Add the first measuring asset here.</p>
            <Button onClick={handleNewInstrument} className="mt-4 bg-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-700">
              + New Instrument
            </Button>
          </div>
        )
      )}
    </div>
  )
}
