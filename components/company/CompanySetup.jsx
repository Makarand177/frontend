'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { Building2, Upload, CheckCircle, Info } from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]{1}$/
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/
const CIN_REGEX = /^[A-Z0-9]{21}$/

// Helper component for field labels with tooltips
const FieldLabel = ({ label, required, tooltip }) => (
  <Label className="mb-2 flex items-center gap-1.5">
    {label}{required && ' *'}
    {tooltip && (
      <Tooltip>
        <TooltipTrigger asChild>
          <Info size={14} className="text-slate-400 hover:text-blue-500 cursor-help" />
        </TooltipTrigger>
        <TooltipContent className="max-w-xs bg-slate-800 text-white p-2 rounded">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    )}
  </Label>
);

export default function CompanySetup({ onComplete }) {
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)

  const [formData, setFormData] = useState({
    // Basic
    company_name: '',
    legal_entity_type: 'Private Limited Company (Pvt Ltd)',
    established_date: '',
    industry_type: 'Manufacturing',

    // Tax & Legal
    gstin: '',
    pan: '',
    tan: '',
    cin: '',
    msme_number: '',

    // Contact
    registered_address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    mobile: '',
    email: '',
    website: '',

    // Banking
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    branch_name: '',

    // Owner
    owner_name: '',
    owner_designation: 'Proprietor',
    owner_contact: '',
    owner_email: '',

    // Settings
    financial_year_start: 4,
    currency: 'INR'
  })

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

  const handleLogoSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.warning('File size must be less than 2MB')
        return
      }
      setLogoFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setLogoPreview(reader.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const validateGSTIN = (gstin) => {
    return GSTIN_REGEX.test(gstin)
  }

  const validatePAN = (pan) => {
    return PAN_REGEX.test(pan)
  }

  const handleSubmit = async () => {
    const missingFields = []

    if (!formData.company_name?.trim()) missingFields.push('Company Name')
    if (!formData.registered_address?.trim()) missingFields.push('Registered Address')
    if (!formData.city?.trim()) missingFields.push('City')
    if (!formData.state?.trim()) missingFields.push('State')
    if (!formData.pincode?.trim()) missingFields.push('PIN Code')
    if (!formData.phone?.trim()) missingFields.push('Phone')
    if (!formData.email?.trim()) missingFields.push('Email')
    if (!formData.owner_name?.trim()) missingFields.push('Owner Name')

    if (missingFields.length) {
      toast.warning(`Please fill these required fields: ${missingFields.join(', ')}`)
      return
    }

    if (!/^\d{6}$/.test(formData.pincode.trim())) {
      toast.warning('PIN Code must be exactly 6 digits')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      toast.warning('Invalid Email format')
      return
    }

    if (formData.gstin && !validateGSTIN(formData.gstin)) {
      toast.warning('Invalid GSTIN format. Must be 15 characters (e.g., 27ABCDE1234F1Z5)')
      return
    }

    // Validate PAN if provided
    if (formData.pan && !validatePAN(formData.pan)) {
      toast.warning('Invalid PAN format. Must be 10 characters (e.g., ABCDE1234F)')
      return
    }

    if (formData.tan && !TAN_REGEX.test(formData.tan)) {
      toast.warning('Invalid TAN format. Must be 10 characters (e.g., ABCD12345E)')
      return
    }

    if (formData.cin && !CIN_REGEX.test(formData.cin)) {
      toast.warning('Invalid CIN format. Must be 21 characters.')
      return
    }

    if (formData.ifsc_code && !IFSC_REGEX.test(formData.ifsc_code)) {
      toast.warning('Invalid IFSC format. Must be 11 characters (e.g., HDFC0001234)')
      return
    }

    if (formData.owner_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.owner_email)) {
      toast.warning('Invalid Owner Email format')
      return
    }

    if (formData.account_number && !/^\d+$/.test(formData.account_number)) {
      toast.warning('Account Number must contain digits only')
      return
    }

    setLoading(true)

    try {
      // Prepare data with proper null handling for empty fields
      const dataToSend = {
        ...formData,
        established_date: formData.established_date === '' ? null : formData.established_date,
        account_number: formData.account_number === '' ? null : formData.account_number,
        pincode: formData.pincode === '' ? null : parseInt(formData.pincode, 10)
      }

      // Step 1: Create company
      const response = await fetch('/api/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSend)
      })

      const data = await response.json()

      if (!data.success) {
        throw new Error(data.error)
      }

      // Step 2: Upload logo if selected
      if (logoFile) {
        const logoFormData = new FormData()
        logoFormData.append('logo', logoFile)

        await fetch('/api/company/logo', {
          method: 'POST',
          body: logoFormData
        })
      }

      // Success!
      setStep(3)
      setTimeout(() => {
        onComplete()
      }, 2000)

    } catch (error) {
      toast.error(error.message)
      setLoading(false)
    }
  }

  // Step 1: Basic Info
  if (step === 1) {
    return (
      <div className="fixed inset-0 bg-slate-900 bg-opacity-50 flex items-center justify-center z-50">
        <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
          <CardHeader>
            <div className="flex items-center gap-3 mb-2">
              <Building2 size={32} className="text-blue-600" />
              <div>
                <CardTitle className="text-2xl">Welcome to EkosERP!</CardTitle>
                <CardDescription>Let's set up your company first (Step 1 of 2)</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">

            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">Basic Information</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <FieldLabel
                    label="Company Name"
                    required
                    tooltip="Enter your company's trading/brand name as used in business transactions"
                  />
                  <Input
                    value={formData.company_name}
                    onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                    placeholder="Your Company Name"
                  />
                </div>

                <div>
                  <FieldLabel
                    label="Legal Entity Type"
                    required
                    tooltip="Select the legal structure of your business as per registration. Affects compliance requirements."
                  />
                  <Select value={formData.legal_entity_type} onValueChange={(v) => setFormData({ ...formData, legal_entity_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Sole Proprietorship">Sole Proprietorship</SelectItem>
                      <SelectItem value="Partnership Firm">Partnership Firm</SelectItem>
                      <SelectItem value="Limited Liability Partnership (LLP)">LLP</SelectItem>
                      <SelectItem value="Private Limited Company (Pvt Ltd)">Pvt Ltd</SelectItem>
                      <SelectItem value="Public Limited Company (Ltd)">Public Ltd</SelectItem>
                      <SelectItem value="One Person Company (OPC)">OPC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <FieldLabel
                    label="Industry Type"
                    tooltip="Primary business activity. Affects GST filing requirements and report formats."
                  />
                  <Select value={formData.industry_type} onValueChange={(v) => setFormData({ ...formData, industry_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                      <SelectItem value="Trading">Trading</SelectItem>
                      <SelectItem value="Service">Service</SelectItem>
                      <SelectItem value="Mixed">Mixed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <FieldLabel
                    label="Established Date"
                    tooltip="Date when your business was founded or incorporated. Shown on reports."
                  />
                  <Input
                    type="date"
                    value={formData.established_date}
                    onChange={(e) => setFormData({ ...formData, established_date: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Tax Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">Tax & Legal Information</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <FieldLabel
                    label="GSTIN"
                    tooltip="15-digit GST Identification Number. First 2 digits are state code. Required for GST invoicing."
                  />
                  <Input
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                    placeholder="27ABCDE1234F1Z5"
                    maxLength={15}
                  />
                  <p className="text-xs text-slate-500 mt-1">15 characters GST number</p>
                </div>

                <div>
                  <FieldLabel
                    label="PAN"
                    tooltip="Permanent Account Number issued by Income Tax Dept. Required for TDS compliance."
                  />
                  <Input
                    value={formData.pan}
                    onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                    placeholder="ABCDE1234F"
                    maxLength={10}
                  />
                  <p className="text-xs text-slate-500 mt-1">10 characters PAN</p>
                </div>

                <div>
                  <FieldLabel
                    label="TAN (for TDS)"
                    tooltip="Tax Deduction Account Number. Required if you deduct TDS on payments to vendors."
                  />
                  <Input
                    value={formData.tan}
                    onChange={(e) => setFormData({ ...formData, tan: e.target.value.toUpperCase() })}
                    placeholder="ABCD12345E"
                    maxLength={10}
                  />
                </div>

                <div>
                  <FieldLabel
                    label="MSME/Udyam Number"
                    tooltip="Udyam Registration Number for MSME benefits. Format: UDYAM-XX-00-0000000"
                  />
                  <Input
                    value={formData.msme_number}
                    onChange={(e) => setFormData({ ...formData, msme_number: e.target.value })}
                    placeholder="UDYAM-XX-00-0000000"
                  />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">Contact Information</h3>

              <div className="space-y-4">
                <div>
                  <FieldLabel
                    label="Registered Address"
                    required
                    tooltip="Official address registered with govt authorities. Used on invoices and legal documents."
                  />
                  <Textarea
                    value={formData.registered_address}
                    onChange={(e) => setFormData({ ...formData, registered_address: e.target.value })}
                    placeholder="Full registered address"
                    rows={2}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel label="City" required tooltip="City where your business is located." />
                    <Input
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="Pune"
                    />
                  </div>

                  <div>
                    <FieldLabel label="State" required tooltip="State for GST state code determination." />
                    <Input
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      placeholder="Maharashtra"
                    />
                  </div>

                  <div>
                    <FieldLabel label="PIN Code" required tooltip="6-digit postal code for delivery and tax jurisdiction." />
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
                      placeholder="411001"
                      className={pincodeError ? 'border-red-500 focus:ring-red-500' : ''}
                    />
                    {pincodeError && (
                      <p className="text-red-500 text-xs mt-1">Enter only numbers (6 digits)</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel label="Phone" required tooltip="Landline number with STD code. Shown on invoices." />
                    <Input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 20 1234 5678"
                    />
                  </div>

                  <div>
                    <FieldLabel label="Mobile" tooltip="Mobile number for quick contact." />
                    <Input
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  <div>
                    <FieldLabel label="Email" required tooltip="Primary business email for correspondence and notifications." />
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="info@company.com"
                    />
                  </div>

                  <div>
                    <FieldLabel label="Website" tooltip="Company website URL if available." />
                    <Input
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                      placeholder="www.company.com"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button onClick={() => setStep(2)} size="lg">
                Next: Owner & Banking Details ->
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Step 2: Owner & Banking
  if (step === 2) {
    return (
      <div className="fixed inset-0 bg-slate-900 bg-opacity-50 flex items-center justify-center z-50">
        <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
          <CardHeader>
            <CardTitle className="text-2xl">Almost Done! (Step 2 of 2)</CardTitle>
            <CardDescription>Owner details, banking, and logo</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">

            {/* Owner Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">Owner/Director Information</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Owner Name" required tooltip="Full name of the proprietor, MD, or primary director." />
                  <Input
                    value={formData.owner_name}
                    onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                    placeholder="Full name"
                  />
                </div>

                <div>
                  <FieldLabel label="Designation" tooltip="Title/position of the owner (e.g., Proprietor, MD, Partner)." />
                  <Input
                    value={formData.owner_designation}
                    onChange={(e) => setFormData({ ...formData, owner_designation: e.target.value })}
                    placeholder="Proprietor / MD / Partner"
                  />
                </div>

                <div>
                  <FieldLabel label="Owner Contact" tooltip="Personal mobile number of the owner for urgent contact." />
                  <Input
                    value={formData.owner_contact}
                    onChange={(e) => setFormData({ ...formData, owner_contact: e.target.value })}
                    placeholder="+91 98765 43210"
                  />
                </div>

                <div>
                  <FieldLabel label="Owner Email" tooltip="Personal email of the owner." />
                  <Input
                    type="email"
                    value={formData.owner_email}
                    onChange={(e) => setFormData({ ...formData, owner_email: e.target.value })}
                    placeholder="owner@company.com"
                  />
                </div>
              </div>
            </div>

            {/* Banking */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">Banking Information (Optional)</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Bank Name" tooltip="Name of your primary business bank. Shown on invoices for payments." />
                  <Input
                    value={formData.bank_name}
                    onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                    placeholder="HDFC Bank"
                  />
                </div>

                <div>
                  <FieldLabel label="Account Number" tooltip="Current account number for receiving payments." />
                  <Input
                    value={formData.account_number}
                    onChange={(e) => setFormData({ ...formData, account_number: e.target.value.replace(/\D/g, '') })}
                    inputMode="numeric"
                    placeholder="1234567890"
                  />
                </div>

                <div>
                  <FieldLabel label="IFSC Code" tooltip="11-character bank IFSC code. Required for NEFT/RTGS payments." />
                  <Input
                    value={formData.ifsc_code}
                    onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value.toUpperCase() })}
                    placeholder="HDFC0001234"
                    maxLength={11}
                  />
                </div>

                <div>
                  <FieldLabel label="Branch Name" tooltip="Bank branch name/location for reference." />
                  <Input
                    value={formData.branch_name}
                    onChange={(e) => setFormData({ ...formData, branch_name: e.target.value })}
                    placeholder="Pune Main Branch"
                  />
                </div>
              </div>
            </div>

            {/* Logo Upload */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg border-b pb-2">Company Logo (Optional)</h3>

              <div className="flex items-start gap-4">
                <div className="flex-1">
                  <Label className="mb-2 block">Upload Logo</Label>
                  <Input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    onChange={handleLogoSelect}
                    className="mt-2"
                  />
                  <p className="text-xs text-slate-500 mt-1">Max 2MB, JPG/PNG only</p>
                </div>

                {logoPreview && (
                  <div className="border rounded-lg p-4 bg-slate-50">
                    <p className="text-xs text-slate-600 mb-2">Preview:</p>
                    <img src={logoPreview} alt="Logo preview" className="w-24 h-24 object-contain" />
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between gap-3 pt-4 border-t">
              <Button onClick={() => setStep(1)} variant="outline">
                Back
              </Button>
              <Button onClick={handleSubmit} disabled={loading} size="lg">
                {loading ? 'Setting up...' : 'Complete Setup ->'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Step 3: Success
  return (
    <div className="fixed inset-0 bg-slate-900 bg-opacity-50 flex items-center justify-center z-50">
      <Card className="w-full max-w-md text-center">
        <CardContent className="pt-6 pb-6">
          <CheckCircle size={64} className="text-green-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Setup Complete!</h2>
          <p className="text-slate-600">Loading your dashboard...</p>
        </CardContent>
      </Card>
    </div>
  )
}
