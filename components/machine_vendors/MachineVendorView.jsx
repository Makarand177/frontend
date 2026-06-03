'use client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { X, Pencil } from 'lucide-react'

export default function MachineVendorView({ vendor, onClose, onEdit }) {
  const DetailRow = ({ label, value }) => (
    <div className="flex justify-between gap-6 py-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-medium text-slate-900 text-right">{value || '-'}</span>
    </div>
  )

  return (
    <Card className="rounded-xl bg-white shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
        <CardTitle className="text-2xl font-semibold">Machine Vendor: {vendor.vendor_name}</CardTitle>
        <div className="flex flex-wrap justify-end gap-3">
          <Button size="sm" onClick={() => onEdit(vendor)} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
          <Button size="sm" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 px-6 pb-8 pt-2">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Identity */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Identity</h3>
            <DetailRow label="Code" value={vendor.vendor_code} />
            <DetailRow label="Vendor Name" value={vendor.vendor_name} />
            <DetailRow label="Service Type" value={vendor.service_type} />
            <DetailRow label="Status" value={<Badge variant={vendor.is_active ? 'default' : 'secondary'}>{vendor.is_active ? 'Active' : 'Inactive'}</Badge>} />
          </div>

          {/* Contact */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Contact</h3>
            <DetailRow label="Contact Person" value={vendor.contact_person} />
            <DetailRow label="Email" value={vendor.email} />
            <DetailRow label="Phone" value={vendor.phone} />
          </div>

          {/* Address */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Address</h3>
            <DetailRow label="Address" value={vendor.address} />
            <DetailRow label="City" value={vendor.city} />
            <DetailRow label="State" value={vendor.state} />
            <DetailRow label="Pincode" value={vendor.pincode} />
          </div>

          {/* Tax & Payment */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Tax & Payment</h3>
            <DetailRow label="GSTIN" value={vendor.gstin} />
            <DetailRow label="PAN" value={vendor.pan} />
            <DetailRow label="Payment Terms" value={vendor.payment_terms} />
            <DetailRow label="Credit Days" value={vendor.credit_days ? `${vendor.credit_days} days` : '-'} />
          </div>

          {/* Bank */}
          <div className="rounded-xl bg-gray-50 p-6">
            <h3 className="text-lg font-medium text-slate-900">Bank Details</h3>
            <DetailRow label="Bank Name" value={vendor.bank_name} />
            <DetailRow label="Account Name" value={vendor.account_name} />
            <DetailRow label="Account Number" value={vendor.account_number} />
            <DetailRow label="IFSC Code" value={vendor.ifsc_code} />
          </div>

          {/* Notes */}
          {vendor.notes && (
            <div className="rounded-xl bg-gray-50 p-6">
              <h3 className="text-lg font-medium text-slate-900">Notes</h3>
              <p className="text-slate-600 text-sm">{vendor.notes}</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-start gap-3 pt-6">
          <Button onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
          <Button onClick={() => onEdit(vendor)} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
        </div>
      </CardContent>
    </Card>
  )
}
