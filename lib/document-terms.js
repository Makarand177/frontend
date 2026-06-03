'use client'

import { buildApiUrl } from './auth-url'

export const DOCUMENT_TERM_LABELS = {
  invoice: 'Invoice Terms & Conditions',
  work_order: 'Work Order Terms & Conditions',
  supplier_po: 'Supplier PO Terms & Conditions',
  supplier_invoice: 'Supplier Invoice Terms & Conditions',
  supplier_grn: 'Supplier GRN Terms & Conditions',
  vendor_po: 'Vendor PO Terms & Conditions',
  vendor_invoice: 'Vendor Invoice Terms & Conditions',
  customer_outward_grn: 'Delivery Challan Terms & Conditions',
  vendor_outward_grn: 'Vendor Outward GRN Terms & Conditions'
}

export async function fetchDefaultTerms(moduleKey) {
  if (!moduleKey) return ''
  const res = await fetch(buildApiUrl(`/api/company/default-terms/${moduleKey}`))
  const data = await res.json()
  return data.success ? (data.terms || '') : ''
}
