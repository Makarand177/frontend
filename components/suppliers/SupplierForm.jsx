'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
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

export default function SupplierForm({ editingItem, onClose }) {
  const [formData, setFormData] = useState({
    supplier_name: '',
    legal_name: '',
    material_supplied: '',
    is_active: true,
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    pincode: '',
    gstin: '',
    pan: '',
    payment_terms: '',
    credit_days: 30,
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    beneficiary_name: '',
    msme_registered: false,
    msme_type: '',
    msme_number: '',
    tds_section: '194Q',
    lead_time_days: 7
  })
  const [loading, setLoading] = useState(false)
  const [pincodeError, setPincodeError] = useState(false)

  // Handler for numeric-only fields (pincode)
  const handlePincodeChange = (e) => {
    const value = e.target.value
    if (value === '' || /^\d{0,6}$/.test(value)) {
      setFormData({ ...formData, pincode: value })
      setPincodeError(false)
    } else {
      setPincodeError(true)
    }
  }

  useEffect(() => {
    if (editingItem) {
      setFormData({
        supplier_name: editingItem.supplier_name || '',
        legal_name: editingItem.legal_name || '',
        material_supplied: editingItem.material_supplied || '',
        is_active: editingItem.is_active !== undefined ? editingItem.is_active : true,
        contact_person: editingItem.contact_person || '',
        email: editingItem.email || '',
        phone: editingItem.phone || '',
        address: editingItem.address || '',
        city: editingItem.city || '',
        state: editingItem.state || '',
        country: editingItem.country || 'India',
        pincode: editingItem.pincode || '',
        gstin: editingItem.gstin || '',
        pan: editingItem.pan || '',
        payment_terms: editingItem.payment_terms || '',
        credit_days: editingItem.credit_days || 30,
        bank_name: editingItem.bank_name || '',
        account_number: editingItem.account_number || '',
        ifsc_code: editingItem.ifsc_code || '',
        beneficiary_name: editingItem.beneficiary_name || '',
        msme_registered: editingItem.msme_registered || false,
        msme_type: editingItem.msme_type || '',
        msme_number: editingItem.msme_number || '',
        tds_section: editingItem.tds_section || '194Q',
        lead_time_days: editingItem.lead_time_days || 7
      })
    }
  }, [editingItem])

  // Validation functions
  const validateGSTIN = (gstin) => {
    if (!gstin) return true
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
    return gstinRegex.test(gstin)
  }

  const validatePAN = (pan) => {
    if (!pan) return true
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
    return panRegex.test(pan)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (formData.gstin && !validateGSTIN(formData.gstin)) {
      toast.warning('Invalid GSTIN format. Must be 15 characters (e.g., 27ABCDE1234F1Z5)')
      return
    }

    if (formData.pan && !validatePAN(formData.pan)) {
      toast.warning('Invalid PAN format. Must be 10 characters (e.g., ABCDE1234F)')
      return
    }

    setLoading(true)

    try {
      const url = editingItem
        ? `/api/suppliers/${editingItem.id}`
        : '/api/suppliers'

      const method = editingItem ? 'PUT' : 'POST'

      const dataToSend = {
        ...formData,
        credit_days: formData.credit_days === '' ? null : formData.credit_days,
        lead_time_days: formData.lead_time_days === '' ? 7 : parseInt(formData.lead_time_days),
        account_number: formData.account_number === '' ? null : formData.account_number,
        pincode: formData.pincode === '' ? null : parseInt(formData.pincode)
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
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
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

  return (
    <Card className="rounded-xl border-0 bg-transparent shadow-none">
      <CardHeader className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-6">
        <CardTitle className="text-2xl font-semibold">{editingItem ? 'Edit Supplier' : 'Create New Supplier'}</CardTitle>
        <div className="flex gap-3">
          <Button type="submit" form="supplier-master-form" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
            {loading ? 'Saving...' : (editingItem ? 'Update Supplier' : 'Create Supplier')}
          </Button>
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
            Back
          </Button>
        </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 pt-6">
        <form id="supplier-master-form" onSubmit={handleSubmit} className="space-y-6">

          {/* Section: Identity */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">Identity</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <FieldLabel
                  label="Supplier Name"
                  tooltip="Display name for UI and quick reference."
                  required
                />
                <Input
                  required
                  value={formData.supplier_name}
                  onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                  placeholder="e.g., Steel Suppliers Co"
                />
              </div>

              <div>
                <FieldLabel
                  label="Legal Name"
                  tooltip="Official legal name as per PAN. Must match bank records for TDS compliance."
                />
                <Input
                  value={formData.legal_name}
                  onChange={(e) => setFormData({ ...formData, legal_name: e.target.value })}
                  placeholder="e.g., Steel Suppliers Pvt. Ltd."
                />
              </div>

              <div>
                <FieldLabel
                  label="Material Supplied"
                  tooltip="What materials/components does this supplier provide?"
                />
                <Input
                  value={formData.material_supplied}
                  onChange={(e) => setFormData({ ...formData, material_supplied: e.target.value })}
                  placeholder="e.g., Steel sheets, Raw materials"
                />
              </div>

              {/* Status - Only show when editing */}
              {editingItem && (
                <div>
                  <FieldLabel
                    label="Status"
                    tooltip="Active suppliers can have new POs. Inactive suppliers are hidden from dropdowns."
                  />
                  <Select
                    value={formData.is_active ? 'active' : 'inactive'}
                    onValueChange={(value) => setFormData({ ...formData, is_active: value === 'active' })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Section: Taxation */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">Taxation</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <FieldLabel
                  label="GSTIN"
                  tooltip="GST Identification Number. Critical for ITC (Input Tax Credit) claims."
                />
                <Input
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                  placeholder="22AAAAA0000A1Z5"
                  maxLength={15}
                />
              </div>

              <div>
                <FieldLabel
                  label="PAN"
                  tooltip="Permanent Account Number. Required for TDS compliance (Section 194Q)."
                />
                <Input
                  value={formData.pan}
                  onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                  placeholder="AAAAA0000A"
                  maxLength={10}
                />
              </div>

              <div>
                <FieldLabel
                  label="TDS Section"
                  tooltip="Default TDS category for this supplier."
                />
                <Select
                  value={formData.tds_section}
                  onValueChange={(value) => setFormData({ ...formData, tds_section: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="194Q">194Q - Goods (0.1%)</SelectItem>
                    <SelectItem value="194C">194C - Contractors (1%/2%)</SelectItem>
                    <SelectItem value="194J">194J - Professional (10%)</SelectItem>
                    <SelectItem value="NONE">No TDS</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <FieldLabel
                  label="Lead Time (Days)"
                  tooltip="Days for delivery. Critical for production planning."
                />
                <Input
                  type="number"
                  value={formData.lead_time_days}
                  onChange={(e) => setFormData({ ...formData, lead_time_days: e.target.value ? parseInt(e.target.value) : '' })}
                  placeholder="7"
                  min="0"
                />
              </div>
            </div>
          </div>

          {/* Section: MSME Compliance */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">MSME Compliance (Section 43B(h))</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="flex items-center space-x-2 pt-6">
                <Checkbox
                  id="msme_registered"
                  checked={formData.msme_registered}
                  onCheckedChange={(checked) => setFormData({ ...formData, msme_registered: checked })}
                />
                <label htmlFor="msme_registered" className="text-sm font-medium">
                  MSME Registered
                </label>
              </div>

              {formData.msme_registered && (
                <>
                  <div>
                    <FieldLabel
                      label="MSME Type"
                      tooltip="Category as per Udyam Registration. Micro/Small have 45-day payment rule."
                    />
                    <Select
                      value={formData.msme_type}
                      onValueChange={(value) => setFormData({ ...formData, msme_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Micro">Micro Enterprise</SelectItem>
                        <SelectItem value="Small">Small Enterprise</SelectItem>
                        <SelectItem value="Medium">Medium Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2">
                    <FieldLabel
                      label="Udyam Registration Number"
                      tooltip="Unique Udyam number from MSME registration (e.g., UDYAM-XX-00-0000000)"
                    />
                    <Input
                      value={formData.msme_number}
                      onChange={(e) => setFormData({ ...formData, msme_number: e.target.value.toUpperCase() })}
                      placeholder="UDYAM-MH-00-0000000"
                    />
                  </div>
                </>
              )}
            </div>
            {formData.msme_registered && (formData.msme_type === 'Micro' || formData.msme_type === 'Small') && (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                <strong>45-Day Payment Rule:</strong> As per Section 43B(h), payments to Micro/Small suppliers must be made within 45 days to claim expense deduction.
              </div>
            )}
          </div>

          {/* Section: Contact */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">Contact</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <FieldLabel label="Contact Person" tooltip="Primary contact at supplier's organization." />
                <Input
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  placeholder="Contact name"
                />
              </div>
              <div>
                <FieldLabel label="Email" tooltip="Supplier's email for purchase orders." />
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@example.com"
                />
              </div>
              <div>
                <FieldLabel label="Phone" tooltip="Supplier's contact number." />
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91-9876543210"
                />
              </div>
            </div>

            <div className="mt-4">
              <FieldLabel label="Address" tooltip="Supplier's complete address." />
              <Textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Complete address"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
              <div>
                <FieldLabel label="City" tooltip="Supplier's city name." />
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="City"
                />
              </div>
              <div>
                <FieldLabel label="State" tooltip="Supplier's state. Determines CGST/SGST vs IGST." />
                <Input
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="State"
                />
              </div>
              <div>
                <FieldLabel label="Country" tooltip="Supplier's country." />
                <Input
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="India"
                />
              </div>
              <div>
                <FieldLabel label="Pincode" tooltip="Required for e-Way Bill distance calculation." />
                <Input
                  type="number"
                  value={formData.pincode}
                  onChange={handlePincodeChange}
                  onKeyDown={(e) => {
                    if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
                      e.preventDefault()
                      setPincodeError(true)
                      setTimeout(() => setPincodeError(false), 1500)
                    }
                  }}
                  placeholder="400001"
                  className={pincodeError ? 'border-red-500 focus:ring-red-500' : ''}
                />
                {pincodeError && (
                  <p className="text-red-500 text-xs mt-1">Enter only numbers (6 digits)</p>
                )}
              </div>
            </div>
          </div>

          {/* Section: Finance & Banking */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">Finance & Banking</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <FieldLabel label="Payment Terms" tooltip="Payment terms (e.g., Net 30, Against Delivery)." />
                <Input
                  value={formData.payment_terms}
                  onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                  placeholder="e.g., Net 30"
                />
              </div>
              <div>
                <FieldLabel label="Credit Days" tooltip="Days for payment due date calculation." />
                <Input
                  type="number"
                  value={formData.credit_days}
                  onChange={(e) => setFormData({ ...formData, credit_days: e.target.value ? parseInt(e.target.value) : '' })}
                  placeholder="30"
                  min="0"
                />
              </div>
              <div>
                <FieldLabel label="Beneficiary Name" tooltip="Bank beneficiary name (if different from legal name)." />
                <Input
                  value={formData.beneficiary_name}
                  onChange={(e) => setFormData({ ...formData, beneficiary_name: e.target.value })}
                  placeholder="Beneficiary name"
                />
              </div>
              <div>
                <FieldLabel label="Bank Name" tooltip="Supplier's bank for NEFT/RTGS." />
                <Input
                  value={formData.bank_name}
                  onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                  placeholder="Bank name"
                />
              </div>
              <div>
                <FieldLabel label="Account Number" tooltip="Bank account number for direct transfers." />
                <Input
                  type="number"
                  step="1"
                  value={formData.account_number}
                  onChange={(e) => setFormData({ ...formData, account_number: e.target.value ? parseInt(e.target.value) : '' })}
                  placeholder="Account number"
                />
              </div>
              <div>
                <FieldLabel label="IFSC Code" tooltip="IFSC code for NEFT/RTGS transfers." />
                <Input
                  value={formData.ifsc_code}
                  onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value.toUpperCase() })}
                  placeholder="HDFC0001234"
                />
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex gap-3 rounded-xl bg-white p-6 shadow-sm">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              Back
            </Button>
            <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              {loading ? 'Saving...' : (editingItem ? 'Update Supplier' : 'Create Supplier')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

