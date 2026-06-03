'use client'

export const paidSubscriptionModules = [
  { key: 'machineManagement', title: 'Machine Management', monthlyCharge: 500 },
  { key: 'salesManagement', title: 'Sales Management', monthlyCharge: 500 },
  { key: 'sales', title: 'Customer Management', monthlyCharge: 1000 },
  { key: 'production', title: 'Production Management', monthlyCharge: 1000 },
  { key: 'purchase', title: 'Supplier Management', monthlyCharge: 1000 },
  { key: 'subcontracting', title: 'Vendor Management', monthlyCharge: 1000 },
  { key: 'inventory', title: 'Warehouse & Inventory', monthlyCharge: 1000 },
  { key: 'internalProcurement', title: 'Internal Procurement', monthlyCharge: 1000 },
  { key: 'hr', title: 'HR Management', monthlyCharge: 3000 }
]

export function normalizeSubscriptionModuleKeys(keys = []) {
  const validKeys = new Set(paidSubscriptionModules.map((module) => module.key))
  const seen = new Set()
  return (Array.isArray(keys) ? keys : [])
    .map((key) => String(key || '').trim())
    .filter((key) => key && validKeys.has(key) && !seen.has(key) && seen.add(key))
}

export function calculateSubscriptionMonthlyAmount(keys = []) {
  const selected = new Set(normalizeSubscriptionModuleKeys(keys))
  return paidSubscriptionModules.reduce((total, module) => (
    selected.has(module.key) ? total + module.monthlyCharge : total
  ), 0)
}
