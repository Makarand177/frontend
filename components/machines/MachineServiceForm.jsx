'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import SearchablePicker from '@/components/ui/SearchablePicker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, Trash2, Wrench } from 'lucide-react'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

export default function MachineServiceForm({ editingRecord, onClose, viewMode }) {
  const [machines, setMachines] = useState([])
  const [machineVendors, setMachineVendors] = useState([])
  const [selectedMachine, setSelectedMachine] = useState(null)
  const [loading, setLoading] = useState(false)
  // dataLoaded prevents rendering stale blanks in view mode while async fetch is in-flight
  const [dataLoaded, setDataLoaded] = useState(!editingRecord?.id)

  const [formData, setFormData] = useState({
    machine_id: '',
    machine_vendor_id: '',
    other_vendor_name: '',
    service_date: todayDateInput(),
    next_service_due_date: '',
    notes: '',
    service_items: []
  })

  // When machine_id changes, autofill machine details
  useEffect(() => {
    if (formData.machine_id && machines.length > 0) {
      const m = machines.find(m => String(m.id) === String(formData.machine_id))
      setSelectedMachine(m || null)
    } else {
      setSelectedMachine(null)
    }
  }, [formData.machine_id, machines])

  async function fetchMachines() {
    try {
      const res = await fetch('/api/machines')
      const data = await res.json()
      if (data.success) setMachines(data.data || [])
    } catch (err) {
      console.error('Error fetching machines:', err)
    }
  }

  async function fetchMachineVendors() {
    try {
      const res = await fetch('/api/machine-vendors')
      const data = await res.json()
      if (data.success) setMachineVendors(data.data || [])
    } catch (err) {
      console.error('Error fetching machine vendors:', err)
    }
  }

  async function fetchServiceRecord(id) {
    try {
      const res = await fetch(`/api/machine-services/${id}`)
      const data = await res.json()
      if (data.success) {
        const r = data.data
        setFormData({
          machine_id: String(r.machine_id),
          machine_vendor_id: r.machine_vendor_id ? String(r.machine_vendor_id) : (r.other_vendor_name ? 'OTHER' : ''),
          other_vendor_name: r.other_vendor_name || '',
          service_date: toDateInputValue(r.service_date),
          next_service_due_date: toDateInputValue(r.next_service_due_date),
          notes: r.notes || '',
          service_items: r.service_items || []
        })
        setDataLoaded(true)
      }
    } catch (err) {
      console.error('Error fetching service record:', err)
    }
  }

  // Load machines on mount
  useEffect(() => {
    fetchMachines()
    fetchMachineVendors()
  }, [])

  // Handle prefill from URL param (most bulletproof way for hard-refreshes)
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('?')) {
      const params = new URLSearchParams(hash.split('?')[1])
      const mId = params.get('machine_id')
      if (mId) {
        setFormData(prev => ({ ...prev, machine_id: String(mId) }))
      }
    }
  }, [])

  // Handle prefill from editingRecord
  useEffect(() => {
    if (editingRecord) {
      if (editingRecord.id) {
        // Editing an existing record
        fetchServiceRecord(editingRecord.id)
      } else if (editingRecord.prefill_machine_id) {
        setFormData(prev => ({ ...prev, machine_id: String(editingRecord.prefill_machine_id) }))
      }
    }
  }, [editingRecord])

  const addServiceItem = () => {
    setFormData(prev => ({
      ...prev,
      service_items: [...prev.service_items, { part_name: '', operation_performed: '', cost: '', gst_amount: '', total_amount: '' }]
    }))
  }

  const removeServiceItem = (idx) => {
    setFormData(prev => ({
      ...prev,
      service_items: prev.service_items.filter((_, i) => i !== idx)
    }))
  }

  const updateServiceItem = (idx, field, value) => {
    setFormData(prev => {
      const items = [...prev.service_items]
      items[idx] = { ...items[idx], [field]: value }
      
      // Recalculate total_amount for this row using percentage for GST
      const cost = parseFloat(items[idx].cost) || 0
      const gstPercent = parseFloat(items[idx].gst_amount) || 0  // Reusing gst_amount database field to store the percentage value
      const totalGstValue = cost * (gstPercent / 100)
      
      items[idx].total_amount = (cost + totalGstValue).toFixed(2)
      return { ...prev, service_items: items }
    })
  }

  const grandTotal = formData.service_items.reduce((sum, item) => sum + (parseFloat(item.total_amount) || 0), 0)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.machine_id) { toast.warning('Please select a machine.'); return }
    if (!formData.service_date) { toast.warning('Please enter a service date.'); return }
    if (!formData.machine_vendor_id) { toast.warning('Please select a Machine Vendor. It is mandatory.'); return }
    if (formData.machine_vendor_id === 'OTHER' && !formData.other_vendor_name.trim()) {
      toast.warning('Please enter the vendor / person name.'); return
    }
    if (!formData.service_items.length) { toast.warning('Please add at least one Service Detail line item.'); return }


    setLoading(true)
    try {
      const isEdit = editingRecord && editingRecord.id
      const url = isEdit
        ? `/api/machine-services/${editingRecord.id}`
        : '/api/machine-services'

      const isOther = formData.machine_vendor_id === 'OTHER'
      const payload = {
        ...formData,
        machine_vendor_id: isOther ? null : (formData.machine_vendor_id || null),
        other_vendor_name: isOther ? formData.other_vendor_name.trim() : null,
        service_items: formData.service_items
      }

      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (data.success) {
        toast.success(isEdit ? 'Service record updated!' : `Service record created: ${data.data?.service_number}`)
        onClose()
      } else {
        toast.error(data.error)
      }
    } catch (err) {
      toast.error(err.message)
    }
    setLoading(false)
  }

  const isEdit = editingRecord && editingRecord.id
  const formatCurrency = (v) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(v || 0)

  // Don't render form until record data is loaded (prevents blank view mode flash)
  if (!dataLoaded) {
    return (
      <Card className="rounded-xl bg-white shadow-sm">
        <CardContent className="flex items-center justify-center p-6">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
            <p className="text-slate-500 mt-3">Loading record...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <CardTitle className="flex items-center gap-2 text-2xl font-semibold">
          <Wrench size={20} />
          {viewMode ? `View Service Record - ${editingRecord?.service_number}` : isEdit ? `Edit Service Record - ${editingRecord?.service_number}` : 'New Machine Servicing / AMC Record'}
        </CardTitle>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
            Back
          </Button>
          {!viewMode && (
            <Button type="submit" form="machine-service-form" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              {loading ? 'Saving...' : isEdit ? 'Update Record' : 'Save Service Record'}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-2">
        <form id="machine-service-form" onSubmit={handleSubmit} className="space-y-6">

          {/* Machine Selection + Vendor */}
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label className="mb-2 block">Machine *</Label>
              <SearchablePicker
                items={machines}
                value={formData.machine_id}
                placeholder="Search machine"
                searchPlaceholder="Search machines"
                onSelect={(value) => setFormData(prev => ({ ...prev, machine_id: value }))}
                getLabel={(item) => `${item.machine_code ? `${item.machine_code} - ` : ''}${item.machine_name || ''}`}
                getSearchText={(item) => `${item.machine_code || ''} ${item.machine_name || ''} ${item.category || ''} ${item.location || ''}`}
                getSubtext={(item) => [item.category, item.location].filter(Boolean).join(' | ')}
                disabled={viewMode}
                className={viewMode ? 'bg-slate-100' : ''}
              />
            </div>
            <div>
              <Label className="mb-2 block">Machine Vendor (Servicing By)</Label>
              <div className="flex gap-2 items-start">
                <Select
                  key={machineVendors.length ? 'v-loaded' : 'v-loading'}
                  value={formData.machine_vendor_id ? String(formData.machine_vendor_id) : 'none'}
                  onValueChange={(val) => setFormData(prev => ({ ...prev, machine_vendor_id: val === 'none' ? '' : val, other_vendor_name: '' }))}
                  disabled={viewMode}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select vendor (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {machineVendors.map(v => (
                      <SelectItem key={v.id} value={String(v.id)}>{v.vendor_name}</SelectItem>
                    ))}
                    <SelectItem value="OTHER">Other (enter name)</SelectItem>
                  </SelectContent>
                </Select>
                {formData.machine_vendor_id === 'OTHER' && (
                  <Input
                    className="flex-1"
                    placeholder="e.g. Ramlal Patel"
                    value={formData.other_vendor_name}
                    onChange={e => setFormData(prev => ({ ...prev, other_vendor_name: e.target.value }))}
                    disabled={viewMode}
                    autoFocus
                  />
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Auto-filled Machine Details */}
          {selectedMachine && (
            <div className="rounded-xl bg-gray-50 p-6">
              <h4 className="text-lg font-medium text-slate-900">Machine Details</h4>
              <div className="mt-6 grid grid-cols-2 gap-6 text-sm md:grid-cols-3">
                <div><span className="text-slate-500">Name:</span> <span className="font-medium">{selectedMachine.machine_name}</span></div>
                <div><span className="text-slate-500">Category:</span> <span className="font-medium">{selectedMachine.category || '-'}</span></div>
                <div><span className="text-slate-500">Model:</span> <span className="font-medium">{selectedMachine.model || '-'}</span></div>
                <div><span className="text-slate-500">Serial No:</span> <span className="font-mono font-medium">{selectedMachine.serial_number || '-'}</span></div>
                <div><span className="text-slate-500">Location:</span> <span className="font-medium">{selectedMachine.location || '-'}</span></div>
                <div><span className="text-slate-500">Status:</span> <span className="font-medium">{selectedMachine.machine_status}</span></div>
              </div>
            </div>
          )}

          {/* Service Dates */}
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <Label className="mb-2 block">Service Date *</Label>
              <Input
                type="date"
                value={formData.service_date}
                onChange={(e) => setFormData(prev => ({ ...prev, service_date: e.target.value }))}
                required
                disabled={viewMode}
              />
            </div>
            <div>
              <Label className="mb-2 block">Next Service Due Date</Label>
              <Input
                type="date"
                value={formData.next_service_due_date}
                onChange={(e) => setFormData(prev => ({ ...prev, next_service_due_date: e.target.value }))}
                disabled={viewMode}
              />
              <p className="text-xs text-slate-500 mt-1">This will auto-update the Next Service Due date in Machine Master</p>
            </div>
          </div>
          </div>

          {/* Service Items Table */}
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-slate-900">Service Details</h3>
              {!viewMode && (
                <Button type="button" onClick={addServiceItem} size="sm" variant="outline" className="transition-all hover:-translate-y-0.5">
                  <Plus size={14} className="mr-2" />
                  Add Service Detail
                </Button>
              )}
            </div>

            {formData.service_items.length > 0 && (
              <div className="overflow-x-auto rounded-xl bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left p-3 font-medium text-slate-600">Part Name</th>
                      <th className="text-left p-3 font-medium text-slate-600">Operation Performed</th>
                      <th className="text-left p-3 w-32 font-medium text-slate-600">Cost (Rs.)</th>
                      <th className="text-left p-3 w-32 font-medium text-slate-600">GST (%)</th>
                      <th className="text-right p-3 w-32 font-medium text-slate-600">Total (Rs.)</th>
                      {!viewMode && <th className="p-3 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {formData.service_items.map((item, idx) => (
                      <tr key={idx} className="border-t hover:bg-gray-50">
                        <td className="p-2">
                          <Input
                            value={item.part_name}
                            onChange={(e) => updateServiceItem(idx, 'part_name', e.target.value)}
                            placeholder="e.g., Spindle Belt"
                            disabled={viewMode}
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            value={item.operation_performed}
                            onChange={(e) => updateServiceItem(idx, 'operation_performed', e.target.value)}
                            placeholder="e.g., Belt replaced"
                            disabled={viewMode}
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            value={item.cost}
                            onChange={(e) => updateServiceItem(idx, 'cost', e.target.value)}
                            className="w-full text-right"
                            placeholder="0.00"
                            disabled={viewMode}
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            value={item.gst_amount}
                            onChange={(e) => updateServiceItem(idx, 'gst_amount', e.target.value)}
                            className="w-full text-right"
                            placeholder="e.g. 18"
                            disabled={viewMode}
                          />
                        </td>
                        <td className="p-2 text-right font-medium w-32">
                          Rs. {parseFloat(item.total_amount || 0).toFixed(2)}
                        </td>
                        {!viewMode && (
                          <td className="p-2">
                            <Button type="button" variant="ghost" size="sm" onClick={() => removeServiceItem(idx)}>
                              <Trash2 size={14} className="text-red-500" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="border-t bg-slate-50 font-semibold">
                      <td colSpan={4} className="p-3 text-right text-slate-700">Grand Total:</td>
                      <td className="p-3 text-right font-bold text-slate-900">{formatCurrency(grandTotal)}</td>
                      {!viewMode && <td></td>}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </div>

          {/* Notes */}
          <div className="rounded-xl bg-gray-50 p-6">
            <Label className="mb-2 block">Notes (Optional)</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="e.g., Oil changed, belts replaced, overall condition good"
              rows={3}
              disabled={viewMode}
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap justify-start gap-3 pt-6">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              Back
            </Button>
            {!viewMode && (
              <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                {loading ? 'Saving...' : isEdit ? 'Update Record' : 'Save Service Record'}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

