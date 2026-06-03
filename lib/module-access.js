'use client'

export const moduleAccessSections = [
  {
    section: 'main',
    title: 'Main',
    items: [
      { key: 'dashboard', tabId: 'dashboard', label: 'Dashboard' }
    ]
  },
  {
    section: 'organization',
    title: 'Organization',
    items: [
      { key: 'company', tabId: 'company', label: 'Company' },
      { key: 'subscription', tabId: 'subscription', label: 'Subscription' },
      { key: 'departments', tabId: 'departments', label: 'Departments' },
      { key: 'users', tabId: 'users', label: 'Users', superAdminOnly: true },
      { key: 'whatsapp', tabId: 'whatsapp', label: 'WhatsApp Assistant', superAdminOnly: true }
    ]
  },
  {
    section: 'masterData',
    title: 'Master Data',
    items: [
      { key: 'customers', tabId: 'customers', label: 'Customers' },
      { key: 'suppliers', tabId: 'suppliers', label: 'Suppliers' },
      { key: 'vendors', tabId: 'vendors', label: 'Vendors' },
      { key: 'hsn', tabId: 'hsn', label: 'HSN Master' }
    ]
  },
  {
    section: 'machineManagement',
    title: 'Machine Management',
    items: [
      { key: 'machines', tabId: 'machines', label: 'Machine Master' },
      { key: 'instruments', tabId: 'instruments', label: 'Instrument Master' },
      { key: 'machine-service', tabId: 'machine-service', label: 'Machine Servicing / AMC' },
      { key: 'calibrations', tabId: 'calibrations', label: 'M / I Calibration' },
      { key: 'machine-vendors', tabId: 'machine-vendors', label: 'Machine Vendors' },
      { key: 'machine-vendor-invoices', tabId: 'machine-vendor-invoices', label: 'MV Invoices' },
      { key: 'machine-vendor-payments', tabId: 'machine-vendor-payments', label: 'MV Outward Payments' }
    ]
  },
  {
    section: 'salesManagement',
    title: 'Sales Management',
    items: [
      { key: 'sales-rfq', tabId: 'sales-rfq', label: 'Sales RFQ' },
      { key: 'rfq-lifecycle', tabId: 'rfq-lifecycle', label: 'RFQ Lifecycle' }
    ]
  },
  {
    section: 'sales',
    title: 'Customer Management',
    items: [
      { key: 'workorders', tabId: 'workorders', label: 'Work Order / Sales Order' },
      { key: 'bom', tabId: 'bom', label: 'Bill of Materials (BOM)' },
      { key: 'bom-templates', tabId: 'bom-templates', label: 'BOM Templates' },
      { key: 'customer-inward-grn', tabId: 'customer-inward-grn', label: 'Customer Inward GRN' },
      { key: 'customer-outward-grn', tabId: 'customer-outward-grn', label: 'Customer Outward GRN/Challan' },
      { key: 'customer-invoices', tabId: 'customer-invoices', label: 'Customer Invoices' },
      { key: 'customer-payments', tabId: 'customer-payments', label: 'Customer Inward Payment' },
      { key: 'customer-debit-notes', tabId: 'customer-debit-notes', label: 'Customer Debit Note' },
      { key: 'proforma-customer', tabId: 'proforma-customer', label: 'Customer Proforma Invoices' }
    ]
  },
  {
    section: 'production',
    title: 'Production Management',
    items: [
      { key: 'process-master', tabId: 'process-master', label: 'Process Master' },
      { key: 'workflow-templates', tabId: 'workflow-templates', label: 'Workflow Templates' },
      { key: 'production-wo-bom', tabId: 'production-wo-bom', label: 'Production WO - BOM' },
      { key: 'wo-workflow', tabId: 'wo-workflow', label: 'WO Workflow' },
      { key: 'production-scheduler', tabId: 'production-scheduler', label: 'Production Scheduler' },
      { key: 'daily-production', tabId: 'daily-production', label: 'Daily Production Log' },
      { key: 'quality-control', tabId: 'quality-control', label: 'Quality Control (QC)' }
    ]
  },
  {
    section: 'purchase',
    title: 'Supplier Management',
    items: [
      { key: 'supplier-purchase-orders', tabId: 'supplier-purchase-orders', label: 'Supplier Purchase Order' },
      { key: 'supplier-grn', tabId: 'supplier-grn', label: 'Supplier GRN/Challan' },
      { key: 'supplier-invoices', tabId: 'supplier-invoices', label: 'Supplier Invoice' },
      { key: 'supplier-payments', tabId: 'supplier-payments', label: 'Supplier Outward Payment' },
      { key: 'supplier-debit-notes', tabId: 'supplier-debit-notes', label: 'Supplier Debit Note' }
    ]
  },
  {
    section: 'subcontracting',
    title: 'Vendor Management',
    items: [
      { key: 'vendor-purchase-orders', tabId: 'vendor-purchase-orders', label: 'Vendor Purchase Order' },
      { key: 'vendor-invoices', tabId: 'vendor-invoices', label: 'Vendor Invoice' },
      { key: 'vendor-outward-grn', tabId: 'vendor-outward-grn', label: 'Vendor Outward GRN/Challan' },
      { key: 'vendor-inward-grn', tabId: 'vendor-inward-grn', label: 'Vendor Inward GRN/Challan' },
      { key: 'vendor-payments', tabId: 'vendor-payments', label: 'Vendor Outward Payment' },
      { key: 'vendor-debit-notes', tabId: 'vendor-debit-notes', label: 'Vendor Debit Note' },
      { key: 'proforma-vendor', tabId: 'proforma-vendor', label: 'Vendor Proforma Invoices' }
    ]
  },
  {
    section: 'inventory',
    title: 'Warehouse & Inventory',
    items: [
      { key: 'material-master', tabId: 'material-master', label: 'Material Master' },
      { key: 'warehouse-inventory', tabId: 'warehouse-inventory', label: 'Warehouse Inventory' },
      { key: 'inventory-supplier-grn', tabId: 'supplier-grn', label: 'Supplier GRN' }
    ]
  },
  {
    section: 'internalProcurement',
    title: 'Internal Procurement',
    items: [
      { key: 'internal-procurement-requests', tabId: 'internal-procurement-requests', label: 'Requisition Requests' },
      { key: 'internal-procurement-approvals', tabId: 'internal-procurement-approvals', label: 'RR Approval Queue', superAdminOnly: true },
      { key: 'internal-procurement-vendors', tabId: 'internal-procurement-vendors', label: 'RR Vendors' },
      { key: 'internal-procurement-pos', tabId: 'internal-procurement-pos', label: 'RR Purchase Orders' },
      { key: 'internal-procurement-invoices', tabId: 'internal-procurement-invoices', label: 'RR Invoices' },
      { key: 'internal-procurement-payments', tabId: 'internal-procurement-payments', label: 'RR Payments' }
    ]
  },
  {
    section: 'reports',
    title: 'Reports',
    items: [
      { key: 'daily-reports', tabId: 'daily-reports', label: 'Report Center' },
      { key: 'kpi-dashboard', tabId: 'kpi-dashboard', label: '📊 KPI Dashboard' }
    ]
  },
  {
    section: 'hr',
    title: 'HR Management',
    items: [
      { key: 'employees', tabId: 'employees', label: 'Employee Master' },
      { key: 'attendance', tabId: 'attendance', label: 'Attendance Register' },
      { key: 'overtime', tabId: 'overtime', label: 'Overtime Register' },
      { key: 'payroll-settings', tabId: 'payroll-settings', label: 'Payroll Settings' },
      { key: 'salary-advances', tabId: 'salary-advances', label: 'Salary Advance Register' },
      { key: 'quality-loss-recovery', tabId: 'quality-loss-recovery', label: 'Quality Loss Recovery' },
      { key: 'leave-management', tabId: 'leave-management', label: 'Leave Ledger & Holidays' },
      { key: 'payroll-run', tabId: 'payroll-run', label: 'Payroll Run' },
      { key: 'payslips', tabId: 'payslips', label: 'Payslips' },
      { key: 'interview-schedule', tabId: 'interview-schedule', label: 'Interview Scheduling' },
      { key: 'interview-lifecycle', tabId: 'interview-lifecycle', label: 'Interview Lifecycle' }
    ]
  }
]

