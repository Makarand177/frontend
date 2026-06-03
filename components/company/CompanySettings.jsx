'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Upload, Save, RefreshCw, Edit, X } from 'lucide-react'
import { toDateInputValue } from '@/lib/date-input'
import { fetchProtectedFileObjectUrl, revokeObjectUrl } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'
import { useAuth } from '../auth/AuthContext'

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]{1}$/
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/
const CIN_REGEX = /^[A-Z0-9]{21}$/

function buildValidationMessage(formData) {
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
    return `Please fill these required fields: ${missingFields.join(', ')}`
  }

  if (!/^\d{6}$/.test(formData.pincode.trim())) {
    return 'PIN Code must be exactly 6 digits'
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
    return 'Invalid Email format'
  }

  if (formData.gstin && !GSTIN_REGEX.test(formData.gstin)) {
    return 'Invalid GSTIN format'
  }

  if (formData.pan && !PAN_REGEX.test(formData.pan)) {
    return 'Invalid PAN format'
  }

  if (formData.tan && !TAN_REGEX.test(formData.tan)) {
    return 'Invalid TAN format'
  }

  if (formData.cin && !CIN_REGEX.test(formData.cin)) {
    return 'Invalid CIN format'
  }

  if (formData.ifsc_code && !IFSC_REGEX.test(formData.ifsc_code)) {
    return 'IFSC Code must be exactly 11 characters in valid format, for example HDFC0001234.'
  }

  if (formData.owner_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.owner_email)) {
    return 'Invalid Owner Email format'
  }

  if (formData.account_number && !/^\d+$/.test(formData.account_number)) {
    return 'Account Number must contain digits only'
  }

  return null
}

function normalizeLegacyPlaceholder(value) {
  const normalized = String(value || '').trim()
  if (!normalized || normalized.toUpperCase() === 'NA') {
    return ''
  }
  return normalized
}

function buildCompanyRequestPayload(formData) {
  return {
    ...formData,
    established_date: formData.established_date === '' ? null : formData.established_date,
    account_number: formData.account_number === '' ? null : formData.account_number,
    pincode: formData.pincode === '' ? null : parseInt(formData.pincode, 10)
  }
}

