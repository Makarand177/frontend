'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Info, Ruler } from 'lucide-react'
import { toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

export default function InstrumentForm({ editingItem, onClose }) {
  const [formData, setFormData] = useState({
    instrument_name: '',
    category: '',
    manufacturer: '',
    model: '',
    serial_number: '',
    range_measurement: '',
    least_count: '',
    accuracy: '',
    location: '',
    purchase_year: '',
    purchase_cost: '',
    instrument_status: 'Active',
    installation_date: '',
    warranty_expiry_date: '',
    last_calibration_date: '',
    calibration_interval_days: '',
    calibration_agency: '',
    notes: ''
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (editingItem) {
      setFormData({
        instrument_name: editingItem.instrument_name || '',
        category: editingItem.category || '',
        manufacturer: editingItem.manufacturer || '',
        model: editingItem.model || '',
        serial_number: editingItem.serial_number || '',
        range_measurement: editingItem.range_measurement || '',
        least_count: editingItem.least_count || '',
        accuracy: editingItem.accuracy || '',
        location: editingItem.location || '',
        purchase_year: editingItem.purchase_year || '',
        purchase_cost: editingItem.purchase_cost || '',
        instrument_status: editingItem.instrument_status || 'Active',
        installation_date: toDateInputValue(editingItem.installation_date),
        warranty_expiry_date: toDateInputValue(editingItem.warranty_expiry_date),
        last_calibration_date: toDateInputValue(editingItem.last_calibration_date),
        calibration_interval_days: editingItem.calibration_interval_days || '',
        calibration_agency: editingItem.calibration_agency || '',
        notes: editingItem.notes || ''
      })
    }
  }, [editingItem])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const url = editingItem
        ? `/api/instruments/${editingItem.id}`
        : '/api/instruments'
      const method = editingItem ? 'PUT' : 'POST'
      const dataToSend = {
        ...formData,
        purchase_year: formData.purchase_year === '' ? null : parseInt(formData.purchase_year),
        purchase_cost: formData.purchase_cost === '' ? null : parseFloat(formData.purchase_cost),
        calibration_interval_days: formData.calibration_interval_days === '' ? null : parseInt(formData.calibration_interval_days),
        installation_date: formData.installation_date || null,
        warranty_expiry_date: formData.warranty_expiry_date || null,
        last_calibration_date: formData.last_calibration_date || null,
      }
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSend)
      })
      const data = await response.json()
      if (data.success) {
        toast.success(data.message)
        onClose()
      } else {
        toast.error(data.error)
      }
    } catch (error) {
      toast.error(error.message)
    }
    setLoading(false)
  }

  const FieldLabel = ({ label, tooltip, required }) => (
    <Label className="flex items-center gap-2 mb-2">
      {label}{required && <span className="text-red-500">*</span>}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Info size={14} className="text-slate-400 cursor-help" />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </Label>
  )

  const instrumentCategories = [
    'Dimensional', 'Pressure', 'Temperature', 'Electrical', 'Weight & Mass',
    'Flow', 'Torque', 'Surface Roughness', 'Hardness', 'Optical', 'Other'
  ]

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <CardTitle className="flex items-center gap-2 text-2xl font-semibold">
          <Ruler size={20} />
          {editingItem ? 'Edit Instrument' : 'Add New Instrument'}
        </CardTitle>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
          <Button type="submit" form="instrument-form" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
            {loading ? 'Saving...' : (editingItem ? 'Update Instrument' : 'Add Instrument')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-2">
        <form id="instrument-form" onSubmit={handleSubmit} className="space-y-6">

          {/* Section: Identity */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Identity & Categorization</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <FieldLabel label="Instrument Name" tooltip="Descriptive name (e.g., Vernier Caliper 150mm, Digital Micrometer)" required />
                <Input required value={formData.instrument_name}
                  onChange={(e) => setFormData({ ...formData, instrument_name: e.target.value })}
                  placeholder="e.g., Vernier Caliper 150mm" />
              </div>

              <div>
                <FieldLabel label="Category" tooltip="Instrument type for filtering and grouping." required />
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                  <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    {instrumentCategories.map(cat => (<SelectItem key={cat} value={cat}>{cat}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <FieldLabel label="Manufacturer" tooltip="Make/brand of the instrument (e.g., Mitutoyo, Starrett)." />
                <Input value={formData.manufacturer}
                  onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                  placeholder="e.g., Mitutoyo, Starrett" />
              </div>

              <div>
                <FieldLabel label="Model" tooltip="Specific model number." />
                <Input value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="e.g., 530-312" />
              </div>

              <div>
                <FieldLabel label="Serial Number" tooltip="Unique serial number. Required for calibration certificate tracking." />
                <Input value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  placeholder="Instrument serial number" />
              </div>

              <div>
                <FieldLabel label="Location" tooltip="Where is this instrument stored/used? (e.g., QC Lab, Inspection Bay)" />
                <Input value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g., QC Lab, Bay 2" />
              </div>
            </div>
          </div>

          {/* Section: Technical Specs */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Technical Specifications</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-4">
              <div>
                <FieldLabel label="Measurement Range" tooltip="e.g., 0-150mm, 0-25mm, 0-300C" />
                <Input value={formData.range_measurement}
                  onChange={(e) => setFormData({ ...formData, range_measurement: e.target.value })}
                  placeholder="e.g., 0-150mm" />
              </div>

              <div>
                <FieldLabel label="Least Count" tooltip="Smallest value the instrument can measure (e.g., 0.02mm, 0.001mm)" />
                <Input value={formData.least_count}
                  onChange={(e) => setFormData({ ...formData, least_count: e.target.value })}
                  placeholder="e.g., 0.02mm" />
              </div>

              <div>
                <FieldLabel label="Accuracy" tooltip="Accuracy class or tolerance (e.g., +/-0.05mm, Class 1)" />
                <Input value={formData.accuracy}
                  onChange={(e) => setFormData({ ...formData, accuracy: e.target.value })}
                  placeholder="e.g., +/-0.05mm" />
              </div>

              <div>
                <FieldLabel label="Status" tooltip="Current status of the instrument." />
                <Select value={formData.instrument_status}
                  onValueChange={(value) => setFormData({ ...formData, instrument_status: value })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Under Calibration">Under Calibration</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                    <SelectItem value="Condemned">Condemned</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <FieldLabel label="Purchase Year" tooltip="Year of purchase for asset tracking." />
                <Input type="number" min="1900" max="2100" value={formData.purchase_year}
                  onChange={(e) => setFormData({ ...formData, purchase_year: e.target.value })}
                  placeholder="e.g., 2022" />
              </div>

              <div>
                <FieldLabel label="Purchase Cost (Rs.)" tooltip="Original purchase price for asset valuation." />
                <Input type="number" min="0" value={formData.purchase_cost}
                  onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                  placeholder="e.g., 5000" />
              </div>

              <div>
                <FieldLabel label="Installation Date" tooltip="Date instrument was put into service." />
                <Input type="date" value={formData.installation_date}
                  onChange={(e) => setFormData({ ...formData, installation_date: e.target.value })} />
              </div>

              <div>
                <FieldLabel label="Warranty Expiry" tooltip="When does the manufacturer warranty expire?" />
                <Input type="date" value={formData.warranty_expiry_date}
                  onChange={(e) => setFormData({ ...formData, warranty_expiry_date: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Section: Calibration */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Calibration Details</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <FieldLabel label="Last Calibration Date" tooltip="When was this instrument last calibrated?" />
                <Input type="date" value={formData.last_calibration_date}
                  onChange={(e) => setFormData({ ...formData, last_calibration_date: e.target.value })} />
              </div>

              <div>
                <FieldLabel label="Calibration Interval (Days)" tooltip="How often should this instrument be calibrated? (e.g., 365 for annual)" />
                <Input type="number" min="1" value={formData.calibration_interval_days}
                  onChange={(e) => setFormData({ ...formData, calibration_interval_days: e.target.value })}
                  placeholder="e.g., 365" />
              </div>

              <div>
                <FieldLabel label="Calibration Agency" tooltip="Name of the third-party calibration lab/agency." />
                <Input value={formData.calibration_agency}
                  onChange={(e) => setFormData({ ...formData, calibration_agency: e.target.value })}
                  placeholder="e.g., NABL Accredited Lab Name" />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="rounded-xl bg-gray-50 p-6">
            <Label className="mb-2 block">Notes (Optional)</Label>
            <Textarea value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any additional notes about this instrument..."
              rows={3} />
          </div>

          {/* Form Actions */}
          <div className="flex flex-wrap justify-start gap-3 pt-6">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
            <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              {loading ? 'Saving...' : (editingItem ? 'Update Instrument' : 'Add Instrument')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