const platformSuperadminSections = [
  {
    section: 'superadmin',
    title: 'Superadmin',
    items: [
      { key: 'platform-superadmin-all-companies', tabId: 'superadmin-all-companies', label: 'All Companies' }
    ]
  }
]

const hiddenUiModuleKeys = new Set(['subscription'])

export function isModuleVisibleInUi(itemOrKey) {
  const key = typeof itemOrKey === 'string' ? itemOrKey : itemOrKey?.key
  const tabId = typeof itemOrKey === 'string' ? itemOrKey : itemOrKey?.tabId
  return !hiddenUiModuleKeys.has(key) && !hiddenUiModuleKeys.has(tabId)
}

export const allModuleAccessItems = moduleAccessSections.flatMap((section) =>
  section.items.map((item) => ({
    ...item,
    section: section.section,
    sectionTitle: section.title
  }))
)

export const allModuleAccessKeys = allModuleAccessItems.map((item) => item.key)
const validKeySet = new Set(allModuleAccessKeys)

export function normalizeAllowedModuleKeys(keys = []) {
  const seen = new Set()
  return (Array.isArray(keys) ? keys : [])
    .map((key) => String(key || '').trim())
    .filter((key) => key && validKeySet.has(key) && !seen.has(key) && seen.add(key))
}

