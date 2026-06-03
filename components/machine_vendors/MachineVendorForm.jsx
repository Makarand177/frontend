'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Wrench } from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'

export default function MachineVendorForm({ editingItem, onClose }) {
  const [formData, setFormData] = useState({
    vendor_name: '',
    vendor_type: 'Formal',
    service_type: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstin: '',
    pan: '',
    payment_terms: '',
    credit_days: '30',
    bank_name: '',
    account_name: '',
    account_number: '',
    ifsc_code: '',
    notes: '',
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (editingItem) {
      setFormData({
        vendor_name: editingItem.vendor_name || '',
        vendor_type: editingItem.vendor_type || 'Formal',
        service_type: editingItem.service_type || '',
        contact_person: editingItem.contact_person || '',
        email: editingItem.email || '',
        phone: editingItem.phone || '',
        address: editingItem.address || '',
        city: editingItem.city || '',
        state: editingItem.state || '',
        pincode: editingItem.pincode || '',
        gstin: editingItem.gstin || '',
        pan: editingItem.pan || '',
        payment_terms: editingItem.payment_terms || '',
        credit_days: editingItem.credit_days || '30',
        bank_name: editingItem.bank_name || '',
        account_name: editingItem.account_name || '',
        account_number: editingItem.account_number || '',
        ifsc_code: editingItem.ifsc_code || '',
        notes: editingItem.notes || '',
      })
    }
  }, [editingItem])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const url = editingItem
        ? `/api/machine-vendors/${editingItem.id}`
        : '/api/machine-vendors'
      const method = editingItem ? 'PUT' : 'POST'
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, credit_days: parseInt(formData.credit_days) || 30 })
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

  const serviceTypes = ['Servicing & AMC', 'Calibration', 'Repairs & Breakdown', 'Electrical Maintenance', 'Pneumatic / Hydraulic', 'Other']

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <CardTitle className="flex items-center gap-2 text-2xl font-semibold">
          <Wrench size={20} />
          {editingItem ? 'Edit Machine Vendor' : 'Add New Machine Vendor'}
        </CardTitle>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
          <Button type="submit" form="machine-vendor-form" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
            {loading ? 'Saving...' : (editingItem ? 'Update Vendor' : 'Add Vendor')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-2">
        <form id="machine-vendor-form" onSubmit={handleSubmit} className="space-y-6">

          {/* Identity */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Identity & Service</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <Label className="mb-2 block">Vendor Name <span className="text-red-500">*</span></Label>
                <Input required value={formData.vendor_name}
                  onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                  placeholder="e.g., ABC Calibration Services" />
              </div>
              <div>
                <Label className="mb-2 block">Service Type</Label>
                <Select value={formData.service_type} onValueChange={(v) => setFormData({ ...formData, service_type: v })}>
                  <SelectTrigger><SelectValue placeholder="Select service type" /></SelectTrigger>
                  <SelectContent>
                    {serviceTypes.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-2 block">Vendor Type</Label>
                <Select value={formData.vendor_type} onValueChange={(v) => setFormData({ ...formData, vendor_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Formal">Formal (GST Invoice Required)</SelectItem>
                    <SelectItem value="Other">Other (Cash / Direct Payment)</SelectItem>
                  </SelectContent>
                </Select>
                {formData.vendor_type === 'Other' && (
                  <p className="mt-1 text-xs text-blue-600">No invoice step - payment recorded directly against service</p>
                )}
              </div>
              <div>
                <Label className="mb-2 block">Contact Person</Label>
                <Input value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  placeholder="e.g., Mr. Rahul Sharma" />
              </div>
              <div>
                <Label className="mb-2 block">Email</Label>
                <Input type="email" value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="vendor@example.com" />
              </div>
              <div>
                <Label className="mb-2 block">Phone</Label>
                <Input value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="e.g., 9876543210" />
              </div>
            </div>
          </div>

          {/* Address */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Address</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="md:col-span-3">
                <Label className="mb-2 block">Address</Label>
                <Input value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Street address" />
              </div>
              <div>
                <Label className="mb-2 block">City</Label>
                <Input value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="City" />
              </div>
              <div>
                <Label className="mb-2 block">State</Label>
                <Input value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="State" />
              </div>
              <div>
                <Label className="mb-2 block">Pincode</Label>
                <Input value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  placeholder="Pincode" />
              </div>
            </div>
          </div>

          {/* Tax & Payment */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Tax & Payment Terms</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <Label className="mb-2 block">GSTIN</Label>
                <Input value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                  placeholder="e.g., 27ABCDE1234F1Z5" maxLength={15} />
              </div>
              <div>
                <Label className="mb-2 block">PAN</Label>
                <Input value={formData.pan}
                  onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                  placeholder="e.g., ABCDE1234F" maxLength={10} />
              </div>
              <div>
                <Label className="mb-2 block">Payment Terms</Label>
                <Input value={formData.payment_terms}
                  onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                  placeholder="e.g., Net 30" />
              </div>
              <div>
                <Label className="mb-2 block">Credit Days</Label>
                <Input type="number" min="0" value={formData.credit_days}
                  onChange={(e) => setFormData({ ...formData, credit_days: e.target.value })}
                  placeholder="e.g., 30" />
              </div>
            </div>
          </div>

          {/* Bank Details */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Bank Details</h3>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-4">
              <div>
                <Label className="mb-2 block">Bank Name</Label>
                <Input value={formData.bank_name}
                  onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                  placeholder="e.g., SBI" />
              </div>
              <div>
                <Label className="mb-2 block">Account Name</Label>
                <Input value={formData.account_name}
                  onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                  placeholder="Account holder name" />
              </div>
              <div>
                <Label className="mb-2 block">Account Number</Label>
                <Input value={formData.account_number}
                  onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                  placeholder="Account number" />
              </div>
              <div>
                <Label className="mb-2 block">IFSC Code</Label>
                <Input value={formData.ifsc_code}
                  onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value.toUpperCase() })}
                  placeholder="e.g., SBIN0001234" />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="rounded-xl bg-gray-50 p-6">
            <Label className="mb-2 block">Notes (Optional)</Label>
            <Textarea value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Any additional details about this vendor..."
              rows={3} />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap justify-start gap-3 pt-6">
            <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
            <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">
              {loading ? 'Saving...' : (editingItem ? 'Update Vendor' : 'Add Vendor')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

