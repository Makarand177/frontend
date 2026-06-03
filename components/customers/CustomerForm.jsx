'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, Trash2, MapPin, Users, Building2, Landmark, CreditCard } from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'

const API = '/api'

// â”€â”€ Reusable Field Label â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const FL = ({ label, required }) => (
  <Label className="text-sm font-medium text-slate-700 mb-1 block">
    {label}{required && <span className="text-red-500 ml-0.5">*</span>}
  </Label>
)

// â”€â”€ Section Card wrapper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const Section = ({ icon: Icon, title, children, action }) => (
  <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
      <div className="flex items-center gap-2">
        <Icon size={16} className="text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      </div>
      {action}
    </div>
    <div className="pt-6">{children}</div>
  </div>
)

// â”€â”€ Empty address / contact row defaults â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const blankAddress = () => ({ label: '', address_line1: '', address_line2: '', city: '', state: '', pincode: '', country: 'India' })
const blankContact = () => ({ person_name: '', email: '', contact_number: '', department: '', remarks: '' })

// â”€â”€ Address Card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function AddressCard({ addr, index, total, onChange, onRemove, disabled }) {
  const update = (k, v) => onChange(index, { ...addr, [k]: v })
  return (
    <div className="border border-slate-200 rounded-md p-4 space-y-3 relative bg-white">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Address {index + 1}</span>
          {index === 0 && <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">Default</span>}
        </div>
        {!disabled && total > 1 && (
          <button type="button" onClick={() => onRemove(index)} className="text-red-400 hover:text-red-600 transition-colors">
            <Trash2 size={14} />
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <FL label="Label (e.g. Billing, Shipping, Factory)" />
          <Input value={addr.label} onChange={e => update('label', e.target.value)} placeholder={`Address ${index + 1}`} disabled={disabled} className="h-8 text-sm" />
        </div>
        <div className="col-span-2">
          <FL label="Address Line 1" />
          <Input value={addr.address_line1} onChange={e => update('address_line1', e.target.value)} placeholder="Street / Building / Plot No." disabled={disabled} className="h-8 text-sm" />
        </div>
        <div className="col-span-2">
          <FL label="Address Line 2" />
          <Input value={addr.address_line2} onChange={e => update('address_line2', e.target.value)} placeholder="Area / Landmark (optional)" disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="City" />
          <Input value={addr.city} onChange={e => update('city', e.target.value)} placeholder="Mumbai" disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="State" />
          <Input value={addr.state} onChange={e => update('state', e.target.value)} placeholder="Maharashtra" disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="Pincode" />
          <Input value={addr.pincode} onChange={e => update('pincode', e.target.value)} placeholder="400001" maxLength={6} disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="Country" />
          <Input value={addr.country} onChange={e => update('country', e.target.value)} placeholder="India" disabled={disabled} className="h-8 text-sm" />
        </div>
      </div>
    </div>
  )
}

// â”€â”€ Contact Row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function ContactRow({ contact, index, onChange, onRemove, disabled }) {
  const update = (k, v) => onChange(index, { ...contact, [k]: v })
  return (
    <div className="border border-slate-200 rounded-md p-3 space-y-2 relative bg-white">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Contact {index + 1}</span>
        {!disabled && (
          <button type="button" onClick={() => onRemove(index)} className="text-red-400 hover:text-red-600">
            <Trash2 size={13} />
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        <div>
          <FL label="Person Name" required />
          <Input value={contact.person_name} onChange={e => update('person_name', e.target.value)} placeholder="Ramesh Shah" disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="Contact Number" />
          <Input value={contact.contact_number} onChange={e => update('contact_number', e.target.value)} placeholder="+91-9876543210" disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="Email" />
          <Input type="email" value={contact.email} onChange={e => update('email', e.target.value)} placeholder="ramesh@company.com" disabled={disabled} className="h-8 text-sm" />
        </div>
        <div>
          <FL label="Department" />
          <Input value={contact.department} onChange={e => update('department', e.target.value)} placeholder="Purchase / Accounts..." disabled={disabled} className="h-8 text-sm" />
        </div>
        <div className="col-span-2">
          <FL label="Remarks" />
          <Input value={contact.remarks} onChange={e => update('remarks', e.target.value)} placeholder="Any notes..." disabled={disabled} className="h-8 text-sm" />
        </div>
      </div>
    </div>
  )
}

// â”€â”€ Main Form â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function CustomerForm({ editingItem, viewMode, onClose }) {
  const isView = !!viewMode
  const isEdit = !!editingItem

  const [form, setForm] = useState({
    customer_name: '', legal_name: '', customer_type: 'Regular',
    registration_type: 'Regular', is_active: true,
    gstin: '', pan: '',
    payment_terms: '', credit_days: 30, credit_limit: 0,
    bank_name: '', account_name: '', account_number: '', ifsc_code: ''
  })
  const [addresses, setAddresses] = useState([blankAddress()])
  const [contacts, setContacts] = useState([blankContact()])
  const [loading, setLoading] = useState(false)

  // On edit/view: load customer + fetch addresses/contacts
  useEffect(() => {
    if (editingItem) {
      setForm({
        customer_name: editingItem.customer_name || '',
        legal_name: editingItem.legal_name || '',
        customer_type: editingItem.customer_type || 'Regular',
        registration_type: editingItem.registration_type || 'Regular',
        is_active: editingItem.is_active !== undefined ? editingItem.is_active : true,
        gstin: editingItem.gstin || '',
        pan: editingItem.pan || '',
        payment_terms: editingItem.payment_terms || '',
        credit_days: editingItem.credit_days || 30,
        credit_limit: editingItem.credit_limit || 0,
        bank_name: editingItem.bank_name || '',
        account_name: editingItem.account_name || '',
        account_number: editingItem.account_number || '',
        ifsc_code: editingItem.ifsc_code || ''
      })
      // Fetch saved addresses and contacts
      fetch(`${API}/entity-addresses?entity_type=customer&entity_id=${editingItem.id}`)
        .then(r => r.json()).then(d => {
          if (d.success && d.data.length > 0)
            setAddresses(d.data.map(a => ({
              label: a.label || '', address_line1: a.address_line1 || '',
              address_line2: a.address_line2 || '', city: a.city || '',
              state: a.state || '', pincode: a.pincode || '', country: a.country || 'India'
            })))
          else setAddresses([blankAddress()])
        }).catch(() => setAddresses([blankAddress()]))

      fetch(`${API}/entity-contacts?entity_type=customer&entity_id=${editingItem.id}`)
        .then(r => r.json()).then(d => {
          if (d.success && d.data.length > 0)
            setContacts(d.data.map(c => ({
              person_name: c.person_name || '', email: c.email || '',
              contact_number: c.contact_number || '', department: c.department || '',
              remarks: c.remarks || ''
            })))
          else setContacts([blankContact()])
        }).catch(() => setContacts([blankContact()]))
    }
  }, [editingItem])

  const updateAddr = (i, val) => setAddresses(prev => prev.map((a, idx) => idx === i ? val : a))
  const removeAddr = (i) => setAddresses(prev => prev.filter((_, idx) => idx !== i))
  const addAddr = () => setAddresses(prev => [...prev, { ...blankAddress(), label: `Address ${prev.length + 1}` }])

  const updateContact = (i, val) => setContacts(prev => prev.map((c, idx) => idx === i ? val : c))
  const removeContact = (i) => setContacts(prev => prev.filter((_, idx) => idx !== i))
  const addContact = () => setContacts(prev => [...prev, blankContact()])

  const f = (k, v) => setForm(prev => ({ ...prev, [k]: v }))

  const validateGSTIN = (g) => !g || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(g)
  const validatePAN = (p) => !p || /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(p)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateGSTIN(form.gstin)) { toast.error('Invalid GSTIN format'); return }
    if (!validatePAN(form.pan)) { toast.error('Invalid PAN format'); return }

    setLoading(true)
    try {
      const url = isEdit ? `${API}/customers/${editingItem.id}` : `${API}/customers`
      const method = isEdit ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          credit_days: form.credit_days || 30,
          credit_limit: parseFloat(form.credit_limit) || 0,
          account_number: form.account_number === '' ? null : form.account_number,
          pincode: form.pincode === '' ? null : form.pincode
        })
      })
      const data = await res.json()
      if (!data.success) { toast.error(data.error || 'Something went wrong'); setLoading(false); return }

      const customerId = isEdit ? editingItem.id : data.data.id

      // Save addresses and contacts in parallel
      await Promise.all([
        fetch(`${API}/entity-addresses/save`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entity_type: 'customer', entity_id: customerId, addresses })
        }),
        fetch(`${API}/entity-contacts/save`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entity_type: 'customer', entity_id: customerId, contacts })
        })
      ])

      toast.success(isEdit ? 'Customer updated successfully!' : 'Customer created successfully!')
      onClose()
    } catch (err) {
      toast.error(err.message || 'Something went wrong')
    }
    setLoading(false)
  }

  return (
    <Card className="rounded-xl border-0 bg-transparent shadow-none">
      <CardHeader className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-6">
        <CardTitle className="flex items-center gap-2 text-2xl font-semibold">
          <Building2 size={18} className="text-blue-600" />
          {isView ? 'View Customer' : isEdit ? 'Edit Customer' : 'New Customer'}
        </CardTitle>
        <div className="flex gap-3">
          {!isView && (
            <Button type="submit" form="customer-master-form" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              {loading ? 'Saving...' : isEdit ? 'Update Customer' : 'Create Customer'}
            </Button>
          )}
          <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
            {isView ? 'Close' : 'Back'}
          </Button>
        </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 pt-6">
        <form id="customer-master-form" onSubmit={handleSubmit} className="space-y-6">

          {/* â”€â”€ Company Details â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <Section icon={Building2} title="Company Details">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <FL label="Customer Name" required />
                <Input required value={form.customer_name} onChange={e => f('customer_name', e.target.value)} placeholder="ABC Industries" disabled={isView} className="h-9" />
              </div>
              <div>
                <FL label="Legal Name" />
                <Input value={form.legal_name} onChange={e => f('legal_name', e.target.value)} placeholder="ABC Industries Pvt. Ltd." disabled={isView} className="h-9" />
              </div>
              <div>
                <FL label="Customer Type" />
                <Select value={form.customer_type} onValueChange={v => f('customer_type', v)} disabled={isView}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Regular">Regular</SelectItem>
                    <SelectItem value="Export">Export</SelectItem>
                    <SelectItem value="Government">Government</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {isEdit && (
                <div>
                  <FL label="Status" />
                  <Select value={form.is_active ? 'active' : 'inactive'} onValueChange={v => f('is_active', v === 'active')} disabled={isView}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </Section>

          {/* â”€â”€ Addresses â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <Section
            icon={MapPin}
            title="Addresses"
            action={!isView && (
              <Button type="button" size="sm" variant="outline" onClick={addAddr} className="h-7 text-xs gap-1">
                <Plus size={12} /> Add Address
              </Button>
            )}
          >
            <div className="space-y-3">
              {addresses.map((addr, i) => (
                <AddressCard key={i} addr={addr} index={i} total={addresses.length} onChange={updateAddr} onRemove={removeAddr} disabled={isView} />
              ))}
            </div>
          </Section>

          {/* â”€â”€ Contact Details â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <Section
            icon={Users}
            title="Contact Details"
            action={!isView && (
              <Button type="button" size="sm" variant="outline" onClick={addContact} className="h-7 text-xs gap-1">
                <Plus size={12} /> Add Contact
              </Button>
            )}
          >
            <div className="space-y-3">
              {contacts.map((contact, i) => (
                <ContactRow key={i} contact={contact} index={i} onChange={updateContact} onRemove={removeContact} disabled={isView} />
              ))}
            </div>
          </Section>

          {/* â”€â”€ Finance & Taxation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <Section icon={CreditCard} title="Finance & Taxation">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <FL label="GSTIN" />
                <Input value={form.gstin} onChange={e => f('gstin', e.target.value.toUpperCase())} placeholder="22AAAAA0000A1Z5" maxLength={15} disabled={isView} className="h-9 font-mono text-sm" />
              </div>
              <div>
                <FL label="Registration Type" />
                <Select value={form.registration_type} onValueChange={v => f('registration_type', v)} disabled={isView}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Regular">Regular</SelectItem>
                    <SelectItem value="Composition">Composition</SelectItem>
                    <SelectItem value="Unregistered">Unregistered</SelectItem>
                    <SelectItem value="Export">Export/SEZ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <FL label="PAN" />
                <Input value={form.pan} onChange={e => f('pan', e.target.value.toUpperCase())} placeholder="AAAAA0000A" maxLength={10} disabled={isView} className="h-9 font-mono text-sm" />
              </div>
              <div>
                <FL label="Payment Terms" />
                <Input value={form.payment_terms} onChange={e => f('payment_terms', e.target.value)} placeholder="Net 30" disabled={isView} className="h-9" />
              </div>
              <div>
                <FL label="Credit Days" />
                <Input type="number" value={form.credit_days} onChange={e => f('credit_days', parseInt(e.target.value) || 0)} min={0} disabled={isView} className="h-9" />
              </div>
              <div>
                <FL label="Credit Limit (Rs.)" />
                <Input type="number" value={form.credit_limit} onChange={e => f('credit_limit', e.target.value)} min={0} placeholder="0 = unlimited" disabled={isView} className="h-9" />
              </div>
            </div>
          </Section>

          {/* â”€â”€ Bank Details â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <Section icon={Landmark} title="Bank Details">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <FL label="Bank Name" />
                <Input value={form.bank_name} onChange={e => f('bank_name', e.target.value)} placeholder="HDFC Bank" disabled={isView} className="h-9" />
              </div>
              <div>
                <FL label="Account Name" />
                <Input value={form.account_name} onChange={e => f('account_name', e.target.value)} placeholder="ABC Industries Pvt Ltd" disabled={isView} className="h-9" />
              </div>
              <div>
                <FL label="Account Number" />
                <Input value={form.account_number} onChange={e => f('account_number', e.target.value)} placeholder="Account number" disabled={isView} className="h-9 font-mono text-sm" />
              </div>
              <div>
                <FL label="IFSC Code" />
                <Input value={form.ifsc_code} onChange={e => f('ifsc_code', e.target.value.toUpperCase())} placeholder="HDFC0001234" disabled={isView} className="h-9 font-mono text-sm" />
              </div>
            </div>
          </Section>

          {/* â”€â”€ Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          {!isView && (
            <div className="flex gap-3 rounded-xl bg-white p-6 shadow-sm">
              <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                {loading ? 'Saving...' : isEdit ? 'Update Customer' : 'Create Customer'}
              </Button>
              <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
            </div>
          )}
          {isView && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <Button type="button" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Close</Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