function intersectAllowedKeys(primaryKeys = [], limiterKeys = []) {
  const limiterSet = new Set(normalizeAllowedModuleKeys(limiterKeys))
  return normalizeAllowedModuleKeys(primaryKeys).filter((key) => limiterSet.has(key))
}

export function getCompanyLicensedModuleKeys(user) {
  if (user?.is_platform_superadmin) {
    return allModuleAccessKeys
  }

  const explicitLicensedKeys = normalizeAllowedModuleKeys(user?.company_licensed_module_keys || [])
  if (explicitLicensedKeys.length) {
    return explicitLicensedKeys
  }

  return allModuleAccessKeys
}

export function getUserAllowedModuleKeys(user) {
  if (user?.is_platform_superadmin) {
    return allModuleAccessKeys
  }

  const companyLicensedKeys = getCompanyLicensedModuleKeys(user)
  if (user?.is_super_admin) {
    return companyLicensedKeys
  }

  const normalized = normalizeAllowedModuleKeys(user?.allowed_module_keys || [])
  return intersectAllowedKeys(normalized, companyLicensedKeys)
}

export function getVisibleModuleAccessSections(user, { includeSuperAdminOnly = false } = {}) {
  const allowedKeys = new Set(getUserAllowedModuleKeys(user))
  const canSeeSuperAdminOnly = includeSuperAdminOnly || user?.is_super_admin || user?.is_platform_superadmin

  const visibleBaseSections = moduleAccessSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (!isModuleVisibleInUi(item)) {
          return false
        }
        // Super-admin-only items are system features, not billable modules.
        // Show them to admins regardless of subscription licensing.
        if (item.superAdminOnly) {
          return canSeeSuperAdminOnly
        }
        return allowedKeys.has(item.key)
      })
    }))
    .filter((section) => section.items.length > 0)

  if (user?.is_platform_superadmin) {
    return [...visibleBaseSections, ...platformSuperadminSections]
  }

  return visibleBaseSections
}

export function getAccessibleTabIdsForUser(user) {
  const allowedKeys = new Set(getUserAllowedModuleKeys(user))
  const tabIds = new Set()

  const isAdmin = Boolean(user?.is_super_admin || user?.is_platform_superadmin)
  allModuleAccessItems.forEach((item) => {
    if (!isModuleVisibleInUi(item)) return

    if (item.superAdminOnly) {
      if (!isAdmin) return
      // System admin items bypass licensing - same rationale as the sidebar filter.
      tabIds.add(item.tabId)
      return
    }
    if (allowedKeys.has(item.key)) {
      tabIds.add(item.tabId)
      if (item.tabId === 'material-master') {
        tabIds.add('material-create')
        tabIds.add('material-edit')
        tabIds.add('material-view')
      }
    }
  })

  if (user?.is_platform_superadmin) {
    platformSuperadminSections.forEach((section) => {
      section.items.forEach((item) => {
        tabIds.add(item.tabId)
      })
    })
  }

  return [...tabIds]
}

export function getFirstAccessibleTabForUser(user) {
  const accessibleTabs = getAccessibleTabIdsForUser(user)
  return accessibleTabs[0] || 'dashboard'
}

export function getAllowedSectionTitles(keys = [], user = null) {
  if (user?.is_super_admin || user?.is_platform_superadmin) {
    return moduleAccessSections
      .filter((section) => section.items.some((item) => isModuleVisibleInUi(item)))
      .map((section) => section.title)
  }

  const normalizedKeys = normalizeAllowedModuleKeys(keys)
  if (!normalizedKeys.length) {
    return moduleAccessSections
      .filter((section) => section.items.some((item) => isModuleVisibleInUi(item)))
      .map((section) => section.title)
  }

  const allowedSet = new Set(normalizedKeys)
  return moduleAccessSections
    .filter((section) => section.items.some((item) => isModuleVisibleInUi(item) && allowedSet.has(item.key)))
    .map((section) => section.title)
}
