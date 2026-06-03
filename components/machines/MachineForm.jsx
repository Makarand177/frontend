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
import { Info } from 'lucide-react'
import { toDateInputValue } from './dateUtils'
import { toast, confirm } from '@/lib/feedback'

function buildFormData(machine = {}) {
  return {
    machine_name: machine.machine_name || '',
    category: machine.category || '',
    manufacturer: machine.manufacturer || '',
    model: machine.model || '',
    serial_number: machine.serial_number || '',
    operating_cost_per_hour: machine.operating_cost_per_hour || '',
    power_rating: machine.power_rating || '',
    power_rating_kw: machine.power_rating_kw || '',
    max_capacity: machine.max_capacity || '',
    installation_date: toDateInputValue(machine.installation_date),
    warranty_expiry_date: toDateInputValue(machine.warranty_expiry_date),
    purchase_year: machine.purchase_year || '',
    purchase_cost: machine.purchase_cost || '',
    machine_status: machine.machine_status || 'Available',
    last_service_date: toDateInputValue(machine.last_service_date),
    service_interval_days: machine.service_interval_days || '',
    service_interval_hours: machine.service_interval_hours || '',
    total_running_hours: machine.total_running_hours || '',
    amc_vendor_id: machine.amc_vendor_id == null ? '' : String(machine.amc_vendor_id),
    amc_expiry_date: toDateInputValue(machine.amc_expiry_date),
    amc_details: machine.amc_details || '',
    last_calibration_date: toDateInputValue(machine.last_calibration_date),
    calibration_interval_days: machine.calibration_interval_days || '',
    calibration_agency: machine.calibration_agency || '',
    location: machine.location || ''
  }
}