export default function CompanySettings() {
  const { user, updateUser } = useAuth()
  const [loading, setLoading] = useState(false)
  const [fetchingData, setFetchingData] = useState(true)
  const [isEditing, setIsEditing] = useState(false) // View mode by default
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [currentLogo, setCurrentLogo] = useState(null)
  const [originalFormData, setOriginalFormData] = useState(null)

  useEffect(() => {
    return () => {
      if (currentLogo?.startsWith('blob:')) {
        revokeObjectUrl(currentLogo)
      }
    }
  }, [currentLogo])

  const [formData, setFormData] = useState({
    company_name: '',
    legal_entity_type: 'Private Limited Company (Pvt Ltd)',
    established_date: '',
    industry_type: 'Manufacturing',
    gstin: '',
    pan: '',
    tan: '',
    cin: '',
    msme_number: '',
    registered_address: '',
    factory_address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    mobile: '',
    email: '',
    website: '',
    fax: '',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    branch_name: '',
    upi_id: '',
    owner_name: '',
    owner_designation: 'Proprietor',
    owner_contact: '',
    owner_email: '',
    financial_year_start: 4,
    currency: 'INR'
  })

  useEffect(() => {
    fetchCompanyData()
  }, [])

  const fetchCompanyData = async () => {
    try {
      const response = await fetch('/api/company')
      const data = await response.json()

      if (data.success && data.exists) {
        const company = data.data

        const nextFormData = {
          company_name: company.company_name || '',
          legal_entity_type: company.legal_entity_type || '',
          established_date: toDateInputValue(company.established_date),
          industry_type: company.industry_type || '',
          gstin: company.gstin || '',
          pan: company.pan || '',
          tan: company.tan || '',
          cin: company.cin || '',
          msme_number: company.msme_number || '',
          registered_address: company.registered_address || '',
          factory_address: company.factory_address || '',
          city: normalizeLegacyPlaceholder(company.city),
          state: normalizeLegacyPlaceholder(company.state),
          pincode: Number(company.pincode) > 0 ? String(company.pincode) : '',
          phone: company.phone || '',
          mobile: company.mobile || '',
          email: company.email || '',
          website: company.website || '',
          fax: company.fax || '',
          bank_name: company.bank_name || '',
          account_number: company.account_number ? String(company.account_number) : '',
          ifsc_code: company.ifsc_code || '',
          branch_name: company.branch_name || '',
          upi_id: company.upi_id || '',
          owner_name: company.owner_name || '',
          owner_designation: company.owner_designation || '',
          owner_contact: company.owner_contact || '',
          owner_email: company.owner_email || '',
          financial_year_start: company.financial_year_start || 4,
          currency: company.currency || 'INR'
        }

        setFormData(nextFormData)
        setOriginalFormData(nextFormData)

        if (company.logo_path) {
          const { objectUrl } = await fetchProtectedFileObjectUrl('company-logo', user?.company_id || 'current')
          setCurrentLogo((previousLogo) => {
            if (previousLogo?.startsWith('blob:')) {
              revokeObjectUrl(previousLogo)
            }
            return objectUrl
          })
        } else {
          setCurrentLogo((previousLogo) => {
            if (previousLogo?.startsWith('blob:')) {
              revokeObjectUrl(previousLogo)
            }
            return null
          })
        }
      }
    } catch (error) {
      console.error('Error fetching company data:', error)
      toast.error('Error loading company data')
    }
    setFetchingData(false)
  }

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

  const handleSubmit = async (e) => {
    e.preventDefault()

    // For fields that show original value as placeholder hint, fall back to the
    // saved value when the user leaves the input blank.
    const effectiveFormData = {
      ...formData,
      registered_address: formData.registered_address?.trim() || originalFormData?.registered_address || '',
      city: formData.city?.trim() || originalFormData?.city || '',
      state: formData.state?.trim() || originalFormData?.state || ''
    }

    const dataToSend = buildCompanyRequestPayload(effectiveFormData)
    const originalData = originalFormData ? buildCompanyRequestPayload(originalFormData) : null
    const hasCompanyChanges = !originalData || JSON.stringify(dataToSend) !== JSON.stringify(originalData)

    if (!hasCompanyChanges && !logoFile) {
      toast.info('No changes to save')
      return
    }

    if (hasCompanyChanges) {
      const validationMessage = buildValidationMessage(effectiveFormData)
      if (validationMessage) {
        toast.warning(validationMessage)
        return
      }
    }

    setLoading(true)

    try {
      if (hasCompanyChanges) {
        const response = await fetch('/api/company', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dataToSend)
        })

        const data = await response.json()

        if (!data.success) {
          throw new Error(data.error)
        }
        if (data.user) {
          updateUser(data.user)
        }
      }

      if (logoFile) {
        const logoFormData = new FormData()
        logoFormData.append('logo', logoFile)

        const logoResponse = await fetch('/api/company/logo', {
          method: 'POST',
          body: logoFormData
        })
        const logoData = await logoResponse.json().catch(() => ({}))
        if (!logoResponse.ok || !logoData.success) {
          throw new Error(logoData.error || 'Logo upload failed')
        }
        if (logoData.user) {
          updateUser(logoData.user)
        }
      }

      toast.success('Company details updated successfully!')

      // Fix 2: Don't reload, just refresh data and exit edit mode
      setIsEditing(false)
      setLogoFile(null)
      setLogoPreview(null)
      await fetchCompanyData()

    } catch (error) {
      toast.error(error.message)
    }
    setLoading(false)
  }

  const handleCancel = () => {
    setIsEditing(false)
    setLogoFile(null)
    setLogoPreview(null)
    fetchCompanyData() // Reset to original data
  }

  if (fetchingData) {
    return (
      <div className="w-full">
        <div className="rounded-xl bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-6 h-8 w-8 animate-spin rounded-full border-2 border-gray-100 border-t-blue-600"></div>
          <p className="text-sm text-muted-foreground">Loading company details...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Organization</p>
          <h1 className="text-2xl font-semibold text-slate-950">Company settings</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isEditing ? 'Edit your company information' : 'View your company information'}
          </p>
        </div>

        {!isEditing && (
          <Button
            onClick={() => {
              setFormData((prev) => ({
                ...prev,
                registered_address: '',
                city: '',
                state: ''
              }))
              setIsEditing(true)
            }}
            className="transition-all"
          >
            <Edit size={16} className="mr-2" />
            Edit company
          </Button>
        )}
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="mb-6 rounded-xl border-0 bg-white p-0 shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle className="flex items-center gap-2">
              <Building2 size={20} />
              Basic information
            </CardTitle>
            <CardDescription>Legal identity and operating profile for this company.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-8 pt-2">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Company Name *</Label>
                <Input
                  className="h-11"
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  required
                  disabled={!isEditing}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Legal Entity Type *</Label>
                <Select
                  value={formData.legal_entity_type}
                  onValueChange={(v) => setFormData({ ...formData, legal_entity_type: v })}
                  disabled={!isEditing}
                >
                  <SelectTrigger><SelectValue placeholder="" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sole Proprietorship">Sole Proprietorship</SelectItem>
                    <SelectItem value="Partnership Firm">Partnership Firm</SelectItem>
                    <SelectItem value="Limited Liability Partnership (LLP)">LLP</SelectItem>
                    <SelectItem value="Private Limited Company (Pvt Ltd)">Pvt Ltd</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Industry Type</Label>
                <Select
                  value={formData.industry_type}
                  onValueChange={(v) => setFormData({ ...formData, industry_type: v })}
                  disabled={!isEditing}
                >
                  <SelectTrigger><SelectValue placeholder="" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                    <SelectItem value="Trading">Trading</SelectItem>
                    <SelectItem value="Service">Service</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Established Date</Label>
                <Input
                  className="h-11"
                  type={isEditing ? 'date' : 'text'}
                  value={formData.established_date}
                  onChange={(e) => setFormData({ ...formData, established_date: e.target.value })}
                  placeholder=""
                  disabled={!isEditing}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 rounded-xl border-0 bg-white p-0 shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle>Tax & legal</CardTitle>
            <CardDescription>Registration numbers used on statutory and finance documents.</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8 pt-2">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">GSTIN</Label>
                <Input
                  className="h-11"
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                  maxLength={15}
                  disabled={!isEditing}
                  placeholder={isEditing ? '27ABCDE1234F1Z5' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">PAN</Label>
                <Input
                  className="h-11"
                  value={formData.pan}
                  onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                  maxLength={10}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'ABCDE1234F' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">TAN (for TDS)</Label>
                <Input
                  className="h-11"
                  value={formData.tan}
                  onChange={(e) => setFormData({ ...formData, tan: e.target.value.toUpperCase() })}
                  maxLength={10}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'ABCD12345E' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">CIN (for Companies)</Label>
                <Input
                  className="h-11"
                  value={formData.cin}
                  onChange={(e) => setFormData({ ...formData, cin: e.target.value.toUpperCase() })}
                  maxLength={21}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'U12345MH2020PTC123456' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">MSME/Udyam Number</Label>
                <Input
                  className="h-11"
                  value={formData.msme_number}
                  onChange={(e) => setFormData({ ...formData, msme_number: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'UDYAM-XX-00-0000000' : ''}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 rounded-xl border-0 bg-white p-0 shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle>Contact information</CardTitle>
            <CardDescription>Address and communication details shown across documents.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-8 pt-2">
            <div>
              <Label className="mb-2 block text-sm text-muted-foreground">Registered Address *</Label>
              <Textarea
                className="min-h-24"
                value={formData.registered_address}
                onChange={(e) => setFormData({ ...formData, registered_address: e.target.value })}
                rows={2}
                disabled={!isEditing}
                placeholder={isEditing ? (originalFormData?.registered_address || 'Plot 12, MIDC Industrial Area, Bhosari') : ''}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">City *</Label>
                <Input
                  className="h-11"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? (originalFormData?.city || 'Pune') : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">State *</Label>
                <Input
                  className="h-11"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? (originalFormData?.state || 'Maharashtra') : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">PIN Code *</Label>
                <Input
                  className={`h-11 ${pincodeError ? 'border-red-500 focus:ring-red-500' : ''}`}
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
                  required
                  disabled={!isEditing}
                />
                {pincodeError && (
                  <p className="mt-2 text-sm text-red-600">Enter only numbers (6 digits)</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Phone *</Label>
                <Input
                  className="h-11"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  required
                  disabled={!isEditing}
                  placeholder={isEditing ? '+91 20 1234 5678' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Mobile</Label>
                <Input
                  className="h-11"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? '+91 98765 43210' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Email *</Label>
                <Input
                  className="h-11"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  disabled={!isEditing}
                  placeholder={isEditing ? 'info@company.com' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Website</Label>
                <Input
                  className="h-11"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'www.company.com' : ''}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 rounded-xl border-0 bg-white p-0 shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle>Owner/director information</CardTitle>
            <CardDescription>Primary owner contact used for company administration.</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8 pt-2">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Owner Name *</Label>
                <Input
                  className="h-11"
                  value={formData.owner_name}
                  onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                  required
                  disabled={!isEditing}
                  placeholder="Full name"
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Designation</Label>
                <Input
                  className="h-11"
                  value={formData.owner_designation}
                  onChange={(e) => setFormData({ ...formData, owner_designation: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'Proprietor / MD / Partner' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Owner Contact</Label>
                <Input
                  className="h-11"
                  value={formData.owner_contact}
                  onChange={(e) => setFormData({ ...formData, owner_contact: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? '+91 98765 43210' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Owner Email</Label>
                <Input
                  className="h-11"
                  type="email"
                  value={formData.owner_email}
                  onChange={(e) => setFormData({ ...formData, owner_email: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'owner@company.com' : ''}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 rounded-xl border-0 bg-white p-0 shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle>Banking information</CardTitle>
            <CardDescription>Bank details used on invoices and outward documents.</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8 pt-2">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Bank Name</Label>
                <Input
                  className="h-11"
                  value={formData.bank_name}
                  onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'HDFC Bank' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Account Number</Label>
                <Input
                  className="h-11"
                  value={formData.account_number}
                  onChange={(e) => setFormData({ ...formData, account_number: e.target.value.replace(/\D/g, '') })}
                  inputMode="numeric"
                  disabled={!isEditing}
                  placeholder={isEditing ? '1234567890' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">IFSC Code</Label>
                <Input
                  className="h-11"
                  value={formData.ifsc_code}
                  onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value.toUpperCase() })}
                  maxLength={11}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'HDFC0001234' : ''}
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm text-muted-foreground">Branch Name</Label>
                <Input
                  className="h-11"
                  value={formData.branch_name}
                  onChange={(e) => setFormData({ ...formData, branch_name: e.target.value })}
                  disabled={!isEditing}
                  placeholder={isEditing ? 'Pune Main Branch' : ''}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 rounded-xl border-0 bg-white p-0 shadow-sm">
          <CardHeader className="px-6 pb-6 pt-8">
            <CardTitle className="flex items-center gap-2">
              <Upload size={20} />
              Company logo
            </CardTitle>
            <CardDescription>Upload the logo shown in the sidebar and company documents.</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8 pt-2">
            <div className="flex flex-col gap-6 md:flex-row md:items-start">
              <div className="flex-1">
                {isEditing && (
                  <>
                    <Label className="mb-2 block text-sm text-muted-foreground">Upload New Logo</Label>
                    <label className="block">
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png"
                        onChange={handleLogoSelect}
                        className="hidden"
                        id="logo-upload"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full transition-all"
                        onClick={() => document.getElementById('logo-upload').click()}
                      >
                        Choose File
                      </Button>
                    </label>
                    <p className="mt-2 text-sm text-muted-foreground">Max 2MB, JPG/PNG only</p>
                  </>
                )}
                {!isEditing && currentLogo && (
                  <p className="text-sm text-muted-foreground">Current logo displayed below</p>
                )}
                {!isEditing && !currentLogo && (
                  <p className="text-sm text-muted-foreground">No logo uploaded</p>
                )}
              </div>

              {logoPreview && isEditing && (
                <div className="rounded-xl bg-gray-50 p-6">
                  <p className="mb-2 text-sm text-muted-foreground">New preview</p>
                  <img src={logoPreview} alt="New logo" className="h-24 w-24 object-contain" />
                </div>
              )}

              {currentLogo && !logoPreview && (
                <div className="rounded-xl bg-gray-50 p-6">
                  <p className="mb-2 text-sm text-muted-foreground">{isEditing ? 'Current logo' : 'Logo'}</p>
                  <img src={currentLogo} alt="Company logo" className="h-24 w-24 object-contain" />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {isEditing && (
          <div className="flex flex-wrap justify-end gap-6 rounded-xl bg-white p-6 shadow-sm">
            <Button type="button" variant="outline" onClick={handleCancel} className="transition-all">
              <X size={16} className="mr-2" />
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="transition-all">
              <Save size={16} className="mr-2" />
              {loading ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        )}
      </form>
    </div>
  )
}
