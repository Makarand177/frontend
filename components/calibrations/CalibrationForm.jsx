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
import { Plus, Trash2, Gauge, Upload, ExternalLink } from 'lucide-react'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'

export default function CalibrationForm({ editingRecord, onClose, viewMode }) {
  const [machines, setMachines] = useState([])
  const [instruments, setInstruments] = useState([])
  const [machineVendors, setMachineVendors] = useState([])
  const [selectedEquipment, setSelectedEquipment] = useState(null)
  const [loading, setLoading] = useState(false)
  const [reportFile, setReportFile] = useState(null)

  const [formData, setFormData] = useState({
    equipment_type: '',
    equipment_id: '',
    machine_vendor_id: '',
    calibration_date: todayDateInput(),
    next_calibration_due_date: '',
    calibration_agency: '',
    certificate_number: '',
    calibration_standard: '',
    result: 'Pass',
    notes: '',
    calibration_items: []
  })

  // Load equipment lists on mount
  useEffect(() => {
    fetchMachines()
    fetchInstruments()
    fetchMachineVendors()
  }, [])

  // Prefill from URL params
  useEffect(() => {
    const hash = window.location.hash
    if (hash.includes('?')) {
      const params = new URLSearchParams(hash.split('?')[1])
      const equipType = params.get('equipment_type')
      const equipId = params.get('equipment_id')
      if (equipType) setFormData(prev => ({ ...prev, equipment_type: equipType }))
      if (equipId) setFormData(prev => ({ ...prev, equipment_id: String(equipId) }))
    }
  }, [])

  // Prefill from editingRecord
  useEffect(() => {
    if (editingRecord) {
      if (editingRecord.id) {
        fetchCalibrationRecord(editingRecord.id)
      } else if (editingRecord.prefill_equipment_type) {
        setFormData(prev => ({
          ...prev,
          equipment_type: editingRecord.prefill_equipment_type,
          equipment_id: editingRecord.prefill_equipment_id ? String(editingRecord.prefill_equipment_id) : ''
        }))
      }
    }
  }, [editingRecord])

  // When equipment_id or type changes, autofill details
  useEffect(() => {
    if (formData.equipment_id && formData.equipment_type) {
      const list = formData.equipment_type === 'Machine' ? machines : instruments
      const idField = formData.equipment_type === 'Machine' ? 'id' : 'id'
      const found = list.find(e => String(e.id) === String(formData.equipment_id))
      setSelectedEquipment(found || null)
    } else {
      setSelectedEquipment(null)
    }
  }, [formData.equipment_id, formData.equipment_type, machines, instruments])

  const fetchMachines = async () => {
    try {
      const res = await fetch('/api/machines')
      const data = await res.json()
      if (data.success) setMachines(data.data || [])
    } catch (err) { console.error('Error fetching machines:', err) }
  }

  const fetchInstruments = async () => {
    try {
      const res = await fetch('/api/instruments')
      const data = await res.json()
      if (data.success) setInstruments(data.data || [])
    } catch (err) { console.error('Error fetching instruments:', err) }
  }

  const fetchMachineVendors = async () => {
    try {
      const res = await fetch('/api/machine-vendors')
      const data = await res.json()
      if (data.success) setMachineVendors(data.data || [])
    } catch (err) { console.error('Error fetching machine vendors:', err) }
  }

  const fetchCalibrationRecord = async (id) => {
    try {
      const res = await fetch(`/api/calibrations/${id}`)
      const data = await res.json()
      if (data.success) {
        const r = data.data
        setFormData({
          equipment_type: r.equipment_type,
          equipment_id: String(r.equipment_id),
          machine_vendor_id: r.machine_vendor_id ? String(r.machine_vendor_id) : '',
          calibration_date: toDateInputValue(r.calibration_date),
          next_calibration_due_date: toDateInputValue(r.next_calibration_due_date),
          calibration_agency: r.calibration_agency || '',
          certificate_number: r.certificate_number || '',
          calibration_standard: r.calibration_standard || '',
          result: r.result || 'Pass',
          notes: r.notes || '',
          calibration_items: r.calibration_items || []
        })
      }
    } catch (err) { console.error('Error fetching calibration record:', err) }
  }

  const addLineItem = () => {
    setFormData(prev => ({
      ...prev,
      calibration_items: [...prev.calibration_items, {
        description: '', parameter: '', observed_value: '',
        standard_value: '', deviation: '', cost: '', gst_percent: '', total_amount: ''
      }]
    }))
  }

  const removeLineItem = (idx) => {
    setFormData(prev => ({
      ...prev,
      calibration_items: prev.calibration_items.filter((_, i) => i !== idx)
    }))
  }

  const updateLineItem = (idx, field, value) => {
    setFormData(prev => {
      const items = [...prev.calibration_items]
      items[idx] = { ...items[idx], [field]: value }
      const cost = parseFloat(items[idx].cost) || 0
      const gstPercent = parseFloat(items[idx].gst_percent) || 0
      items[idx].total_amount = (cost + cost * (gstPercent / 100)).toFixed(2)
      return { ...prev, calibration_items: items }
    })
  }

  const grandTotal = formData.calibration_items.reduce((sum, item) => sum + (parseFloat(item.total_amount) || 0), 0)
  const hasCalibrationItems = formData.calibration_items.length > 0

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.equipment_type) { toast.warning('Please select Machine or Instrument.'); return }
    if (!formData.equipment_id) { toast.warning('Please select the equipment.'); return }
    if (!formData.calibration_date) { toast.warning('Please enter a calibration date.'); return }
    if (!hasCalibrationItems) { toast.warning('Please add at least 1 calibration line item before saving.'); return }

    setLoading(true)
    try {
      const isEdit = editingRecord && editingRecord.id
      const url = isEdit
        ? `/api/calibrations/${editingRecord.id}`
        : '/api/calibrations'

      // Use FormData for file upload support
      const fd = new FormData()
      Object.keys(formData).forEach(k => {
        if (k === 'calibration_items') {
          fd.append('calibration_items', JSON.stringify(formData[k]))
        } else {
          fd.append(k, formData[k])
        }
      })
      if (reportFile) fd.append('report_file', reportFile)

      const res = await fetch(url, { method: isEdit ? 'PUT' : 'POST', body: fd })
      const data = await res.json()
      if (data.success) {
        toast.success(isEdit ? 'Calibration record updated!' : `Calibration record created: ${data.data?.calibration_number}`)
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

  const equipmentList = formData.equipment_type === 'Machine' ? machines : instruments
  const nameField = formData.equipment_type === 'Machine' ? 'machine_name' : 'instrument_name'
  const codeField = formData.equipment_type === 'Machine' ? 'machine_code' : 'instrument_code'

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <CardTitle className="flex items-center gap-2 text-2xl font-semibold">
          <Gauge size={20} />
          {viewMode
            ? `View Calibration - ${editingRecord?.calibration_number}`
            : isEdit
              ? `Edit Calibration - ${editingRecord?.calibration_number}`
              : 'New Machine / Instrument Calibration Record'}
        </CardTitle>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
            Back
          </Button>
          {!viewMode && (
            <Button type="submit" form="calibration-form" disabled={loading || !hasCalibrationItems} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              {loading ? 'Saving...' : isEdit ? 'Update Record' : 'Save Calibration Record'}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-2">
        <form id="calibration-form" onSubmit={handleSubmit} className="space-y-6">

          {/* Step 1: Equipment Type Dropdown */}
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <Label className="mb-2 block">Machine / Instrument *</Label>
              <Select
                value={formData.equipment_type}
                onValueChange={(val) => setFormData(prev => ({ ...prev, equipment_type: val, equipment_id: '' }))}
                disabled={isEdit || viewMode}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Machine">Machine</SelectItem>
                  <SelectItem value="Instrument">Instrument</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Step 2: Equipment Selection */}
            {formData.equipment_type && (
              <div className="md:col-span-2">
                <Label className="mb-2 block">{formData.equipment_type} *</Label>
                <SearchablePicker
                  items={equipmentList}
                  value={formData.equipment_id}
                  placeholder={`Search ${formData.equipment_type.toLowerCase()}...`}
                  searchPlaceholder={`Search ${formData.equipment_type.toLowerCase()}s`}
                  onSelect={(value) => setFormData(prev => ({ ...prev, equipment_id: value }))}
                  getLabel={(item) => `${item[codeField] ? `${item[codeField]} - ` : ''}${item[nameField] || ''}`}
                  getSearchText={(item) => `${item[codeField] || ''} ${item[nameField] || ''} ${item.category || ''} ${item.location || ''}`}
                  getSubtext={(item) => [item.category, item.location].filter(Boolean).join(' | ')}
                  disabled={isEdit || viewMode}
                  className={isEdit || viewMode ? 'bg-slate-100' : ''}
                />
              </div>
            )}
          </div>
          </div>

          {/* Auto-filled Equipment Details */}
          {selectedEquipment && (
            <div className="rounded-xl bg-gray-50 p-6">
              <h4 className="text-lg font-medium text-slate-900">{formData.equipment_type} Details</h4>
              <div className="mt-6 grid grid-cols-2 gap-6 text-sm md:grid-cols-3">
                <div><span className="text-slate-500">Name:</span> <span className="font-medium">{selectedEquipment[nameField]}</span></div>
                <div><span className="text-slate-500">Category:</span> <span className="font-medium">{selectedEquipment.category || '-'}</span></div>
                <div><span className="text-slate-500">Model:</span> <span className="font-medium">{selectedEquipment.model || '-'}</span></div>
                <div><span className="text-slate-500">Serial No:</span> <span className="font-mono font-medium">{selectedEquipment.serial_number || '-'}</span></div>
                <div><span className="text-slate-500">Location:</span> <span className="font-medium">{selectedEquipment.location || '-'}</span></div>
                {formData.equipment_type === 'Instrument' && selectedEquipment.range_measurement && (
                  <div><span className="text-slate-500">Range:</span> <span className="font-medium">{selectedEquipment.range_measurement}</span></div>
                )}
              </div>
            </div>
          )}

          {/* Calibration Details */}
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <Label className="mb-2 block">Calibration Date *</Label>
              <Input type="date" value={formData.calibration_date}
                onChange={(e) => setFormData(prev => ({ ...prev, calibration_date: e.target.value }))}
                required disabled={viewMode} />
            </div>
            <div>
              <Label className="mb-2 block">Next Calibration Due Date</Label>
              <Input type="date" value={formData.next_calibration_due_date}
                onChange={(e) => setFormData(prev => ({ ...prev, next_calibration_due_date: e.target.value }))}
                disabled={viewMode} />
              <p className="text-xs text-slate-500 mt-1">Auto-updates Calibration Date on the {formData.equipment_type || 'equipment'} record</p>
            </div>
            <div>
              <Label className="mb-2 block">Result</Label>
              <Select value={formData.result}
                onValueChange={(val) => setFormData(prev => ({ ...prev, result: val }))}
                disabled={viewMode}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pass">Pass</SelectItem>
                  <SelectItem value="Conditional Pass">Conditional Pass</SelectItem>
                  <SelectItem value="Fail">Fail</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-2 block">Calibration Agency</Label>
              <Input value={formData.calibration_agency}
                onChange={(e) => setFormData(prev => ({ ...prev, calibration_agency: e.target.value }))}
                placeholder="e.g., NABL Lab Name" disabled={viewMode} />
            </div>
            <div>
              <Label className="mb-2 block">Machine Vendor (Calibrated By)</Label>
              <Select
                key={machineVendors.length ? 'v-loaded' : 'v-loading'}
                value={formData.machine_vendor_id ? String(formData.machine_vendor_id) : 'none'}
                onValueChange={(val) => setFormData(prev => ({ ...prev, machine_vendor_id: val === 'none' ? '' : val }))}
                disabled={viewMode}
              >
                <SelectTrigger><SelectValue placeholder="Select vendor (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {machineVendors.map(v => (
                    <SelectItem key={v.id} value={String(v.id)}>{v.vendor_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-2 block">Certificate Number</Label>
              <Input value={formData.certificate_number}
                onChange={(e) => setFormData(prev => ({ ...prev, certificate_number: e.target.value }))}
                placeholder="e.g., CAL/2026/1234" disabled={viewMode} />
            </div>
            <div>
              <Label className="mb-2 block">Calibration Standard Used</Label>
              <Input value={formData.calibration_standard}
                onChange={(e) => setFormData(prev => ({ ...prev, calibration_standard: e.target.value }))}
                placeholder="e.g., IS 2967, NPL Traceable" disabled={viewMode} />
            </div>
          </div>
          </div>

          {/* Line Items Table */}
          <div className="rounded-xl bg-gray-50 p-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-slate-900">Calibration Details / Cost Breakdown</h3>
              {!viewMode && (
                <Button type="button" onClick={addLineItem} size="sm" variant="outline" className="transition-all hover:-translate-y-0.5">
                  <Plus size={14} className="mr-2" />
                  Add Line Item
                </Button>
              )}
            </div>

            {!viewMode && !hasCalibrationItems && (
              <div className="rounded-xl bg-red-50 p-6 text-sm text-red-600">
                Add at least 1 calibration line item to save this record.
              </div>
            )}

            {hasCalibrationItems && (
              <div className="overflow-x-auto rounded-xl bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left p-3 font-medium text-slate-600">Description</th>
                      <th className="text-left p-3 font-medium text-slate-600">Parameter</th>
                      <th className="text-left p-3 font-medium text-slate-600">Observed Value</th>
                      <th className="text-left p-3 font-medium text-slate-600">Standard Value</th>
                      <th className="text-left p-3 font-medium text-slate-600">Deviation</th>
                      <th className="text-left p-3 w-28 font-medium text-slate-600">Cost (Rs.)</th>
                      <th className="text-left p-3 w-24 font-medium text-slate-600">GST (%)</th>
                      <th className="text-right p-3 w-28 font-medium text-slate-600">Total (Rs.)</th>
                      {!viewMode && <th className="p-3 w-10"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {formData.calibration_items.map((item, idx) => (
                      <tr key={idx} className="border-t hover:bg-gray-50">
                        <td className="p-2">
                          <Input value={item.description}
                            onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                            placeholder="e.g., Length Calibration" disabled={viewMode} />
                        </td>
                        <td className="p-2">
                          <Input value={item.parameter}
                            onChange={(e) => updateLineItem(idx, 'parameter', e.target.value)}
                            placeholder="e.g., Zero Error" disabled={viewMode} />
                        </td>
                        <td className="p-2">
                          <Input value={item.observed_value}
                            onChange={(e) => updateLineItem(idx, 'observed_value', e.target.value)}
                            placeholder="e.g., 0.02mm" disabled={viewMode} />
                        </td>
                        <td className="p-2">
                          <Input value={item.standard_value}
                            onChange={(e) => updateLineItem(idx, 'standard_value', e.target.value)}
                            placeholder="e.g., 0.00mm" disabled={viewMode} />
                        </td>
                        <td className="p-2">
                          <Input value={item.deviation}
                            onChange={(e) => updateLineItem(idx, 'deviation', e.target.value)}
                            placeholder="e.g., +0.02mm" disabled={viewMode} />
                        </td>
                        <td className="p-2">
                          <Input type="number" value={item.cost}
                            onChange={(e) => updateLineItem(idx, 'cost', e.target.value)}
                            className="text-right" placeholder="0.00" disabled={viewMode} />
                        </td>
                        <td className="p-2">
                          <Input type="number" value={item.gst_percent}
                            onChange={(e) => updateLineItem(idx, 'gst_percent', e.target.value)}
                            className="text-right" placeholder="18" disabled={viewMode} />
                        </td>
                        <td className="p-2 text-right font-medium w-28">
                          Rs. {parseFloat(item.total_amount || 0).toFixed(2)}
                        </td>
                        {!viewMode && (
                          <td className="p-2">
                            <Button type="button" variant="ghost" size="sm" onClick={() => removeLineItem(idx)}>
                              <Trash2 size={14} className="text-red-500" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="border-t bg-slate-50 font-semibold">
                      <td colSpan={7} className="p-3 text-right text-slate-700">Grand Total:</td>
                      <td className="p-3 text-right font-bold text-slate-900">{formatCurrency(grandTotal)}</td>
                      {!viewMode && <td></td>}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </div>

          {/* PDF Upload */}
          <div className="rounded-xl bg-gray-50 p-6">
            <Label className="mb-2 block">
              <Upload size={14} className="inline mr-2" />
              Calibration Report (PDF / Image)
              {editingRecord?.report_file_path && (
                <button
                  type="button"
                  className="ml-3 text-blue-600 underline text-sm font-normal inline-flex items-center gap-1"
                  onClick={() => {
                    openProtectedFile('calibrations', editingRecord.id, 'report').catch((error) => {
                      toast.error(`Unable to open calibration report: ${error.message}`)
                    })
                  }}
                >
                  <ExternalLink size={12} />View Existing Report
                </button>
              )}
            </Label>
            {!viewMode && (
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setReportFile(e.target.files[0])}
                className="cursor-pointer" />
            )}
            {viewMode && !editingRecord?.report_file_path && <p className="text-slate-400 text-sm">No report uploaded.</p>}
            <p className="text-xs text-slate-500 mt-1">Upload the calibration certificate received from the third-party agency. Max 20MB (PDF, JPG, PNG).</p>
          </div>

          {/* Notes */}
          <div className="rounded-xl bg-gray-50 p-6">
            <Label className="mb-2 block">Notes (Optional)</Label>
            <Textarea value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Any observations, remarks, or follow-up actions..."
              rows={3} disabled={viewMode} />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap justify-start gap-3 pt-6">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              Back
            </Button>
            {!viewMode && (
              <Button type="submit" disabled={loading || !hasCalibrationItems} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
                {loading ? 'Saving...' : isEdit ? 'Update Record' : 'Save Calibration Record'}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