export default function MachineForm({ editingItem, onClose }) {
  const [formData, setFormData] = useState(buildFormData())
  const [loading, setLoading] = useState(false)
  const [hydratingEdit, setHydratingEdit] = useState(false)
  const [vendors, setVendors] = useState([])
  const [errors, setErrors] = useState({})

  // AMC vendor is backed by machines.amc_vendor_id -> machine_vendors.id
  useEffect(() => {
    const fetchVendors = async () => {
      try {
        const response = await fetch('/api/machine-vendors')
        const data = await response.json()
        if (data.success) setVendors(data.data || [])
      } catch (error) {
        console.error('Error fetching vendors:', error)
      }
    }
    fetchVendors()
  }, [])

  useEffect(() => {
    const hydrateEditForm = async () => {
      if (!editingItem?.id) {
        setFormData(buildFormData())
        return
      }

      setHydratingEdit(true)
      try {
        const response = await fetch(`/api/machines/${editingItem.id}`)
        const data = await response.json()

        if (data.success && data.data) {
          setFormData(buildFormData(data.data))
        } else {
          setFormData(buildFormData(editingItem))
        }
      } catch (error) {
        console.error('Error fetching machine details for edit:', error)
        setFormData(buildFormData(editingItem))
      } finally {
        setHydratingEdit(false)
      }
    }

    if (editingItem) {
      hydrateEditForm()
    } else {
      setFormData(buildFormData())
      setHydratingEdit(false)
    }
  }, [editingItem])

  const activeVendorOptions = vendors.filter((vendor) => vendor.is_active)

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validateForm = () => {
    const nextErrors = {}

    if (!String(formData.machine_name || '').trim()) {
      nextErrors.machine_name = 'Machine Name is required.'
    }

    if (!String(formData.category || '').trim()) {
      nextErrors.category = 'Category is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) {
      toast.warning('Please fill the highlighted required fields.')
      return
    }
    setLoading(true)

    try {
      const url = editingItem
        ? `/api/machines/${editingItem.id}`
        : '/api/machines'

      const method = editingItem ? 'PUT' : 'POST'

      const dataToSend = {
        ...formData,
        operating_cost_per_hour: formData.operating_cost_per_hour === '' ? null : parseFloat(formData.operating_cost_per_hour),
        power_rating_kw: formData.power_rating_kw === '' ? null : parseFloat(formData.power_rating_kw),
        purchase_year: formData.purchase_year === '' ? null : parseInt(formData.purchase_year),
        purchase_cost: formData.purchase_cost === '' ? null : parseFloat(formData.purchase_cost),
        service_interval_days: formData.service_interval_days === '' ? null : parseInt(formData.service_interval_days),
        service_interval_hours: formData.service_interval_hours === '' ? null : parseInt(formData.service_interval_hours),
        total_running_hours: formData.total_running_hours === '' ? null : parseFloat(formData.total_running_hours),
        amc_vendor_id: formData.amc_vendor_id === '' ? null : parseInt(formData.amc_vendor_id),
        calibration_interval_days: formData.calibration_interval_days === '' ? null : parseInt(formData.calibration_interval_days),
        installation_date: formData.installation_date || null,
        warranty_expiry_date: formData.warranty_expiry_date || null,
        last_service_date: formData.last_service_date || null,
        amc_expiry_date: formData.amc_expiry_date || null,
        last_calibration_date: formData.last_calibration_date || null,
        calibration_agency: formData.calibration_agency || null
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
        const normalizedError = String(data.error || '').trim()
        if (normalizedError === 'category is required') {
          setErrors((prev) => ({ ...prev, category: 'Category is required.' }))
          toast.warning('Category is required.')
        } else if (normalizedError === 'machine_name is required') {
          setErrors((prev) => ({ ...prev, machine_name: 'Machine Name is required.' }))
          toast.warning('Machine Name is required.')
        } else {
          toast.error(data.error)
        }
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

  // Machine Categories
  const machineCategories = [
    'CNC',
    'Lathe',
    'Milling',
    'Grinding',
    'Drilling',
    'Press',
    'Fabrication',
    'Welding',
    'Assembly',
    'Finishing',
    'Cutting',
    'Bending',
    'Heat Treatment',
    'Packaging',
    'Testing',
    'Other'
  ]

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <div>
          <p className="text-sm text-muted-foreground">Machine master</p>
          <CardTitle className="text-2xl font-semibold">{editingItem ? 'Edit Machine' : 'Add New Machine'}</CardTitle>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
            Back
          </Button>
          <Button type="submit" form="machine-form" disabled={loading || hydratingEdit} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
            {loading ? 'Saving...' : (editingItem ? 'Update Machine' : 'Add Machine')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-2">
        <form id="machine-form" onSubmit={handleSubmit} className="space-y-6">

          {/* Section: Identity & Categorization */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Identity & Categorization</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              {/* Machine Name */}
              <div>
                <FieldLabel
                  label="Machine Name"
                  tooltip="Descriptive name for the machine (e.g., CNC Mill 5-Axis, Heavy Duty Lathe)."
                  required
                />
                <Input
                  required
                  value={formData.machine_name}
                  onChange={(e) => updateField('machine_name', e.target.value)}
                  placeholder="e.g., CNC Machine 1"
                  className={errors.machine_name ? 'border-red-500 focus-visible:ring-red-500' : ''}
                />
                {errors.machine_name ? <p className="mt-2 text-sm text-red-600">{errors.machine_name}</p> : null}
              </div>

              {/* Category */}
              <div>
                <FieldLabel
                  label="Category"
                  tooltip="Machine type for filtering and grouping (e.g., CNC, Lathe, Press)."
                  required
                />
                <Select
                  value={formData.category}
                  onValueChange={(value) => updateField('category', value)}
                >
                  <SelectTrigger className={errors.category ? 'border-red-500 focus:ring-red-500' : ''}>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {machineCategories.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.category ? <p className="mt-2 text-sm text-red-600">{errors.category}</p> : null}
              </div>

              {/* Manufacturer */}
              <div>
                <FieldLabel
                  label="Manufacturer"
                  tooltip="Machine manufacturer/brand (useful for ordering spare parts)."
                />
                <Input
                  value={formData.manufacturer}
                  onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                  placeholder="e.g., Haas, DMG Mori, Mazak"
                />
              </div>

              {/* Model */}
              <div>
                <FieldLabel
                  label="Model"
                  tooltip="Specific model number of the machine."
                />
                <Input
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="e.g., VF-2, SL-10"
                />
              </div>

              {/* Serial Number */}
              <div>
                <FieldLabel
                  label="Serial Number"
                  tooltip="Critical for insurance claims and AMC (Annual Maintenance Contract) tracking."
                />
                <Input
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  placeholder="Machine serial number"
                />
              </div>

              {/* Location */}
              <div>
                <FieldLabel
                  label="Location"
                  tooltip="Where is this machine located in your factory? (e.g., Shop Floor A, Bay 3)"
                />
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g., Shop Floor A, Bay 3"
                />
              </div>
            </div>
          </div>

          {/* Section: SME Costing Layer */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">SME Costing Layer</h3>
            <p className="mt-1 text-sm text-muted-foreground">Hourly cost and power details used for production costing.</p>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-4">
              {/* Operating Cost per Hour */}
              <div>
                <FieldLabel
                  label="Operating Cost/Hour (Rs.)"
                  tooltip="Total hourly cost = Power + Operator wage + Consumables. Critical for calculating actual job profitability."
                />
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.operating_cost_per_hour}
                  onChange={(e) => setFormData({ ...formData, operating_cost_per_hour: e.target.value })}
                  placeholder="e.g., 500"
                />
              </div>

              {/* Power Rating Display */}
              <div>
                <FieldLabel
                  label="Power Rating"
                  tooltip="Power consumption as displayed (e.g., '5 kW' or '10 HP')."
                />
                <Input
                  value={formData.power_rating}
                  onChange={(e) => setFormData({ ...formData, power_rating: e.target.value })}
                  placeholder="e.g., 5 kW, 10 HP"
                />
              </div>

              {/* Power Rating kW */}
              <div>
                <FieldLabel
                  label="Power in kW"
                  tooltip="Numeric power value in kilowatts for electricity overhead calculations."
                />
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={formData.power_rating_kw}
                  onChange={(e) => setFormData({ ...formData, power_rating_kw: e.target.value })}
                  placeholder="e.g., 5.5"
                />
              </div>

              {/* Machine Status */}
              <div>
                <FieldLabel
                  label="Current Status"
                  tooltip="Machine availability status. 'Breakdown' alerts the owner that production has stopped."
                />
                <Select
                  value={formData.machine_status}
                  onValueChange={(value) => setFormData({ ...formData, machine_status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Available">Available</SelectItem>
                    <SelectItem value="In-Production">In-Production</SelectItem>
                    <SelectItem value="Under Maintenance">Under Maintenance</SelectItem>
                    <SelectItem value="Breakdown">Breakdown</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Section: Technical & Capacity */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Technical & Capacity Guardrails</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-4">
              {/* Max Capacity */}
              <div className="md:col-span-2">
                <FieldLabel
                  label="Maximum Capacity"
                  tooltip="Machine limits (e.g., Max Diameter: 500mm, Max Load: 2 Tons). Helps decide if you can take a specific order."
                />
                <Textarea
                  value={formData.max_capacity}
                  onChange={(e) => setFormData({ ...formData, max_capacity: e.target.value })}
                  placeholder="e.g., Max Diameter: 500mm, Max Length: 1000mm, Max Load: 2 Tons"
                  rows={2}
                />
              </div>

              {/* Installation Date */}
              <div>
                <FieldLabel
                  label="Installation Date"
                  tooltip="When machine was installed. Used to calculate machine age and depreciation."
                />
                <Input
                  type="date"
                  value={formData.installation_date}
                  onChange={(e) => setFormData({ ...formData, installation_date: e.target.value })}
                />
              </div>

              {/* Warranty Expiry */}
              <div>
                <FieldLabel
                  label="Warranty Expiry"
                  tooltip="Proactive alert before you have to pay for repairs out of pocket."
                />
                <Input
                  type="date"
                  value={formData.warranty_expiry_date}
                  onChange={(e) => setFormData({ ...formData, warranty_expiry_date: e.target.value })}
                />
              </div>

              {/* Purchase Year */}
              <div>
                <FieldLabel
                  label="Purchase Year"
                  tooltip="Year of purchase for asset tracking."
                />
                <Input
                  type="number"
                  min="1900"
                  max="2100"
                  value={formData.purchase_year}
                  onChange={(e) => setFormData({ ...formData, purchase_year: e.target.value })}
                  placeholder="e.g., 2020"
                />
              </div>

              {/* Purchase Cost */}
              <div>
                <FieldLabel
                  label="Purchase Cost (Rs.)"
                  tooltip="Original purchase price for depreciation and asset valuation."
                />
                <Input
                  type="number"
                  min="0"
                  value={formData.purchase_cost}
                  onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                  placeholder="e.g., 1500000"
                />
              </div>
            </div>
          </div>

          {/* Section: Maintenance (CMMS Foundation) */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Maintenance</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-4">
              {/* Last Service Date */}
              <div>
                <FieldLabel
                  label="Last Service Date"
                  tooltip="When was the machine last serviced (oil change, belt replacement, etc.)?"
                />
                <Input
                  type="date"
                  value={formData.last_service_date}
                  onChange={(e) => setFormData({ ...formData, last_service_date: e.target.value })}
                />
              </div>

              {/* Service Interval Days */}
              <div>
                <FieldLabel
                  label="Service Interval (Days)"
                  tooltip="How often should this machine be serviced? System auto-generates 'Service Due' notification."
                />
                <Input
                  type="number"
                  min="1"
                  value={formData.service_interval_days}
                  onChange={(e) => setFormData({ ...formData, service_interval_days: e.target.value })}
                  placeholder="e.g., 90"
                />
              </div>

              {/* Service Interval Hours */}
              <div>
                <FieldLabel
                  label="Service Interval (Hours)"
                  tooltip="Alternative: service every X running hours (e.g., every 500 hours)."
                />
                <Input
                  type="number"
                  min="1"
                  value={formData.service_interval_hours}
                  onChange={(e) => setFormData({ ...formData, service_interval_hours: e.target.value })}
                  placeholder="e.g., 500"
                />
              </div>

              {/* Total Running Hours */}
              <div>
                <FieldLabel
                  label="Total Running Hours"
                  tooltip="Cumulative hours the machine has run. Updated when Work Orders complete."
                />
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formData.total_running_hours}
                  onChange={(e) => setFormData({ ...formData, total_running_hours: e.target.value })}
                  placeholder="e.g., 1250"
                />
              </div>
            </div>
          </div>

          {/* Section: AMC (Annual Maintenance Contract) */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">AMC</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              {/* AMC Vendor */}
              <div>
                <FieldLabel
                  label="AMC Vendor"
                  tooltip="Link to the vendor who provides maintenance/repairs for this machine."
                />
                <select
                  className="flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm transition-all focus:border-blue-600 focus:outline-none"
                  value={formData.amc_vendor_id === '' ? 'none' : String(formData.amc_vendor_id)}
                  onChange={(e) => setFormData({ ...formData, amc_vendor_id: e.target.value === 'none' ? '' : e.target.value })}
                  disabled={hydratingEdit}
                >
                  <option value="none">None</option>
                  {activeVendorOptions.map((vendor) => (
                    <option key={vendor.id} value={String(vendor.id)}>
                      {vendor.vendor_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* AMC Expiry */}
              <div>
                <FieldLabel
                  label="AMC Expiry Date"
                  tooltip="When does the current maintenance contract expire?"
                />
                <Input
                  type="date"
                  value={formData.amc_expiry_date}
                  onChange={(e) => setFormData({ ...formData, amc_expiry_date: e.target.value })}
                />
              </div>

              {/* AMC Details */}
              <div>
                <FieldLabel
                  label="AMC Details"
                  tooltip="Contract details, coverage, contact info, etc."
                />
                <Input
                  value={formData.amc_details}
                  onChange={(e) => setFormData({ ...formData, amc_details: e.target.value })}
                  placeholder="e.g., Full coverage, 24hr response"
                />
              </div>
            </div>
          </div>

          {/* Section: Calibration */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Calibration Details</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <FieldLabel label="Last Calibration Date" tooltip="When was this machine last calibrated?" />
                <Input type="date" value={formData.last_calibration_date}
                  onChange={(e) => setFormData({ ...formData, last_calibration_date: e.target.value })} />
              </div>
              <div>
                <FieldLabel label="Calibration Interval (Days)" tooltip="How often should this machine be calibrated? (e.g., 365 for annual)" />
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

          {/* Form Actions */}
          <div className="flex flex-wrap justify-start gap-3 pt-6">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              Back
            </Button>
            <Button type="submit" disabled={loading || hydratingEdit} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              {loading ? 'Saving...' : (editingItem ? 'Update Machine' : 'Add Machine')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

