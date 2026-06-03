'use client'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Info, Minus, Plus } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { getUserAllowedModuleKeys, isModuleVisibleInUi, moduleAccessSections, normalizeAllowedModuleKeys } from '@/lib/module-access'
import { toast, confirm } from '@/lib/feedback'

export default function UserForm({ editingItem, onClose }) {
  const { user, authHeaders, updateUser } = useAuth()
  const companyId = user?.company_id
  const canManageSuperAdminOnly = user?.is_super_admin || user?.is_platform_superadmin
  const visibleSections = useMemo(() => (
    (() => {
      const assignableKeys = new Set(getUserAllowedModuleKeys(user))
      return moduleAccessSections.map((section) => ({
        ...section,
        items: section.items.filter((item) => (
          isModuleVisibleInUi(item) && assignableKeys.has(item.key) && (!item.superAdminOnly || canManageSuperAdminOnly)
        ))
      })).filter((section) => section.items.length > 0)
    })()
  ), [canManageSuperAdminOnly, user])

  const allVisibleModuleKeys = useMemo(
    () => visibleSections.flatMap((section) => section.items.map((item) => item.key)),
    [visibleSections]
  )

  const [formData, setFormData] = useState({
    username: '',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    is_super_admin: false,
    allowed_module_keys: []
  })
  const [expandedSections, setExpandedSections] = useState(() => (
    visibleSections.reduce((acc, section, index) => {
      acc[section.section] = index === 0
      return acc
    }, {})
  ))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setExpandedSections((prev) => (
      visibleSections.reduce((acc, section, index) => {
        acc[section.section] = prev[section.section] || index === 0
        return acc
      }, {})
    ))
  }, [visibleSections])

  useEffect(() => {
    if (!user) return

    const initialAllowedModules = editingItem
      ? normalizeAllowedModuleKeys(editingItem.allowed_module_keys || []).filter((key) => allVisibleModuleKeys.includes(key))
      : []

    setFormData({
      username: editingItem?.username || '',
      first_name: editingItem?.first_name || '',
      last_name: editingItem?.last_name || '',
      email: editingItem?.email || '',
      password: '',
      is_super_admin: Boolean(editingItem?.is_super_admin),
      allowed_module_keys: editingItem
        ? (initialAllowedModules.length ? initialAllowedModules : allVisibleModuleKeys)
        : []
    })
  }, [editingItem, user, allVisibleModuleKeys])

  const handleModuleToggle = (moduleKey) => {
    setFormData((prev) => ({
      ...prev,
      allowed_module_keys: prev.allowed_module_keys.includes(moduleKey)
        ? prev.allowed_module_keys.filter((key) => key !== moduleKey)
        : [...prev.allowed_module_keys, moduleKey]
    }))
  }

  const handleSectionToggle = (sectionKey) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey]
    }))
  }

  const handleSectionCheckedChange = (section, checked) => {
    const childKeys = section.items.map((item) => item.key)
    setFormData((prev) => {
      const allowedSet = new Set(prev.allowed_module_keys)
      if (checked) {
        childKeys.forEach((key) => allowedSet.add(key))
      } else {
        childKeys.forEach((key) => allowedSet.delete(key))
      }
      return {
        ...prev,
        allowed_module_keys: [...allowedSet]
      }
    })
  }

  const getSectionCheckState = (section) => {
    const childKeys = section.items.map((item) => item.key)
    const selectedCount = childKeys.filter((key) => formData.allowed_module_keys.includes(key)).length
    if (selectedCount === 0) return false
    if (selectedCount === childKeys.length) return true
    return 'indeterminate'
  }

  const normalizedAllowedModules = useMemo(
    () => normalizeAllowedModuleKeys(formData.allowed_module_keys).filter((key) => allVisibleModuleKeys.includes(key)),
    [formData.allowed_module_keys, allVisibleModuleKeys]
  )

  const hasRequiredTextFields = Boolean(
    formData.username.trim() &&
    formData.first_name.trim() &&
    formData.last_name.trim() &&
    formData.email.trim() &&
    (editingItem || formData.password.trim())
  )

  const hasModuleSelection = formData.is_super_admin || normalizedAllowedModules.length > 0
  const canSubmit = hasRequiredTextFields && hasModuleSelection && !loading

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!formData.is_super_admin && normalizedAllowedModules.length === 0) {
      toast.warning('Select at least one submodule for this user, or mark the user as Super Admin.')
      return
    }

    setLoading(true)

    try {
      const url = editingItem ? `/api/users/${editingItem.id}` : '/api/users'
      const method = editingItem ? 'PUT' : 'POST'
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          company_id: companyId,
          username: formData.username,
          first_name: formData.first_name,
          last_name: formData.last_name,
          email: formData.email,
          password: formData.password || undefined,
          is_super_admin: formData.is_super_admin,
          allowed_module_keys: formData.is_super_admin ? allVisibleModuleKeys : normalizedAllowedModules
        })
      })

      const data = await response.json()
      if (!data.success) {
        throw new Error(data.error || data.message || 'Unable to save user')
      }

      if (editingItem?.id === user?.id) {
        updateUser({
          ...user,
          username: data.data.username,
          email: data.data.email,
          first_name: data.data.first_name,
          last_name: data.data.last_name,
          full_name: `${data.data.first_name || ''} ${data.data.last_name || ''}`.trim() || data.data.username,
          is_super_admin: data.data.is_super_admin,
          allowed_module_keys: data.data.allowed_module_keys || []
        })
      }

      toast.success(editingItem ? 'User updated successfully!' : 'User created successfully!')
      onClose()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  const FieldLabel = ({ label, tooltip }) => (
    <Label className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Info size={14} className="cursor-help text-slate-400" />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </Label>
  )

  return (
    <Card className="rounded-xl border-0 bg-white p-0 shadow-sm">
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h2 className="text-lg font-medium text-slate-950">{editingItem ? 'Account details' : 'New account details'}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Keep login details and permission scope clear before saving this user.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <FieldLabel label="Username *" tooltip="Short login name for company-wise auth." />
              <Input
                className="h-11"
                required
                value={formData.username}
                onChange={(event) => setFormData({ ...formData, username: event.target.value.toLowerCase() })}
                placeholder="atish"
              />
            </div>
            <div>
              <FieldLabel label="Email *" tooltip="User email. Can also be used for login." />
              <Input
                className="h-11"
                type="email"
                required
                value={formData.email}
                onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                placeholder="user@ekoserp.com"
              />
            </div>
            <div>
              <FieldLabel label="First Name *" tooltip="User's first name." />
              <Input
                className="h-11"
                required
                value={formData.first_name}
                onChange={(event) => setFormData({ ...formData, first_name: event.target.value })}
                placeholder="First name"
              />
            </div>
            <div>
              <FieldLabel label="Last Name *" tooltip="User's last name." />
              <Input
                className="h-11"
                required
                value={formData.last_name}
                onChange={(event) => setFormData({ ...formData, last_name: event.target.value })}
                placeholder="Last name"
              />
            </div>
            <div className="md:col-span-2">
              <FieldLabel label={editingItem ? 'Reset Password' : 'Password *'} tooltip={editingItem ? 'Leave blank to keep the current password.' : 'Set a strong password for the user.'} />
              <Input
                className="h-11"
                type="password"
                required={!editingItem}
                value={formData.password}
                onChange={(event) => setFormData({ ...formData, password: event.target.value })}
                placeholder="Enter password"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-6">
            <Checkbox
              id="super_admin"
              checked={formData.is_super_admin}
              onCheckedChange={(checked) => setFormData({ ...formData, is_super_admin: Boolean(checked) })}
            />
            <label htmlFor="super_admin" className="cursor-pointer text-sm font-medium leading-none">
              Super Admin (full access inside this company)
            </label>
          </div>

          <div className="rounded-xl bg-gray-50 p-6">
            <FieldLabel
              label="Module & Submodule Access"
              tooltip="Select exactly which modules and submodules this user can see in the sidebar. Main-module checkboxes control all their submodules."
            />

            {formData.is_super_admin ? (
              <div className="rounded-xl bg-green-50 p-6 text-sm text-green-600">
                Super Admin is enabled, so this user will automatically get access to all modules and submodules.
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-xl bg-white shadow-sm">
                {visibleSections.map((section) => {
                  const checkState = getSectionCheckState(section)
                  const isExpanded = expandedSections[section.section]

                  return (
                    <div
                      key={section.section}
                      className={`bg-white ${section !== visibleSections[visibleSections.length - 1] ? 'border-b border-gray-100' : ''}`}
                    >
                      <div className="flex items-center gap-6 p-6">
                        <Checkbox
                          id={`section-${section.section}`}
                          checked={checkState}
                          onCheckedChange={(checked) => handleSectionCheckedChange(section, Boolean(checked))}
                          className="border-slate-400 data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white data-[state=indeterminate]:border-blue-600 data-[state=indeterminate]:bg-blue-600 data-[state=indeterminate]:text-white"
                        />
                        <label htmlFor={`section-${section.section}`} className="flex-1 cursor-pointer text-sm font-medium text-slate-950">
                          {section.title}
                        </label>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 rounded-xl p-0 text-slate-500 hover:bg-gray-50 hover:text-slate-900"
                          onClick={() => handleSectionToggle(section.section)}
                        >
                          {isExpanded ? <Minus size={16} /> : <Plus size={16} />}
                        </Button>
                      </div>

                      {isExpanded && (
                        <div className="space-y-1 px-6 pb-6 pl-16">
                          {section.items.map((item) => (
                            <div key={item.key} className="flex items-start gap-3 py-2">
                              <Checkbox
                                id={`module-${item.key}`}
                                checked={formData.allowed_module_keys.includes(item.key)}
                                onCheckedChange={() => handleModuleToggle(item.key)}
                                className="border-slate-300 data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white"
                              />
                              <label htmlFor={`module-${item.key}`} className="cursor-pointer text-sm leading-5 text-muted-foreground">
                                {item.label}
                              </label>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
            {!formData.is_super_admin && (
              <p className="mt-6 text-sm text-muted-foreground">
                Select at least 1 module or submodule to enable user creation.
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-6 pt-2">
            <Button type="button" variant="outline" className="transition-all" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit} className="transition-all">
              {loading ? 'Saving...' : (editingItem ? 'Update user' : 'Create user')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
