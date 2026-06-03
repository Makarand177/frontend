'use client'
import { Fragment, useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import SearchablePicker from '@/components/ui/SearchablePicker'
import DocumentPageHeader from '@/components/ui/document-page-header'
import { X, Plus, Search, AlertCircle, History, ArrowLeft, Download } from 'lucide-react'
import { findAddressById, formatAddressSummary, getAddressLabel, getPreferredAddress, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatSmartCurrency, formatSmartQuantity } from '@/lib/format-number'
import { addDaysToDateInput, diffDateInputs, formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import PayableInvoicePaymentInfo from '@/components/payments/PayableInvoicePaymentInfo'
import { toast, confirm } from '@/lib/feedback'

const getInvoiceAllowedQty = (item, restrictToSent = item?.restrict_to_sent_qty) => {
  const sentLimitedMax = parseFloat(item?.sent_limited_max || item?.max_quantity || 0) || 0
  const unrestrictedMax = parseFloat(item?.unrestricted_max || item?.total_quantity || 0) || 0
  return restrictToSent ? Math.max(0, sentLimitedMax) : Math.max(0, unrestrictedMax)
}

const buildInvoiceClampMessage = (item, maxQty) => {
  const deliveredQty = parseFloat(item?.delivered_quantity || 0)
  const invoicedQty = parseFloat(item?.already_invoiced || 0)
  return `Max quantity is ${formatSmartQuantity(maxQty)} because only ${formatSmartQuantity(deliveredQty)} quantity has been sent and ${formatSmartQuantity(invoicedQty)} is already invoiced. To ignore this validation, uncheck "Restrict to Sent Qty".`
}

const normalizeTaxTreatment = (value) => (
  ['intra_state', 'inter_state', 'exempt'].includes(value) ? value : 'intra_state'
)

const getTaxTreatmentLabel = (value) => {
  const labels = {
    intra_state: 'CGST + SGST',
    inter_state: 'IGST',
    exempt: 'Exempt'
  }
  return labels[normalizeTaxTreatment(value)] || labels.intra_state
}

const recalculateTaxSplit = (amount, taxPercent, taxTreatment) => {
  const taxableAmount = parseFloat(amount) || 0
  const gstPercent = parseFloat(taxPercent) || 0
  const treatment = normalizeTaxTreatment(taxTreatment)
  const totalTax = treatment === 'exempt' ? 0 : (taxableAmount * gstPercent / 100)
  const cgstAmount = treatment === 'intra_state' ? totalTax / 2 : 0
  const sgstAmount = treatment === 'intra_state' ? totalTax - cgstAmount : 0
  const igstAmount = treatment === 'inter_state' ? totalTax : 0

  return {
    tax_treatment: treatment,
    tax_percent: gstPercent,
    cgst_percent: treatment === 'intra_state' ? gstPercent / 2 : 0,
    sgst_percent: treatment === 'intra_state' ? gstPercent / 2 : 0,
    igst_percent: treatment === 'inter_state' ? gstPercent : 0,
    cgst_amount: cgstAmount.toFixed(2),
    sgst_amount: sgstAmount.toFixed(2),
    igst_amount: igstAmount.toFixed(2),
    total_tax_amount: totalTax.toFixed(2),
    total_amount: (taxableAmount + totalTax).toFixed(2)
  }
}

const formatTaxRate = (value) => {
  const numeric = Number(value || 0)
  if (Number.isInteger(numeric)) return String(numeric)
  return numeric.toFixed(2).replace(/\.?0+$/, '')
}

const buildInvoiceGstBreakdownRows = (items = []) => {
  const groups = new Map()

  items.forEach((item) => {
    const gstPercent = Number(item?.gst_percent ?? item?.gst_rate ?? item?.tax_percent ?? 0)
    if (!Number.isFinite(gstPercent) || gstPercent <= 0) return

    const taxTreatment = normalizeTaxTreatment(item?.tax_treatment)
    const quantity = Number(item?.quantity || item?.qty || 0)
    const rate = Number(item?.rate || item?.rate_inr || 0)
    const lineAmount = Number(item?.amount || item?.amount_inr || 0) || (quantity * rate)
    const computedTaxAmount = lineAmount * (gstPercent / 100)
    const lineTaxAmount = Number(item?.gst_amount || item?.total_tax_amount || 0) || computedTaxAmount
    if (lineTaxAmount <= 0) return

    if (taxTreatment === 'inter_state') {
      const key = `IGST-${gstPercent}`
      const nextAmount = Number(item?.igst_amount || 0) || lineTaxAmount
      if (groups.has(key)) {
        groups.get(key).amount += nextAmount
      } else {
        groups.set(key, {
          label: `IGST @ ${formatTaxRate(gstPercent)}%`,
          amount: nextAmount,
          gstPercent,
          componentOrder: 1
        })
      }
      return
    }

    if (taxTreatment === 'exempt') return

    const halfRate = gstPercent / 2
    const fallbackHalfAmount = lineTaxAmount / 2
    const parts = [
      {
        key: `CGST-${gstPercent}`,
        label: `CGST @ ${formatTaxRate(halfRate)}%`,
        amount: Number(item?.cgst_amount || 0) || fallbackHalfAmount,
        componentOrder: 1
      },
      {
        key: `SGST-${gstPercent}`,
        label: `SGST @ ${formatTaxRate(halfRate)}%`,
        amount: Number(item?.sgst_amount || 0) || fallbackHalfAmount,
        componentOrder: 2
      }
    ]

    parts.forEach((part) => {
      if (groups.has(part.key)) {
        groups.get(part.key).amount += part.amount
      } else {
        groups.set(part.key, {
          ...part,
          gstPercent
        })
      }
    })
  })

  return Array.from(groups.values())
    .filter((row) => row.amount > 0)
    .sort((a, b) => {
      if (b.gstPercent !== a.gstPercent) return b.gstPercent - a.gstPercent
      return a.componentOrder - b.componentOrder
    })
}

export default function InvoiceCreate({ onSave, onCancel, editMode = false, editingInvoice = null, readOnly = false }) {
  const [customers, setCustomers] = useState([])
  const [customerAddresses, setCustomerAddresses] = useState([])
  const [workOrders, setWorkOrders] = useState([])
  const [selectedWOs, setSelectedWOs] = useState([])
  const [woInput, setWoInput] = useState('')
  const [lineItems, setLineItems] = useState([])
  const [charges, setCharges] = useState([])
  const [validationErrors, setValidationErrors] = useState([])
  const [loading, setLoading] = useState(false)
  const [auditTrail, setAuditTrail] = useState([])
  const [showAuditModal, setShowAuditModal] = useState(false)
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [loadingCustomerAddresses, setLoadingCustomerAddresses] = useState(false)
  const [eligiblePIs, setEligiblePIs] = useState([]) // Posted PIs eligible for deduction
  const [proformaDeductions, setProformaDeductions] = useState([]) // [{pi_id, pi_number, deduction_amount}]
  const [excludedProformaIds, setExcludedProformaIds] = useState([])

  const [formData, setFormData] = useState({
    customer_id: '',
    billing_address_id: '',
    delivery_address_id: '',
    invoice_date: todayDateInput(),
    payment_schedule_days: 30,
    payment_schedule_date: '',
    terms_conditions: '',
    tax_treatment: 'intra_state',
    status: 'Draft',
    doc_status: 0, // 0=Draft, 1=Posted, 2=Cancelled
    cancel_reason: ''
  })
  const selectedWoIdsKey = selectedWOs.map((wo) => wo.id).join(',')
  const hasSelectedWO = selectedWOs.length > 0

  // Calculate payment schedule date when days or invoice date changes
  useEffect(() => {
    if (formData.invoice_date && formData.payment_schedule_days) {
      const scheduleDate = addDaysToDateInput(formData.invoice_date, parseInt(formData.payment_schedule_days, 10))
      if (scheduleDate !== formData.payment_schedule_date) {
        setFormData(prev => ({ ...prev, payment_schedule_date: scheduleDate }))
      }
    }
  }, [formData.invoice_date, formData.payment_schedule_days])

  useEffect(() => {
    fetchCustomers()
    fetchWorkOrders()
    fetchDefaultTerms()
  }, [])

  useEffect(() => {
    if (editMode && editingInvoice && workOrders.length > 0) {
      loadEditData()
    }
  }, [editMode, editingInvoice, workOrders])

  useEffect(() => {
    if (!formData.customer_id) {
      setCustomerAddresses([])
      return
    }

    fetchCustomerAddresses(formData.customer_id)
  }, [formData.customer_id])

  // Fetch eligible Posted PIs for deduction when WO selection or customer changes
  useEffect(() => {
    fetchEligiblePIs(selectedWOs, formData.customer_id)
  }, [selectedWoIdsKey, formData.customer_id])

  const closedWorkOrders = (() => {
    const map = {}
    selectedWOs.forEach((wo) => {
      const itemsForWo = lineItems.filter((item) => item.wo_number === wo.wo_number)
      map[wo.wo_number] = itemsForWo.length > 0 && itemsForWo.every((item) => {
        const currentQty = parseFloat(item.quantity || 0)
        const availableQty = parseFloat(item.max_quantity || 0)
        return availableQty > 0 && currentQty >= availableQty - 0.001
      })
    })
    return map
  })()

  const isLockedProforma = (pi) => Boolean(closedWorkOrders[pi.linked_ref])

  useEffect(() => {
    if (!eligiblePIs.length && proformaDeductions.length === 0) {
      return
    }

    setProformaDeductions((prev) => {
      const next = [...prev]
      const getIndex = (piId) => next.findIndex((deduction) => Number(deduction.pi_id) === Number(piId))

      eligiblePIs.forEach((pi) => {
        const index = getIndex(pi.id)
        const isLocked = isLockedProforma(pi)
        const remainingAmount = parseFloat(pi.balance_amount || pi.total_amount || 0)

        if (index === -1) {
          if (excludedProformaIds.includes(Number(pi.id)) && !isLocked) {
            return
          }

          next.push({
            pi_id: pi.id,
            pi_number: pi.pi_number,
            pi_date: pi.pi_date,
            pi_total_amount: parseFloat(pi.total_amount || 0),
            pi_balance_amount: remainingAmount,
            original_deduction_amount: 0,
            linked_ref: pi.linked_ref || '-',
            deduction_amount: remainingAmount,
            locked_by_full_invoice: isLocked
          })
          return
        }

        const current = next[index]
        const lockedFullAmount = remainingAmount + (parseFloat(current.original_deduction_amount) || 0)
        next[index] = {
          ...current,
          pi_total_amount: parseFloat(pi.total_amount || current.pi_total_amount || 0),
          pi_balance_amount: remainingAmount,
          original_deduction_amount: parseFloat(current.original_deduction_amount || current.deduction_amount || 0),
          linked_ref: pi.linked_ref || current.linked_ref || '-',
          locked_by_full_invoice: isLocked,
          deduction_amount: isLocked ? lockedFullAmount : current.deduction_amount
        }
      })

      return next
    })
  }, [eligiblePIs, excludedProformaIds, lineItems, selectedWoIdsKey])

  const loadEditData = () => {
    setFormData({
      customer_id: String(editingInvoice.customer_id),
      billing_address_id: editingInvoice.billing_address_id ? String(editingInvoice.billing_address_id) : '',
      delivery_address_id: editingInvoice.delivery_address_id ? String(editingInvoice.delivery_address_id) : '',
      invoice_date: toDateInputValue(editingInvoice.invoice_date) || todayDateInput(),
      payment_schedule_days: editingInvoice.payment_schedule_days || 30,
      payment_schedule_date: toDateInputValue(editingInvoice.payment_schedule_date) || '',
      terms_conditions: editingInvoice.terms_conditions || '',
      tax_treatment: normalizeTaxTreatment(editingInvoice.tax_treatment),
      status: editingInvoice.status || 'Draft',
      doc_status: editingInvoice.doc_status || 0,
      cancel_reason: editingInvoice.cancel_reason || ''
    })
    setLineItems((editingInvoice.line_items || []).map((item) => ({
      ...item,
      quantity: parseFloat(item.quantity || 0),
      max_quantity: parseFloat(item.max_quantity || item.quantity || 0),
      sent_limited_max: parseFloat(item.sent_limited_max || item.max_quantity || item.quantity || 0),
      unrestricted_max: parseFloat(item.unrestricted_max || item.total_quantity || item.quantity || 0),
      restrict_to_sent_qty: item.restrict_to_sent_qty !== false,
      already_invoiced: parseFloat(item.already_invoiced || 0),
      total_quantity: parseFloat(item.total_quantity || 0),
      delivered_quantity: parseFloat(item.delivered_quantity || 0),
      tax_treatment: normalizeTaxTreatment(item.tax_treatment || editingInvoice.tax_treatment),
      igst_percent: parseFloat(item.igst_percent || 0),
      igst_amount: parseFloat(item.igst_amount || 0),
      clamp_message: ''
    })))
    setCharges(editingInvoice.additional_charges || [])
    setProformaDeductions(
      (editingInvoice.proforma_deductions || []).map((deduction) => ({
        ...deduction,
        deduction_amount: parseFloat(deduction.deduction_amount || 0),
        original_deduction_amount: parseFloat(deduction.deduction_amount || 0)
      }))
    )

    // Set selected work orders
    if (editingInvoice.work_order_ids) {
      const wos = workOrders.filter(w => editingInvoice.work_order_ids.includes(w.wo_number))
      setSelectedWOs(wos)
    }
  }

  const fetchCustomers = async () => {
    const res = await fetch('/api/customers')
    const data = await res.json()
    if (data.success) setCustomers(data.data)
  }

  const fetchCustomerAddresses = async (customerId) => {
    setLoadingCustomerAddresses(true)
    try {
      const res = await fetch(`/api/entity-addresses?entity_type=customer&entity_id=${customerId}`)
      const data = await res.json()
      const addresses = data.success ? (data.data || []) : []
      setCustomerAddresses(addresses)
      setFormData(prev => {
        const defaultAddress = getPreferredAddress(addresses, prev.billing_address_id)
        return {
          ...prev,
          billing_address_id: prev.billing_address_id || (defaultAddress?.id ? String(defaultAddress.id) : ''),
          delivery_address_id: prev.delivery_address_id || (defaultAddress?.id ? String(defaultAddress.id) : '')
        }
      })
    } catch (error) {
      console.error('Error fetching customer addresses:', error)
      setCustomerAddresses([])
    } finally {
      setLoadingCustomerAddresses(false)
    }
  }

  const fetchWorkOrders = async () => {
    const res = await fetch('/api/workorders?wo_status=Posted,Partially%20Filled&invoiceable_only=true')
    const data = await res.json()
    if (data.success) setWorkOrders(data.data)
  }

  const fetchEligiblePIs = async (wos, customerId) => {
    if (!wos || wos.length === 0 || !customerId) { setEligiblePIs([]); return }
    try {
      const woIds = wos.map(w => w.id).join(',')
      const res = await fetch(`/api/proforma-invoices/eligible-for-wo?wo_ids=${woIds}&entity_id=${customerId}`)
      const data = await res.json()
      if (data.success) setEligiblePIs(data.data || [])
    } catch (e) { console.error('Error fetching eligible PIs:', e) }
  }

  const fetchDefaultTerms = async () => {
    const res = await fetch('/api/company/default-terms')
    const data = await res.json()
    if (data.success && !editMode) {
      setFormData(prev => ({ ...prev, terms_conditions: data.terms }))
    }
  }

  const fetchWOItems = async (targetWOs = selectedWOs) => {
    if (!targetWOs || targetWOs.length === 0) return

    const res = await fetch('/api/invoices/available-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wo_numbers: targetWOs.map(w => w.wo_number) })
    })
    const data = await res.json()

    if (data.success) {
      if (data.data.length === 0) {
        toast.info('All items from selected work orders have been fully invoiced')
        setSelectedWOs([])
        setLineItems([])
        setValidationErrors([])
        return
      }

      const mappedItems = data.data.map((item) => {
        const amount = parseFloat(item.available_quantity || 0) * parseFloat(item.rate || 0)
        const taxSplit = recalculateTaxSplit(amount, item.gst_rate, item.tax_treatment)
        return {
          wo_item_id: item.wo_item_id,
          wo_number: item.wo_number,
          item_description: item.operation || item.item_code || '',
          hsn_sac_code: item.hsn_sac || '',
          quantity: item.available_quantity,
          max_quantity: item.available_quantity,
          sent_limited_max: item.available_quantity,
          unrestricted_max: item.unrestricted_available_quantity,
          restrict_to_sent_qty: true,
          already_invoiced: item.already_invoiced,
          total_quantity: item.total_quantity,
          delivered_quantity: item.delivered_quantity,
          unit: item.unit || '',
          rate: parseFloat(item.rate),
          amount,
          ...taxSplit,
          clamp_message: ''
        }
      })
      setLineItems(mappedItems)
      setFormData(prev => ({
        ...prev,
        tax_treatment: normalizeTaxTreatment(mappedItems[0]?.tax_treatment || prev.tax_treatment)
      }))

      setValidationErrors([])
    }
  }

  const updateLineItem = (index, field, value) => {
    const updated = [...lineItems]
    let nextValue = value

    if (field === 'quantity') {
      const qty = parseFloat(value) || 0
      const maxQty = getInvoiceAllowedQty(updated[index])

      if (maxQty > 0 && qty > maxQty) {
        nextValue = String(maxQty)
        updated[index].clamp_message = buildInvoiceClampMessage(updated[index], maxQty)
      } else {
        updated[index].clamp_message = ''
      }

      setValidationErrors(prev => prev.filter(e => e.index !== index))
    }

    updated[index][field] = nextValue

    if (['quantity'].includes(field)) {
      const qty = parseFloat(updated[index].quantity) || 0
      const rate = parseFloat(updated[index].rate) || 0
      const amt = qty * rate
      updated[index].amount = amt
      Object.assign(updated[index], recalculateTaxSplit(amt, updated[index].tax_percent, updated[index].tax_treatment))
    }
    setLineItems(updated)
  }

  const toggleSentRestriction = (index, checked) => {
    const updated = [...lineItems]
    updated[index].restrict_to_sent_qty = checked
    updated[index].max_quantity = getInvoiceAllowedQty(updated[index], checked)

    const currentQty = parseFloat(updated[index].quantity) || 0
    const maxQty = getInvoiceAllowedQty(updated[index], checked)
    if (currentQty > maxQty + 0.001) {
      updated[index].quantity = maxQty
      updated[index].clamp_message = checked ? buildInvoiceClampMessage(updated[index], maxQty) : ''
    } else {
      updated[index].clamp_message = ''
    }

    const qty = parseFloat(updated[index].quantity) || 0
    const rate = parseFloat(updated[index].rate) || 0
    const amt = qty * rate
    updated[index].amount = amt
    Object.assign(updated[index], recalculateTaxSplit(amt, updated[index].tax_percent, updated[index].tax_treatment))

    setLineItems(updated)
  }

  const addCharge = () => {
    const taxTreatment = normalizeTaxTreatment(lineItems[0]?.tax_treatment || formData.tax_treatment)
    setCharges([...charges, { description: '', amount: 0, ...recalculateTaxSplit(0, 18, taxTreatment) }])
  }

  const updateCharge = (index, field, value) => {
    const updated = [...charges]
    updated[index][field] = value

    if (['amount'].includes(field)) {
      const amt = parseFloat(updated[index].amount) || 0
      Object.assign(updated[index], recalculateTaxSplit(amt, updated[index].tax_percent, updated[index].tax_treatment || lineItems[0]?.tax_treatment || formData.tax_treatment))
    }
    setCharges(updated)
  }

  const calculateTotals = () => {
    const subtotal = lineItems.reduce((s, i) => s + parseFloat(i.amount || 0), 0)
    const itemsTax = lineItems.reduce((s, i) => s + parseFloat(i.total_tax_amount || 0), 0)
    const chargesTax = charges.reduce((s, c) => s + parseFloat(c.total_tax_amount || 0), 0)
    const chargesAmt = charges.reduce((s, c) => s + parseFloat(c.amount || 0), 0)
    const additionalChargesTotal = chargesAmt
    const proformaDeductionTotal = proformaDeductions.reduce((s, d) => s + (parseFloat(d.deduction_amount) || 0), 0)
    const rawTotal = subtotal + itemsTax + chargesTax + additionalChargesTotal
    const roundOff = Math.round(rawTotal) - rawTotal
    return {
      subtotal,
      tax_total: itemsTax + chargesTax,
      additional_charges_total: additionalChargesTotal,
      proformaDeductionTotal,
      grand_total: Math.round(rawTotal),
      round_off: roundOff.toFixed(2)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.customer_id) { toast.info('Select customer'); return }
    if (lineItems.length === 0) { toast.info('Add line items'); return }
    if (validationErrors.length > 0) { toast.warning('Fix quantity validation errors before submitting'); return }

    // Validate cancel_reason when cancelling
    if (formData.status === 'cancelled' && (!formData.cancel_reason || formData.cancel_reason.trim() === '')) {
      toast.info('Cancel reason is required when cancelling an invoice')
      return
    }

    setLoading(true)

    try {
      const totals = calculateTotals()
      const payload = {
        ...formData,
        work_order_ids: selectedWOs.map(w => w.wo_number),
        line_items: lineItems,
        additional_charges: charges,
        ...totals,
        proforma_deductions: proformaDeductions.map(d => ({
          pi_id: d.pi_id,
          deduction_amount: parseFloat(d.deduction_amount) || 0
        }))
      }

      const url = editMode
        ? `/api/invoices/${editingInvoice.invoice_id}`
        : '/api/invoices/create-with-tracking'

      const res = await fetch(url, {
        method: editMode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const data = await res.json()

      if (data.success) {
        toast.success(editMode ? 'Invoice updated successfully!' : 'Invoice created successfully!')
        onSave?.()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      console.error('Error saving invoice:', error)
      toast.error(error.message || 'Error saving invoice')
    } finally {
      setLoading(false)
    }
  }

  const customer = customers.find(c => c.id == formData.customer_id)
  const totals = calculateTotals()
  const gstBreakdownRows = buildInvoiceGstBreakdownRows([...lineItems, ...charges])

  const buildEntityFallbackAddress = (entity, label) => {
    if (!entity) return null

    return mapSnapshotToAddress({
      label,
      address_line1: entity.address,
      address_line2: '',
      city: entity.city,
      state: entity.state,
      pincode: entity.pincode,
      country: entity.country
    }, label)
  }

  const storedBillingAddress = mapSnapshotToAddress(editingInvoice ? {
    id: editingInvoice.billing_address_id,
    label: editingInvoice.billing_address_label,
    address_line1: editingInvoice.billing_address_line1,
    address_line2: editingInvoice.billing_address_line2,
    city: editingInvoice.billing_city,
    state: editingInvoice.billing_state,
    pincode: editingInvoice.billing_pincode,
    country: editingInvoice.billing_country
  } : null, 'Billing Address')

  const storedDeliveryAddress = mapSnapshotToAddress(editingInvoice ? {
    id: editingInvoice.delivery_address_id,
    label: editingInvoice.delivery_address_label,
    address_line1: editingInvoice.delivery_address_line1,
    address_line2: editingInvoice.delivery_address_line2,
    city: editingInvoice.delivery_city,
    state: editingInvoice.delivery_state,
    pincode: editingInvoice.delivery_pincode,
    country: editingInvoice.delivery_country
  } : null, 'Delivery Address')

  const customerAddressOptions = customerAddresses.length > 0
    ? customerAddresses
    : (customer ? [buildEntityFallbackAddress(customer, 'Address 1')].filter(Boolean) : [])

  const normalizedCustomerAddressOptions = [...customerAddressOptions]
  if (storedBillingAddress && formData.billing_address_id && !findAddressById(normalizedCustomerAddressOptions, formData.billing_address_id)) {
    normalizedCustomerAddressOptions.push({ ...storedBillingAddress, id: formData.billing_address_id })
  }
  if (storedDeliveryAddress && formData.delivery_address_id && !findAddressById(normalizedCustomerAddressOptions, formData.delivery_address_id)) {
    normalizedCustomerAddressOptions.push({ ...storedDeliveryAddress, id: formData.delivery_address_id })
  }

  const selectedBillingAddress =
    findAddressById(normalizedCustomerAddressOptions, formData.billing_address_id) ||
    storedBillingAddress ||
    getPreferredAddress(normalizedCustomerAddressOptions, formData.billing_address_id)

  const selectedDeliveryAddress =
    findAddressById(normalizedCustomerAddressOptions, formData.delivery_address_id) ||
    storedDeliveryAddress ||
    getPreferredAddress(normalizedCustomerAddressOptions, formData.delivery_address_id) ||
    selectedBillingAddress

  const invoiceCustomerName = customer?.customer_name || editingInvoice?.customer_name
  const invoiceCustomerGstin = customer?.gstin || editingInvoice?.customer_gstin

  const handleCustomerChange = (value) => {
    setSelectedWOs([])
    setWoInput('')
    setLineItems([])
    setValidationErrors([])
    setProformaDeductions([])
    setEligiblePIs([])
    setExcludedProformaIds([])
    setFormData(prev => ({
      ...prev,
      customer_id: value,
      billing_address_id: '',
      delivery_address_id: ''
    }))
  }

  const displayedProformaInvoices = [
    ...proformaDeductions.filter((deduction) => !eligiblePIs.some((pi) => Number(pi.id) === Number(deduction.pi_id))).map((deduction) => ({
      id: deduction.pi_id,
      pi_number: deduction.pi_number,
      pi_date: deduction.pi_date,
      total_amount: deduction.pi_total_amount || deduction.deduction_amount,
      balance_amount: deduction.pi_balance_amount || deduction.remaining_amount || (deduction.pi_total_amount || deduction.deduction_amount),
      linked_ref: deduction.linked_ref || deduction.adjusted_invoice_number || '-',
      lockedToInvoice: true
    })),
    ...eligiblePIs
  ]

  const isProformaSelected = (piId) => proformaDeductions.some((deduction) => Number(deduction.pi_id) === Number(piId))

  const handleToggleProformaDeduction = (pi, checked) => {
    if (checked) {
      if (isProformaSelected(pi.id)) {
        return
      }

      setProformaDeductions((prev) => [
        ...prev,
        {
          pi_id: pi.id,
          pi_number: pi.pi_number,
          pi_date: pi.pi_date,
          pi_total_amount: parseFloat(pi.total_amount || 0),
          pi_balance_amount: parseFloat(pi.balance_amount || pi.total_amount || 0),
          original_deduction_amount: 0,
          linked_ref: pi.linked_ref || '-',
          deduction_amount: parseFloat(pi.balance_amount || pi.total_amount || 0),
          locked_by_full_invoice: isLockedProforma(pi)
        }
      ])
      setExcludedProformaIds((prev) => prev.filter((id) => Number(id) !== Number(pi.id)))
      return
    }

    if (isLockedProforma(pi)) {
      return
    }

    setExcludedProformaIds((prev) => [...new Set([...prev, Number(pi.id)])])
    setProformaDeductions((prev) => prev.filter((deduction) => Number(deduction.pi_id) !== Number(pi.id)))
  }

  const updateProformaDeductionAmount = (piId, value) => {
    setProformaDeductions((prev) => prev.map((deduction) => {
      if (Number(deduction.pi_id) !== Number(piId)) {
        return deduction
      }

      if (deduction.locked_by_full_invoice) {
        return deduction
      }

      const maxAmount =
        parseFloat((deduction.pi_balance_amount || deduction.pi_total_amount) || 0) +
        (parseFloat(deduction.original_deduction_amount) || 0)
      const nextAmount = Math.max(0, Math.min(parseFloat(value) || 0, maxAmount || Number.MAX_SAFE_INTEGER))
      return {
        ...deduction,
        deduction_amount: nextAmount
      }
    }))
  }

  const renderAddressCard = (title, address) => (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 min-h-[160px]">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-semibold text-slate-800">{title}</h4>
        {address?.label && (
          <Badge variant="outline" className="bg-white">
            {getAddressLabel(address, title)}
          </Badge>
        )}
      </div>
      {address && formatAddressSummary(address) ? (
        <div className="space-y-1 text-sm text-slate-700">
          {invoiceCustomerName && <div className="font-medium text-slate-900">{invoiceCustomerName}</div>}
          <div className="whitespace-pre-line">{formatAddressSummary(address).split(', ').join('\n')}</div>
          <div>GSTIN: {invoiceCustomerGstin || 'N/A'}</div>
        </div>
      ) : (
        <div className="text-sm text-slate-500">Select an address to preview its details.</div>
      )}
    </div>
  )



  // --- ACTIONS ---
  const handleFinalize = async () => {
    if (!(await confirm({
      title: 'Finalize Invoice?',
      message: 'Are you sure you want to Finalize this invoice? It will become immutable and GL entries will be posted.',
      confirmText: 'Yes, finalize'
    }))) return

    setLoading(true)
    try {
      const res = await fetch(`/api/invoices/${editingInvoice.invoice_id}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({  })
      })
      const data = await res.json()
      if (data.success) {
        const nextDocStatus = Number(data.data?.doc_status ?? 1)
        const nextStatus = data.data?.status || (nextDocStatus === 1 ? 'Posted' : formData.status)
        setFormData((prev) => ({
          ...prev,
          doc_status: nextDocStatus,
          status: nextStatus
        }))
        toast.success('Invoice Finalized!')
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (e) {
      console.error(e)
      toast.error(e.message || 'Error finalizing')
    } finally {
      setLoading(false)
    }
  }

  const handleCancelInvoice = async () => {
    const reason = prompt('Please enter reason for cancellation:')
    if (!reason) return

    setLoading(true)
    try {
      const res = await fetch(`/api/invoices/${editingInvoice.invoice_id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancel_reason: reason })
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Invoice Cancelled!')
        onSave?.()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (e) {
      console.error(e)
      toast.error(e.message || 'Error cancelling')
    } finally {
      setLoading(false)
    }
  }

  // --- AUDIT TRAIL ---
  const handleShowAuditTrail = async () => {
    setLoadingAudit(true)
    try {
      const response = await fetch(`/api/invoices/${editingInvoice.invoice_id}/audit`)
      const data = await response.json()
      if (data.success) setAuditTrail(data.data || [])
    } catch (error) {
      console.error('Error fetching audit trail:', error)
    }
    setLoadingAudit(false)
    setShowAuditModal(true)
  }

  const formatAuditDate = (dateString) => {
    if (!dateString) return '-'
    return new Date(dateString).toLocaleString()
  }

  const renderAuditChanges = (oldVal, newVal, action) => {
    if (action === 'CREATE') return <div className="text-sm text-green-600">Record Created</div>

    // Flatten objects for comparison if needed, or just show raw JSON
    // specific handling for doc_status
    const changes = []

    const allKeys = new Set([...Object.keys(oldVal || {}), ...Object.keys(newVal || {})])
    allKeys.forEach(key => {
      // Skip if both are null/undefined or equal
      if (oldVal?.[key] == newVal?.[key]) return

      let oldDisplay = oldVal?.[key]
      let newDisplay = newVal?.[key]

      if (key === 'doc_status') {
        const statuses = { 0: 'Draft', 1: 'Posted', 2: 'Cancelled' }
        oldDisplay = statuses[oldVal?.[key]] || oldVal?.[key]
        newDisplay = statuses[newVal?.[key]] || newVal?.[key]
      }

      changes.push(
        <div key={key} className="text-sm border-b pb-1 mb-1 last:border-0">
          <span className="font-semibold text-slate-700 capitalize">{key.replace(/_/g, ' ')}:</span>{' '}
          <span className="text-red-500 line-through mr-2">{String(oldDisplay)}</span>
          <span className="text-green-600 font-medium">{String(newDisplay)}</span>
        </div>
      )
    })

    return changes.length > 0 ? <div className="mt-2 bg-white p-2 rounded border border-slate-100">{changes}</div> : <span className="text-slate-400 text-sm">No changes recorded</span>
  }
  // Determine if form is read-only (either explicitly or because invoice is finalized/cancelled)
  const isFormReadOnly = readOnly || (editMode && formData.doc_status !== 0)
  const isReadOnly = isFormReadOnly // Alias for existing code compat

  const pageTitle = editMode ? (readOnly ? 'View Invoice' : 'Edit Invoice') : 'Create New Invoice'
  const getInvoiceStatusClass = (status) => {
    const colors = {
      Draft: 'bg-white text-slate-600 border border-slate-200',
      Posted: 'bg-indigo-100 text-indigo-800',
      partially_paid: 'bg-orange-100 text-orange-800',
      fully_paid: 'bg-green-100 text-green-800',
      partially_paid_overdue: 'bg-red-100 text-red-800',
      overdue: 'bg-red-100 text-red-800',
      cancelled: 'bg-gray-100 text-gray-500 line-through'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }
  const getInvoiceStatusLabel = (status) => {
    const labels = {
      Draft: 'Draft',
      Posted: 'Posted',
      partially_paid: 'Partially Paid',
      fully_paid: 'Fully Paid',
      partially_paid_overdue: 'Partial - Overdue',
      overdue: 'Overdue',
      cancelled: 'Cancelled'
    }
    return labels[status] || status
  }
  const headerBadge = editMode ? (
    <Badge className={getInvoiceStatusClass(formData.status)}>{getInvoiceStatusLabel(formData.status)}</Badge>
  ) : null

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="erp-document-section my-8 w-full overflow-hidden">
        <CardContent className="space-y-8 p-6">
          <DocumentPageHeader
            onBack={editMode ? null : onCancel}
            title={editMode && editingInvoice?.invoice_number ? editingInvoice.invoice_number : pageTitle}
            subtitle={editMode ? `${customer?.customer_name || 'Customer invoice'}${formData.invoice_date ? ` • Invoice date ${formatDateDisplay(formData.invoice_date)}` : ''}` : 'Create and review invoice details, billing addresses, work order allocations, and deductions in one place.'}
            badge={headerBadge}
            kicker="Customer Invoice"
            metrics={[
              { label: 'Customer', value: customer?.customer_name || 'Select customer' },
              { label: 'Work Orders', value: selectedWOs.length > 0 ? String(selectedWOs.length) : 'None selected' },
              { label: 'Status', value: formData.status?.replace('_', ' ') || 'Draft' },
              { label: 'Grand Total', value: formatSmartCurrency(totals.grand_total), valueClassName: 'text-emerald-700' }
            ]}
            actions={
              <>
                {editMode && editingInvoice?.invoice_id && (
                  <Button
                    type="button"
                    variant="outline"
                    className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white"
                    size="sm"
                    onClick={() => openAuthenticatedApiUrl(`/api/invoices/${editingInvoice.invoice_id}/pdf?t=${Date.now()}`)}
                  >
                    <Download size={16} className="mr-2" />
                    Generate PDF
                  </Button>
                )}
                {editMode && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleShowAuditTrail}
                    className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                  >
                    <History size={16} className="mr-2" />
                    Audit Trail
                  </Button>
                )}
                {editMode && (
                  <Button type="button" onClick={onCancel} size="sm" className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <ArrowLeft size={16} className="mr-2" />
                    Back
                  </Button>
                )}
                {editMode && formData.doc_status === 0 && (
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={handleFinalize}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    Finalize
                  </Button>
                )}
                {editMode && formData.doc_status === 0 && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleCancelInvoice}
                  >
                    Cancel Invoice
                  </Button>
                )}
              </>
            }
          />
          {/* Customer & Dates */}
          <fieldset disabled={isFormReadOnly} className="contents">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label className="mb-2 block">Customer *</Label>
                <SearchablePicker
                  items={customers}
                  value={formData.customer_id}
                  placeholder="Search customer"
                  searchPlaceholder="Search customers"
                  onSelect={(value) => handleCustomerChange(value)}
                  getLabel={(item) => item.customer_name}
                  getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''} ${item.gstin || ''}`}
                  getSubtext={(item) => [item.customer_code, item.gstin].filter(Boolean).join(' | ')}
                  disabled={editMode || isFormReadOnly}
                />
                {customer && !customer.gstin && <p className="text-xs text-red-600 mt-1">GSTIN missing. Tax will be 0%</p>}
              </div>
              <div>
                <Label className="mb-2 block">Invoice Date *</Label>
                <Input type="date" value={formData.invoice_date || ''} onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })} disabled={isReadOnly} />
              </div>
              <div>
                <Label className="mb-2 block">Payment Due (Days)</Label>
                <Input
                  type="number"
                  value={formData.payment_schedule_days ?? ''}
                  onChange={(e) => setFormData({ ...formData, payment_schedule_days: parseInt(e.target.value) || 0 })}
                  placeholder="30"
                  disabled={isReadOnly}
                />
              </div>
              <div>
                <Label className="mb-2 block">Payment Due Date</Label>
                <Input
                  type="date"
                  value={formData.payment_schedule_date || ''}
                  onChange={(e) => {
                    const diffDays = diffDateInputs(e.target.value, formData.invoice_date)
                    setFormData({ ...formData, payment_schedule_date: e.target.value, payment_schedule_days: diffDays > 0 ? diffDays : 0 })
                  }}
                  disabled={isReadOnly}
                />
              </div>
              <div>
                <Label className="mb-2 block">Billing Address</Label>
                <SearchablePicker
                  items={normalizedCustomerAddressOptions}
                  value={formData.billing_address_id}
                  placeholder={loadingCustomerAddresses ? 'Loading addresses...' : 'Search billing address'}
                  searchPlaceholder="Search billing addresses"
                  onSelect={(value) => setFormData(prev => ({ ...prev, billing_address_id: value }))}
                  getValue={(item) => String(item.id || item.label)}
                  getKey={(item) => String(item.id || `${item.label}-${item.address_line1 || 'billing'}`)}
                  getLabel={(item) => getAddressLabel(item, 'Billing Address')}
                  getSearchText={(item) => `${item.label || ''} ${item.address_line1 || ''} ${item.city || ''} ${item.state || ''} ${item.pincode || ''}`}
                  getSubtext={(item) => [item.address_line1, item.city, item.state, item.pincode].filter(Boolean).join(', ')}
                  disabled={!formData.customer_id || isReadOnly || loadingCustomerAddresses}
                />
              </div>
              <div>
                <Label className="mb-2 block">Delivery Address</Label>
                <SearchablePicker
                  items={normalizedCustomerAddressOptions}
                  value={formData.delivery_address_id}
                  placeholder={loadingCustomerAddresses ? 'Loading addresses...' : 'Search delivery address'}
                  searchPlaceholder="Search delivery addresses"
                  onSelect={(value) => setFormData(prev => ({ ...prev, delivery_address_id: value }))}
                  getValue={(item) => String(item.id || item.label)}
                  getKey={(item) => String(item.id || `${item.label}-${item.address_line1 || 'delivery'}-delivery`)}
                  getLabel={(item) => getAddressLabel(item, 'Delivery Address')}
                  getSearchText={(item) => `${item.label || ''} ${item.address_line1 || ''} ${item.city || ''} ${item.state || ''} ${item.pincode || ''}`}
                  getSubtext={(item) => [item.address_line1, item.city, item.state, item.pincode].filter(Boolean).join(', ')}
                  disabled={!formData.customer_id || isReadOnly || loadingCustomerAddresses}
                />
              </div>
              {(selectedBillingAddress || selectedDeliveryAddress) && (
                <>
                  <div>{renderAddressCard('Billing Address Preview', selectedBillingAddress)}</div>
                  <div>{renderAddressCard('Delivery Address Preview', selectedDeliveryAddress)}</div>
                </>
              )}
              {editMode && (
                <>
                  <div className="col-span-2">
                    <Label className="mb-2 block">Invoice Status</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(v) => {
                        // Clear cancel_reason when changing away from cancelled
                        if (v !== 'cancelled') {
                          setFormData({ ...formData, status: v, cancel_reason: '' })
                        } else {
                          setFormData({ ...formData, status: v })
                        }
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Draft">Draft</SelectItem>
                        <SelectItem value="Posted">Posted</SelectItem>
                        <SelectItem value="partially_paid">Partially Paid</SelectItem>
                        <SelectItem value="fully_paid">Fully Paid</SelectItem>
                        <SelectItem value="partially_paid_overdue">Partially Paid - Overdue</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <Label className="mb-2 block">
                      Cancel Reason {formData.status === 'cancelled' && <span className="text-red-500">*</span>}
                    </Label>
                    <Input
                      value={formData.cancel_reason || ''}
                      onChange={(e) => setFormData({ ...formData, cancel_reason: e.target.value })}
                      placeholder={formData.status === 'cancelled' ? 'Enter reason for cancellation (required)' : 'Only editable when status is Cancelled'}
                      disabled={formData.status !== 'cancelled'}
                      className={formData.status !== 'cancelled' ? 'bg-slate-100 cursor-not-allowed' : ''}
                    />
                  </div>
                </>
              )}
            </div>
          </fieldset>
        </CardContent>
      </Card >

      <Card>
        <CardHeader>
          <CardTitle>Select Work Orders</CardTitle>
          {formData.customer_id && customer && (
            <p className="text-sm text-slate-600 mt-1">
              Showing work orders for: <strong>{customer.customer_name}</strong>
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Input
              data-legacy-placeholder={formData.customer_id ?
                "Type to search Work Order (e.g., WO-2026-0001)..." :
                "Please select a customer first"
              }
              value={woInput}
              onChange={(e) => setWoInput(e.target.value)}
              disabled={!formData.customer_id || hasSelectedWO}
              placeholder={hasSelectedWO
                ? "Remove the selected work order to choose another"
                : formData.customer_id
                  ? "Type to search Work Order (e.g., WO-2026-0001)..."
                  : "Please select a customer first"
              }
              className="mb-2"
            />
            {woInput && !hasSelectedWO && (
              <div className="absolute z-10 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
                {workOrders
                  .filter(wo =>
                    formData.customer_id && wo.customer_id == formData.customer_id &&
                    wo.wo_status !== 'Cancelled' &&
                    wo.wo_number.toLowerCase().includes(woInput.toLowerCase()) &&
                    !selectedWOs.find(s => s.wo_number === wo.wo_number)
                  )
                  .map(wo => (
                    <div
                      key={wo.id}
                      className="px-4 py-2 hover:bg-slate-100 cursor-pointer"
                      onClick={async () => {
                        setSelectedWOs([wo])
                        setWoInput('')
                        await fetchWOItems([wo])
                      }}
                    >
                      <div className="font-medium">{wo.wo_number}</div>
                      <div className="text-sm text-slate-600">{wo.customer_name}</div>
                    </div>
                  ))}
                {workOrders.filter(wo =>
                  formData.customer_id && wo.customer_id == formData.customer_id &&
                  wo.wo_status !== 'Cancelled' &&
                  wo.wo_number.toLowerCase().includes(woInput.toLowerCase()) &&
                  !selectedWOs.find(s => s.wo_number === wo.wo_number)
                ).length === 0 && (
                    <div className="px-4 py-2 text-slate-500">
                      {formData.customer_id ?
                        "No work orders found for this customer" :
                        "Please select a customer first"}
                    </div>
                  )}
              </div>
            )}
          </div>
          {selectedWOs.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedWOs.map(wo => (
                <div key={wo.wo_number} className="bg-blue-100 px-3 py-1 rounded flex items-center gap-2">
                  <span className="text-sm font-medium">{wo.wo_number}</span>
                  <X
                    size={14}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedWOs(selectedWOs.filter(w => w.wo_number !== wo.wo_number))
                      setWoInput('')
                      setLineItems([])
                      setValidationErrors([])
                      setProformaDeductions([])
                      setEligiblePIs([])
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {
        lineItems.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Line Items (Available Quantities)</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <fieldset disabled={isReadOnly} className="contents">
                  <table className="min-w-[1820px] text-sm">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="min-w-[300px] p-2 text-left">Item Code</th>
                        <th className="min-w-[120px] p-2">HSN</th>
                        <th className="min-w-[120px] p-2">Sent Qty</th>
                        <th className="min-w-[170px] p-2">Qty</th>
                        <th className="min-w-[150px] p-2">Restrict to Sent</th>
                        <th className="min-w-[90px] p-2">Unit</th>
                        <th className="p-2">Rate</th>
                        <th className="p-2">Amount</th>
                        <th className="min-w-[140px] p-2">GST Treatment</th>
                        <th className="p-2">GST %</th>
                        <th className="p-2">SGST</th>
                        <th className="p-2">CGST</th>
                        <th className="p-2">IGST</th>
                        <th className="p-2">Tax</th>
                        <th className="p-2">Total</th>
                        <th className="p-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item, i) => (
                        <Fragment key={i}>
                          <tr className="border-b">
                            <td className="min-w-[300px] p-2 align-top">
                              <Input
                                value={item.item_description || ''}
                                onChange={(e) => updateLineItem(i, 'item_description', e.target.value)}
                                className="min-w-[280px]"
                              />
                              {item.total_quantity && (
                                <div className="text-xs text-slate-600 mt-1">
                                  Sent: {formatSmartQuantity(item.delivered_quantity || 0)} | Invoiced: {formatSmartQuantity(item.already_invoiced || 0)}/{formatSmartQuantity(item.total_quantity || 0)}
                                </div>
                              )}
                            </td>
                            <td className="min-w-[120px] p-2 align-top"><Input value={item.hsn_sac_code || ''} onChange={(e) => updateLineItem(i, 'hsn_sac_code', e.target.value)} className="w-28 min-w-[110px]" /></td>
                            <td className="min-w-[120px] p-2 text-center align-top">
                              <div className="text-sm font-medium">{formatSmartQuantity(item.delivered_quantity || 0)}</div>
                              <div className="text-xs text-slate-500">Invoiced: {formatSmartQuantity(item.already_invoiced || 0)}</div>
                            </td>
                            <td className="min-w-[170px] p-2 align-top">
                              <Input
                                type="number"
                                step="0.001"
                                value={item.quantity ?? ''}
                                onChange={(e) => updateLineItem(i, 'quantity', e.target.value)}
                                className="w-28 min-w-[100px]"
                                max={getInvoiceAllowedQty(item)}
                              />
                              <div className="text-xs text-slate-600 mt-1">
                                Max: {formatSmartQuantity(getInvoiceAllowedQty(item))} (Invoiced: {formatSmartQuantity(item.already_invoiced || 0)}/{formatSmartQuantity(item.total_quantity || 0)})
                              </div>
                              {validationErrors.find(e => e.index === i) && (
                                <div className="text-xs text-red-600 mt-1 flex items-center">
                                  <AlertCircle size={12} className="mr-1" />
                                  {validationErrors.find(e => e.index === i).message}
                                </div>
                              )}
                            </td>
                            <td className="min-w-[150px] p-2 text-center align-top">
                              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                                <input
                                  type="checkbox"
                                  checked={Boolean(item.restrict_to_sent_qty)}
                                  onChange={(e) => toggleSentRestriction(i, e.target.checked)}
                                />
                                <span>Restrict Qty</span>
                              </label>
                            </td>
                            <td className="min-w-[90px] p-2 align-top"><Input value={item.unit || ''} onChange={(e) => updateLineItem(i, 'unit', e.target.value)} className="w-20 min-w-[80px]" /></td>
                            <td className="p-2 text-right font-medium">{formatSmartCurrency(item.rate)}</td>
                            <td className="p-2 text-right">{formatSmartCurrency(item.amount)}</td>
                            <td className="min-w-[140px] p-2 align-top">
                              <Badge variant="outline" className="whitespace-nowrap bg-white">
                                {getTaxTreatmentLabel(item.tax_treatment)}
                              </Badge>
                            </td>
                            <td className="p-2 text-center">{formatSmartQuantity(item.tax_percent || 0)}%</td>
                            <td className="p-2 text-right">{formatSmartCurrency(item.sgst_amount || 0)}</td>
                            <td className="p-2 text-right">{formatSmartCurrency(item.cgst_amount || 0)}</td>
                            <td className="p-2 text-right">{formatSmartCurrency(item.igst_amount || 0)}</td>
                            <td className="p-2 text-right">{formatSmartCurrency(item.total_tax_amount)}</td>
                            <td className="p-2 text-right font-semibold">{formatSmartCurrency(item.total_amount)}</td>
                            <td className="p-2"><X size={16} className="cursor-pointer text-red-600" onClick={() => setLineItems(lineItems.filter((_, idx) => idx !== i))} /></td>
                          </tr>
                          {item.clamp_message && (
                            <tr className="border-b border-t-0">
                              <td colSpan={16} className="px-2 pb-2 pt-0">
                                <div className="text-xs text-red-600 leading-relaxed">
                                  {item.clamp_message}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </fieldset>
              </div>
            </CardContent>
          </Card>
        )
      }

      <Card>
        <CardHeader><CardTitle>Additional Charges</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <fieldset disabled={isReadOnly} className="contents">
            {charges.map((ch, i) => (
              <div key={i} className="grid grid-cols-8 gap-2 items-center">
                <Input placeholder="Description" value={ch.description || ''} onChange={(e) => updateCharge(i, 'description', e.target.value)} className="col-span-2" />
                <Input type="number" placeholder="Amount" value={ch.amount ?? ''} onChange={(e) => updateCharge(i, 'amount', e.target.value)} />
                <div className="text-xs font-medium text-slate-600">{getTaxTreatmentLabel(ch.tax_treatment || lineItems[0]?.tax_treatment || formData.tax_treatment)}</div>
                <div className="text-xs text-right text-slate-600">SGST {formatSmartCurrency(ch.sgst_amount || 0)}</div>
                <div className="text-xs text-right text-slate-600">CGST {formatSmartCurrency(ch.cgst_amount || 0)}</div>
                <div className="text-xs text-right text-slate-600">IGST {formatSmartCurrency(ch.igst_amount || 0)}</div>
                <div className="flex items-center gap-2">
                  <span className="text-sm">{formatSmartCurrency(ch.total_amount)}</span>
                  <X size={16} className="cursor-pointer text-red-600" onClick={() => setCharges(charges.filter((_, idx) => idx !== i))} />
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" onClick={addCharge} className="w-full"><Plus size={16} className="mr-2" />Add Charge</Button>
          </fieldset>
        </CardContent>
      </Card>

      {(selectedWOs.length > 0 || proformaDeductions.length > 0 || eligiblePIs.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>Proforma Invoice Deductions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {displayedProformaInvoices.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                No posted proforma invoices are currently available for the selected customer / work order.
              </div>
            ) : (
              <div className="space-y-3">
                {displayedProformaInvoices.map((pi) => {
                  const selectedDeduction = proformaDeductions.find((deduction) => Number(deduction.pi_id) === Number(pi.id))
                  const isSelected = Boolean(selectedDeduction)
                  const isLocked = Boolean(selectedDeduction?.locked_by_full_invoice || isLockedProforma(pi))
                  const maxDeduction =
                    parseFloat((selectedDeduction?.pi_balance_amount || pi.balance_amount || selectedDeduction?.pi_total_amount || pi.total_amount) || 0) +
                    (parseFloat(selectedDeduction?.original_deduction_amount) || 0)

                  return (
                    <div key={pi.id} className={`rounded-xl border p-4 ${isSelected ? 'border-blue-300 bg-blue-50/60' : 'border-slate-200 bg-white'}`}>
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={isSelected}
                            disabled={isReadOnly || isLocked}
                            onChange={(event) => handleToggleProformaDeduction(pi, event.target.checked)}
                          />
                          <div className="space-y-1">
                            <div className="font-mono text-sm font-semibold text-slate-900">{pi.pi_number}</div>
                            <div className="text-sm text-slate-600">
                              Linked to: {pi.linked_ref || '-'} | Date: {formatDateDisplay(pi.pi_date)}
                            </div>
                            <div className="text-sm text-slate-600">
                              Remaining Available: {formatSmartCurrency(pi.balance_amount || selectedDeduction?.pi_balance_amount || pi.total_amount)}
                            </div>
                            {isLocked && (
                              <div className="text-sm font-medium text-amber-700">
                                Locked because this invoice fully closes work order {pi.linked_ref || '-'}.
                              </div>
                            )}
                            <div className="text-sm text-slate-600">
                              PI Total: {formatSmartCurrency(pi.total_amount || selectedDeduction?.pi_total_amount || 0)}
                            </div>
                          </div>
                        </div>

                        <div className="w-full md:w-52">
                          <Label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Deduction Amount</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max={maxDeduction || undefined}
                            value={isSelected ? selectedDeduction.deduction_amount : ''}
                            disabled={!isSelected || isReadOnly || isLocked}
                            onChange={(event) => updateProformaDeductionAmount(pi.id, event.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Terms & Conditions</CardTitle></CardHeader>
        <CardContent>
          <fieldset disabled={isReadOnly} className="contents">
            <Textarea value={formData.terms_conditions || ''} onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })} rows={4} />
          </fieldset>
        </CardContent>
      </Card>

      <Card className="bg-slate-50">
        <CardContent className="pt-6">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Subtotal (Line Items):</span>
              <span className="font-semibold">{formatSmartCurrency(totals.subtotal)}</span>
            </div>
            {totals.additional_charges_total > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Additional Charges:</span>
                <span className="font-semibold">{formatSmartCurrency(totals.additional_charges_total)}</span>
              </div>
            )}
            {gstBreakdownRows.map((row) => (
              <div key={row.label} className="flex justify-between text-sm">
                <span className="text-slate-600">{row.label}:</span>
                <span className="font-semibold">{formatSmartCurrency(row.amount)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Tax Total (GST):</span>
              <span className="font-semibold">{formatSmartCurrency(totals.tax_total)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Round Off:</span>
              <span>{formatSmartCurrency(totals.round_off)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold border-t pt-3">
              <span>Grand Total:</span>
              <span>{formatSmartCurrency(totals.grand_total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Info Section (Edit Mode Only) */}
      {
        editMode && editingInvoice && (
          <PaymentInfoSection
            paymentInfo={editingInvoice.payment_info}
            onNavigateAway={onCancel}
          />
        )
      }
      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={onCancel}>
          {isFormReadOnly ? 'Close' : 'Cancel'}
        </Button>

        {!isFormReadOnly && (
          <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">
            {loading ? 'Saving...' : editMode ? 'Update Invoice' : 'Create Invoice'}
          </Button>
        )}
      </div>

      <AuditTrailDialog
        open={showAuditModal}
        onOpenChange={setShowAuditModal}
        title={editingInvoice?.invoice_number ? `Audit History - ${editingInvoice.invoice_number}` : 'Audit History'}
        auditTrail={auditTrail}
      />
    </form >
  )
}

// Payment Info Component for Edit Mode
function PaymentInfoSection({ paymentInfo, onNavigateAway }) {
  return (
    <>
      <PayableInvoicePaymentInfo
        paymentInfo={paymentInfo}
        paymentModuleHash="customer-payments"
        paymentModuleLabel="Customer Inward Payments"
        debitNoteModuleHash="customer-debit-notes"
        proformaModuleHash="proforma-customer"
        linkedPaymentsHeading="Linked Inward Payments"
        emptyStateText="No inward payments linked to this invoice yet."
        onNavigateAway={onNavigateAway}
      />
    </>
  )
}

