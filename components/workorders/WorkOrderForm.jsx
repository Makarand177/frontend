'use client'
import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Info, ExternalLink, Plus, Trash2, Upload, Download, FileText, Receipt, Eye, CheckCircle, XCircle, History, AlertTriangle, Package, TrendingUp, TrendingDown, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import SearchablePicker from '@/components/ui/SearchablePicker'
import HsnInlineAutocomplete from '@/components/ui/HsnInlineAutocomplete'
import DocumentPageHeader from '@/components/ui/document-page-header'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import { buildAuthenticatedApiUrl, downloadAuthenticatedApiUrl, openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

function isActiveParty(record) {
  const activeFlag = record?.is_active ?? record?.active
  if (typeof activeFlag === 'boolean') return activeFlag
  const status = String(record?.status ?? record?.customer_status ?? '').trim().toLowerCase()
  if (!status) return true
  return !['inactive', 'disabled', 'deactivated', 'blocked', 'suspended', 'closed'].includes(status)
}

function normalizeWorkOrderDocumentCategory(category) {
  const normalized = String(category || '').trim()
  if (normalized === 'Upload Documents') return 'Other'
  return normalized || 'Other'
}

export default function WorkOrderForm({ editingItem, customers, onClose, viewMode = false }) {
  const [formData, setFormData] = useState({
    wo_number: '',
    customer_id: '',
    linked_rfq_id: '',
    linked_rfq_number: '',
    job_type: 'with_material',
    inspection_required: true,
    customer_po_number: '',
    customer_po_date: '',
    wo_date: todayDateInput(),
    delivery_date: '',
    payment_terms: '',
    delivery_terms: '',
    specifications: '',
    terms_conditions: '',
    remarks: '',
    wo_status: 'Draft',
    tax_treatment: 'intra_state',
    customer_grn_id: '',
    linked_grn_number: '',
    line_items: []
  })

  const [loading, setLoading] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [uploadQueue, setUploadQueue] = useState([])
  const [documents, setDocuments] = useState([])
  const [invoices, setInvoices] = useState([])
  const [vendorPOs, setVendorPOs] = useState([])
  const [supplierPOs, setSupplierPOs] = useState([])
  const [pnlCosts, setPnlCosts] = useState(null)
  const [invoicingSummary, setInvoicingSummary] = useState([])
  const [dataLoaded, setDataLoaded] = useState(false)  // Track if data is loaded
  const [auditTrail, setAuditTrail] = useState([])
  const [showAuditModal, setShowAuditModal] = useState(false)
  const [fetchingGRN, setFetchingGRN] = useState(false)
  const [linkedGRNNumber, setLinkedGRNNumber] = useState('')
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [loadingPnlCosts, setLoadingPnlCosts] = useState(false)
  const [eligibleInwardGRNs, setEligibleInwardGRNs] = useState([])
  const [eligibleRfqs, setEligibleRfqs] = useState([])
  const [loadingRfqs, setLoadingRfqs] = useState(false)
  const [rfqPickerNotice, setRfqPickerNotice] = useState('')
  const [loadingInwardGRNs, setLoadingInwardGRNs] = useState(false)
  const [grnPickerNotice, setGrnPickerNotice] = useState('')
  const [jobTypeSoftSaveNotice, setJobTypeSoftSaveNotice] = useState('')
  const [jobTypeTouched, setJobTypeTouched] = useState(false)
  const [inspectionRequiredSoftSaveNotice, setInspectionRequiredSoftSaveNotice] = useState('')
  const [inspectionRequiredTouched, setInspectionRequiredTouched] = useState(false)
  const [softSaveAcknowledgedKey, setSoftSaveAcknowledgedKey] = useState('')
  const [highlightJobTypeField, setHighlightJobTypeField] = useState(false)
  const [highlightInspectionRequiredField, setHighlightInspectionRequiredField] = useState(false)
  const [poAutofillLoading, setPoAutofillLoading] = useState(false)
  const [poAutofillProgress, setPoAutofillProgress] = useState(0)
  const [poAutofillResult, setPoAutofillResult] = useState(null)
  const jobTypeTriggerRef = useRef(null)
  const inspectionRequiredTriggerRef = useRef(null)
  const jobTypeHighlightTimeoutRef = useRef(null)
  const inspectionRequiredHighlightTimeoutRef = useRef(null)
  const poAutofillInputRef = useRef(null)
  const poAutofillTimeoutRef = useRef(null)
  const poAutofillAbortRef = useRef(null)
  const poAutofillProgressIntervalRef = useRef(null)
  const poAutofillStartedAtRef = useRef(0)

  // Calculate if form should be read-only (view mode OR status is not Draft)
  const isReadOnly = viewMode || (editingItem && !['Draft'].includes(formData.wo_status))
  const selectableCustomers = editingItem ? customers : customers.filter(isActiveParty)

  useEffect(() => {
    if (!formData.customer_id) {
      setSelectedCustomer(null)
      return
    }

    const resolvedCustomer = customers.find((customer) => String(customer.id) === String(formData.customer_id)) || null
    setSelectedCustomer(resolvedCustomer)
  }, [customers, formData.customer_id])

  useEffect(() => {
    setJobTypeSoftSaveNotice('')
    setInspectionRequiredSoftSaveNotice('')
    setJobTypeTouched(false)
    setInspectionRequiredTouched(false)
    setSoftSaveAcknowledgedKey('')
    setHighlightJobTypeField(false)
    setHighlightInspectionRequiredField(false)
    if (jobTypeHighlightTimeoutRef.current) {
      window.clearTimeout(jobTypeHighlightTimeoutRef.current)
      jobTypeHighlightTimeoutRef.current = null
    }
    if (inspectionRequiredHighlightTimeoutRef.current) {
      window.clearTimeout(inspectionRequiredHighlightTimeoutRef.current)
      inspectionRequiredHighlightTimeoutRef.current = null
    }

    if (editingItem) {
      fetchWODetails()
      fetchExistingDocuments()
      fetchInvoices()
      fetchVendorPOs()
      fetchSupplierPOs()
      fetchPnlCosts()
      fetchInvoicingSummary()
    } else {
      fetchNextWONumber()
      setPnlCosts(null)
      fetchDefaultTerms('work_order').then((terms) => {
        setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
      }).catch(error => console.error('Error fetching work order default terms:', error))
    }
  }, [editingItem, customers])

  useEffect(() => {
    return () => {
      if (jobTypeHighlightTimeoutRef.current) {
        window.clearTimeout(jobTypeHighlightTimeoutRef.current)
      }
      if (inspectionRequiredHighlightTimeoutRef.current) {
        window.clearTimeout(inspectionRequiredHighlightTimeoutRef.current)
      }
      if (poAutofillTimeoutRef.current) {
        window.clearTimeout(poAutofillTimeoutRef.current)
      }
      if (poAutofillAbortRef.current) {
        poAutofillAbortRef.current.abort()
      }
      if (poAutofillProgressIntervalRef.current) {
        window.clearInterval(poAutofillProgressIntervalRef.current)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadEligibleRfqs = async () => {
      if (!formData.customer_id || isReadOnly) {
        setEligibleRfqs([])
        setLoadingRfqs(false)
        setRfqPickerNotice(formData.customer_id ? '' : 'Select a customer before linking an RFQ.')
        return
      }

      setLoadingRfqs(true)
      setRfqPickerNotice('')
      try {
        const params = new URLSearchParams({ customer_id: String(formData.customer_id) })
        if (editingItem?.id) {
          params.set('include_work_order_id', String(editingItem.id))
        }

        const response = await fetch(`/api/workorders/eligible-rfqs?${params.toString()}`)
        const data = await response.json()
        if (!cancelled) {
          const rows = data.success ? (data.data || []) : []
          setEligibleRfqs(rows)
          setRfqPickerNotice(rows.length ? '' : 'No unlinked RFQs found for this customer.')
        }
      } catch (error) {
        console.error('Error fetching eligible RFQs:', error)
        if (!cancelled) {
          setEligibleRfqs([])
          setRfqPickerNotice('Unable to load RFQs right now.')
        }
      } finally {
        if (!cancelled) setLoadingRfqs(false)
      }
    }

    loadEligibleRfqs()

    return () => {
      cancelled = true
    }
  }, [editingItem?.id, formData.customer_id, isReadOnly])

  useEffect(() => {
    let cancelled = false

    const loadEligibleInwardGRNs = async () => {
      if (formData.job_type !== 'labour_only' || !formData.customer_id || isReadOnly) {
        setEligibleInwardGRNs([])
        setLoadingInwardGRNs(false)
        return
      }

      setLoadingInwardGRNs(true)
      try {
        const params = new URLSearchParams({
          customer_id: String(formData.customer_id)
        })
        if (editingItem?.id) {
          params.set('include_work_order_id', String(editingItem.id))
        }

        const response = await fetch(`/api/customer-inward-grn/eligible-for-work-order?${params.toString()}`)
        const data = await response.json()
        if (!cancelled) {
          setEligibleInwardGRNs(data.success ? (data.data || []) : [])
        }
      } catch (error) {
        console.error('Error fetching eligible inward GRNs:', error)
        if (!cancelled) setEligibleInwardGRNs([])
      } finally {
        if (!cancelled) setLoadingInwardGRNs(false)
      }
    }

    loadEligibleInwardGRNs()

    return () => {
      cancelled = true
    }
  }, [editingItem?.id, formData.customer_id, formData.job_type, isReadOnly])

  const fetchWODetails = async () => {
    try {
      const response = await fetch(`/api/workorders/${editingItem.id}`)
      const data = await response.json()
      if (data.success) {
        const wo = data.data

        // Helper to strip trailing zeros from numeric values (200.0000 -> 200)
        const formatNumericValue = (val) => {
          if (val === null || val === undefined || val === '') return ''
          const num = parseFloat(val)
          return isNaN(num) ? '' : String(num)
        }

        setFormData({
          wo_number: wo.wo_number,
          customer_id: String(wo.customer_id),
          linked_rfq_id: wo.linked_rfq_id ? String(wo.linked_rfq_id) : '',
          linked_rfq_number: wo.linked_rfq_number || '',
          job_type: wo.job_type || 'labour_only',
          inspection_required: wo.inspection_required === true,
          customer_po_number: wo.customer_po_number || '',
          customer_po_date: toDateInputValue(wo.customer_po_date),
          wo_date: toDateInputValue(wo.wo_date),
          delivery_date: toDateInputValue(wo.delivery_date),
          payment_terms: wo.payment_terms || '',
          delivery_terms: wo.delivery_terms || '',
          specifications: wo.specifications || '',
          terms_conditions: wo.terms_conditions || '',
          remarks: wo.remarks || '',
          wo_status: wo.wo_status || 'Draft',
          tax_treatment: wo.tax_treatment || 'intra_state',
          customer_grn_id: wo.customer_grn_id ? String(wo.customer_grn_id) : '',
          linked_grn_number: wo.linked_grn_number || '',
          line_items: (wo.line_items || []).map(item => ({
            ...item,
            qty: formatNumericValue(item.qty),
            rate_inr: formatNumericValue(item.rate_inr),
            amount_inr: formatNumericValue(item.amount_inr),
            gst_rate: formatNumericValue(item.gst_rate),
            gst_amount: formatNumericValue(item.gst_amount),
            sgst_amount: formatNumericValue(item.sgst_amount),
            cgst_amount: formatNumericValue(item.cgst_amount),
            igst_amount: formatNumericValue(item.igst_amount),
            tax_treatment: item.tax_treatment || editingItem.tax_treatment || 'intra_state',
            schedule_date: toDateInputValue(item.schedule_date)
          }))
        })
        const customer = customers.find(c => c.id === wo.customer_id)
        setSelectedCustomer(customer)
      }
    } catch (error) {
      console.error('Error fetching WO details:', error)
    }
  }

  const fetchExistingDocuments = async () => {
    try {
      const response = await fetch(
        `/api/workorders/${editingItem.id}/documents`
      )
      const data = await response.json()
      if (data.success) {
        setDocuments(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching documents:', error)
    }
  }

  const fetchInvoices = async () => {
    if (!editingItem) return
    try {
      const response = await fetch(
        `/api/workorders/${editingItem.id}/invoices`
      )
      const data = await response.json()
      if (data.success) {
        setInvoices(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching invoices:', error)
    } finally {
      setDataLoaded(true)  // Mark data as loaded so buttons can render
    }
  }

  const fetchVendorPOs = async () => {
    if (!editingItem) return
    try {
      const response = await fetch(
        `/api/workorders/${editingItem.id}/vendor-pos`
      )
      const data = await response.json()
      if (data.success) {
        setVendorPOs(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching vendor POs:', error)
    }
  }

  const fetchSupplierPOs = async () => {
    if (!editingItem) return
    try {
      const response = await fetch(
        `/api/workorders/${editingItem.id}/supplier-pos`
      )
      const data = await response.json()
      if (data.success) {
        setSupplierPOs(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching supplier POs:', error)
    }
  }

  const fetchPnlCosts = async () => {
    if (!editingItem) return
    try {
      setLoadingPnlCosts(true)
      const response = await fetch(
        `/api/workorders/${editingItem.id}/pnl-costs`
      )
      const data = await response.json()
      if (data.success) {
        setPnlCosts(data.data || null)
      } else {
        setPnlCosts(null)
      }
    } catch (error) {
      console.error('Error fetching PnL production costs:', error)
      setPnlCosts(null)
    } finally {
      setLoadingPnlCosts(false)
    }
  }

  const fetchInvoicingSummary = async () => {
    if (!editingItem) return
    try {
      const response = await fetch(
        `/api/workorders/${editingItem.id}/invoicing-summary`
      )
      const data = await response.json()
      if (data.success) {
        setInvoicingSummary(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching invoicing summary:', error)
    }
  }

  const handleDownloadExisting = async (docId, fileName) => {
    try {
      await downloadAuthenticatedApiUrl(
        `/api/workorders/${editingItem.id}/documents/${docId}/download`,
        fileName
      )
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    }
  }

  const handleDeleteExisting = async (docId, uploaderName) => {
    if (!(await confirm({
      title: 'Delete Document?',
      message: `Delete this document? Only ${uploaderName} can delete it.`,
      danger: true,
      confirmText: 'Yes, delete'
    }))) {
      return
    }

    try {
      const response = await fetch(
        `/api/workorders/${editingItem.id}/documents/${docId}`,
        { method: 'DELETE' }
      )

      const data = await response.json()

      if (data.success) {
        toast.success('Document deleted')
        fetchExistingDocuments()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    }
  }

  const getCategoryColor = (category) => {
    const colors = {
      'Upload Documents': 'bg-blue-100 text-blue-800',
      'Original PO': 'bg-blue-100 text-blue-800',
      'Technical Drawing': 'bg-green-100 text-green-800',
      'Email': 'bg-purple-100 text-purple-800',
      'Specification': 'bg-orange-100 text-orange-800',
      'Reference Image': 'bg-pink-100 text-pink-800',
      'Other': 'bg-slate-100 text-slate-800'
    }
    return colors[category] || colors['Other']
  }

  const displayDocumentCategory = (category) => (
    category === 'Original PO' ? 'Upload Documents' : (category || 'Upload Documents')
  )

  const getInvoicingStatusColor = (status) => {
    const colors = {
      'Not Invoiced': 'bg-gray-100 text-gray-800',
      'Ready To Invoice': 'bg-sky-100 text-sky-800',
      'Partially Invoiced': 'bg-orange-100 text-orange-800',
      'Sent Qty Fully Invoiced': 'bg-emerald-100 text-emerald-800',
      'Fully Invoiced': 'bg-green-100 text-green-800'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const getInvoiceStatusColor = (status) => {
    const colors = {
      'Draft': 'bg-gray-100 text-gray-800',
      'Invoice Raised': 'bg-blue-100 text-blue-800',
      'Partial Payment': 'bg-orange-100 text-orange-800',
      'Fully Paid': 'bg-green-100 text-green-800',
      'Cancelled': 'bg-red-100 text-red-800'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const fetchNextWONumber = async () => {
    try {
      const response = await fetch('/api/workorders/next-number')
      const data = await response.json()
      if (data.success) {
        setFormData(prev => ({ ...prev, wo_number: data.wo_number }))
      }
    } catch (error) {
      console.error('Error fetching next WO number:', error)
    }
  }

  const handleCustomerChange = (customerId) => {
    setFormData({
      ...formData,
      customer_id: customerId,
      linked_rfq_id: '',
      linked_rfq_number: '',
      customer_grn_id: '',
      linked_grn_number: ''
    })
    const customer = selectableCustomers.find(c => c.id === parseInt(customerId))
    setSelectedCustomer(customer)
    setLinkedGRNNumber('')
    setGrnPickerNotice('')
    setRfqPickerNotice('')

    if (customer && customer.payment_terms) {
      setFormData(prev => ({ ...prev, payment_terms: customer.payment_terms }))
    }
  }

  const roundTo2 = (num) => Math.round((num || 0) * 100) / 100

  const formatLoggedDuration = (minutes) => {
    const totalMinutes = Math.max(0, Math.round(parseFloat(minutes) || 0))
    if (!totalMinutes) return '0m logged'
    const hours = Math.floor(totalMinutes / 60)
    const remainingMinutes = totalMinutes % 60
    if (hours && remainingMinutes) return `${hours}h ${remainingMinutes}m logged`
    if (hours) return `${hours}h logged`
    return `${remainingMinutes}m logged`
  }

  const calculateLineItem = (item) => {
    const qty = parseFloat(item.qty) || 0
    const rate = parseFloat(item.rate_inr) || 0
    const gstRate = parseFloat(item.gst_rate) || 0

    const amountInr = roundTo2(qty * rate)
    const taxTreatment = item.tax_treatment || formData.tax_treatment || 'intra_state'
    const gstAmount = taxTreatment === 'exempt' ? 0 : roundTo2(amountInr * gstRate / 100)
    const igstAmount = taxTreatment === 'inter_state' ? gstAmount : 0
    const sgstAmount = taxTreatment === 'intra_state' ? roundTo2(gstAmount / 2) : 0
    const cgstAmount = taxTreatment === 'intra_state' ? roundTo2(gstAmount - sgstAmount) : 0

    return {
      ...item,
      amount_inr: amountInr,
      gst_amount: gstAmount,
      sgst_amount: sgstAmount,
      cgst_amount: cgstAmount,
      igst_amount: igstAmount,
      tax_treatment: taxTreatment
    }
  }

  const addLineItem = () => {
    const newItem = {
      sr_no: formData.line_items.length + 1,
      item_code: '',
      operation: '',
      drawing: '',
      hsn_sac: '',
      qty: '',
      unit: 'Nos',
      rate_inr: '',
      amount_inr: 0,
      schedule_date: '',
      gst_rate: '',
      gst_amount: 0,
      sgst_amount: 0,
      cgst_amount: 0,
      igst_amount: 0,
      tax_treatment: formData.tax_treatment || 'intra_state'
    }

    setFormData(prev => ({
      ...prev,
      line_items: [...prev.line_items, newItem]
    }))
  }

  const removeLineItem = (index) => {
    setFormData(prev => ({
      ...prev,
      line_items: prev.line_items.filter((_, i) => i !== index)
    }))
  }

  const updateLineItem = (index, field, value) => {
    setFormData(prev => {
      const newItems = [...prev.line_items]

      // Convert empty strings to null for numeric fields
      let processedValue = value
      if (['qty', 'rate_inr', 'gst_rate'].includes(field) && value === '') {
        processedValue = null
      }

      newItems[index] = {
        ...newItems[index],
        [field]: processedValue
      }
      newItems[index] = calculateLineItem(newItems[index])
      return { ...prev, line_items: newItems }
    })
  }

  const hasMeaningfulLineItems = (items = formData.line_items) => {
    return (items || []).some((item) => (
      item?.item_code?.trim() ||
      item?.operation?.trim() ||
      item?.hsn_sac?.trim() ||
      item?.qty ||
      item?.rate_inr
    ))
  }

  const applyParsedCustomerPo = async (payload) => {
    const draft = payload?.work_order_draft || {}
    const customerMatch = payload?.customer_match || null
    const matchedCustomerId = customerMatch?.selected_customer?.customer_id
      ? String(customerMatch.selected_customer.customer_id)
      : ''
    const matchedCustomer = matchedCustomerId
      ? customers.find((customer) => String(customer.id) === matchedCustomerId) || null
      : null

    const draftItems = (draft.line_items || []).map((item) => calculateLineItem(item))
    let shouldReplaceLineItems = false
    if (draftItems.length > 0) {
      if (!hasMeaningfulLineItems(formData.line_items)) {
        shouldReplaceLineItems = true
      } else {
        shouldReplaceLineItems = await confirm({
          title: 'Replace line items?',
          message: 'This Work Order already has manual line items. Do you want to replace them with the parsed PO line items? Click Cancel to keep your manual items.',
          confirmText: 'Yes, replace',
          cancelText: 'Keep manual'
        })
      }
    }

    setFormData((prev) => {
      const nextLineItems = shouldReplaceLineItems ? draftItems : prev.line_items

      return {
        ...prev,
        customer_id: matchedCustomerId || prev.customer_id,
        customer_po_number: draft.customer_po_number || prev.customer_po_number,
        customer_po_date: draft.customer_po_date || prev.customer_po_date,
        delivery_date: draft.delivery_date || prev.delivery_date,
        payment_terms: draft.payment_terms || prev.payment_terms,
        specifications: draft.specifications || prev.specifications,
        terms_conditions: draft.terms_conditions || prev.terms_conditions,
        remarks: draft.remarks || prev.remarks,
        line_items: nextLineItems
      }
    })

    if (matchedCustomer) {
      setSelectedCustomer(matchedCustomer)
    }
  }

  const handleApplySuggestedCustomer = (customerId) => {
    const matchedCustomer = selectableCustomers.find((customer) => String(customer.id) === String(customerId))
    if (!matchedCustomer) return
    setFormData((prev) => ({ ...prev, customer_id: String(matchedCustomer.id) }))
    setSelectedCustomer(matchedCustomer)
  }

  const clearPoAutofillProgressTimer = () => {
    if (poAutofillProgressIntervalRef.current) {
      window.clearInterval(poAutofillProgressIntervalRef.current)
      poAutofillProgressIntervalRef.current = null
    }
  }

  const startPoAutofillProgress = () => {
    clearPoAutofillProgressTimer()
    poAutofillStartedAtRef.current = Date.now()
    setPoAutofillProgress(10)
    poAutofillProgressIntervalRef.current = window.setInterval(() => {
      setPoAutofillProgress((current) => {
        if (current >= 92) {
          return current
        }
        const step = current < 35 ? 9 : current < 65 ? 5 : 2
        return Math.min(92, current + step)
      })
    }, 240)
  }

  const finalizePoAutofillProgress = async () => {
    clearPoAutofillProgressTimer()
    const elapsed = Date.now() - (poAutofillStartedAtRef.current || Date.now())
    const minVisibleMs = 2200
    if (elapsed < minVisibleMs) {
      await new Promise((resolve) => window.setTimeout(resolve, minVisibleMs - elapsed))
    }
    setPoAutofillProgress(100)
    await new Promise((resolve) => window.setTimeout(resolve, 650))
  }

  const handleCustomerPoAutofill = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (poAutofillTimeoutRef.current) {
      window.clearTimeout(poAutofillTimeoutRef.current)
      poAutofillTimeoutRef.current = null
    }
    if (poAutofillAbortRef.current) {
      poAutofillAbortRef.current.abort()
    }

    const controller = new AbortController()
    poAutofillAbortRef.current = controller

    setPoAutofillLoading(true)
    setPoAutofillProgress(0)
    startPoAutofillProgress()
    setPoAutofillResult(null)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 120))
      poAutofillTimeoutRef.current = window.setTimeout(() => {
        controller.abort()
      }, 30000)

      const payload = new FormData()
      payload.append('file', file)

      const response = await fetch(buildAuthenticatedApiUrl('/api/workorders/parse-customer-po'), {
        method: 'POST',
        body: payload,
        signal: controller.signal
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to parse customer PO PDF')
      }

      setPoAutofillResult(data.data)
      await applyParsedCustomerPo(data.data)
      setUploadQueue((prev) => [
        ...prev.filter((upload) => upload.source !== 'customer_po_autofill'),
        {
          file,
          category: 'Original PO',
          description: 'Customer PO PDF used for autofill',
          source: 'customer_po_autofill'
        }
      ])

      if (data.data?.customer_match?.status === 'missing') {
        toast.warning(`Detected customer "${data.data.customer_match.detected_name || 'Unknown'}" was not matched to an existing customer. Please create or select the correct customer before saving the work order.`)
      } else if (data.data?.customer_match?.status === 'suggested') {
        toast.warning(`Customer was matched with medium confidence to "${data.data.customer_match?.selected_customer?.customer_name || 'an existing customer'}". Please verify before saving.`)
      }

      await finalizePoAutofillProgress()
    } catch (error) {
      console.error('Customer PO autofill error:', error)
      clearPoAutofillProgressTimer()
      setPoAutofillProgress(0)
      if (error?.name === 'AbortError') {
        toast.error('Customer PO autofill was stopped after 30 seconds because parsing took too long. Please try again with a cleaner PDF.')
      } else {
        toast.error(`Customer PO autofill failed: ${error.message}`)
      }
    } finally {
      if (poAutofillTimeoutRef.current) {
        window.clearTimeout(poAutofillTimeoutRef.current)
        poAutofillTimeoutRef.current = null
      }
      poAutofillAbortRef.current = null
      clearPoAutofillProgressTimer()
      setPoAutofillLoading(false)
      setPoAutofillProgress(0)
      if (poAutofillInputRef.current) {
        poAutofillInputRef.current.value = ''
      }
    }
  }

  const poAutofillSummaryFields = [
    poAutofillResult?.work_order_draft?.customer_po_number ? 'PO No' : '',
    poAutofillResult?.work_order_draft?.customer_po_date ? 'PO Date' : '',
    poAutofillResult?.work_order_draft?.payment_terms ? 'Payment Terms' : '',
    poAutofillResult?.work_order_draft?.specifications ? 'Specifications' : '',
    poAutofillResult?.work_order_draft?.terms_conditions ? 'Terms' : '',
    poAutofillResult?.work_order_draft?.remarks ? 'Remarks' : '',
    (poAutofillResult?.work_order_draft?.line_items || []).length ? `${poAutofillResult.work_order_draft.line_items.length} line item(s)` : ''
  ].filter(Boolean)

  const getHeaderTotals = () => {
    const lineItems = formData.line_items
    const basicAmount = lineItems.reduce((sum, item) => sum + (parseFloat(item.amount_inr) || 0), 0)
    const totalSgst = lineItems.reduce((sum, item) => sum + (parseFloat(item.sgst_amount) || 0), 0)
    const totalCgst = lineItems.reduce((sum, item) => sum + (parseFloat(item.cgst_amount) || 0), 0)
    const totalIgst = lineItems.reduce((sum, item) => sum + (parseFloat(item.igst_amount) || 0), 0)
    const totalGst = lineItems.reduce((sum, item) => sum + (parseFloat(item.gst_amount) || 0), 0)
    const grandTotal = basicAmount + totalGst

    return {
      basicAmount: roundTo2(basicAmount),
      totalSgst: roundTo2(totalSgst),
      totalCgst: roundTo2(totalCgst),
      totalIgst: roundTo2(totalIgst),
      totalGst: roundTo2(totalGst),
      grandTotal: roundTo2(grandTotal)
    }
  }

  const totals = getHeaderTotals()
  const totalWoQty = formData.line_items.reduce((sum, item) => sum + (parseFloat(item.qty) || 0), 0)
  const vendorPoExpense = vendorPOs.reduce((sum, po) => sum + parseFloat(po.grand_total || 0), 0)
  const supplierPoExpense = supplierPOs.reduce((sum, po) => sum + parseFloat(po.grand_total || 0), 0)
  const machineCostExpense = parseFloat(pnlCosts?.machine_cost || 0)
  const labourCostExpense = parseFloat(pnlCosts?.labour_cost || 0)
  const totalExpense = vendorPoExpense + supplierPoExpense + machineCostExpense + labourCostExpense
  const netProfit = totals.grandTotal - totalExpense
  const revenuePerUnit = totalWoQty > 0 ? totals.grandTotal / totalWoQty : 0
  const expensePerUnit = totalWoQty > 0 ? totalExpense / totalWoQty : 0
  const profitPerUnit = totalWoQty > 0 ? netProfit / totalWoQty : 0
  const productionHealth = pnlCosts?.production_health || {}
  const machineLoggedMinutes = (pnlCosts?.machine_breakdown || []).reduce((sum, row) => sum + (parseFloat(row.total_minutes) || 0), 0)
  const machineLoggedDurationText = formatLoggedDuration(machineLoggedMinutes)
  const machineCostHelper = !editingItem
    ? 'Available after the work order is saved'
    : loadingPnlCosts
      ? 'Calculating from active production logs'
      : Number(pnlCosts?.machine_log_count || 0) <= 0
        ? 'No machine-linked active production logs yet'
        : Number(pnlCosts?.machine_logs_missing_rate || 0) > 0
          ? `${pnlCosts.machine_log_count} machine log(s), ${machineLoggedDurationText}, ${pnlCosts.machine_logs_missing_rate} missing machine rate`
          : `${pnlCosts.machine_log_count} machine log(s), ${machineLoggedDurationText}`
  const labourCostHelper = !editingItem
    ? 'Available after the work order is saved'
    : loadingPnlCosts
      ? 'Calculating from active production logs'
      : Number(pnlCosts?.operator_assignment_count || 0) <= 0
        ? 'No operator-linked active production logs yet'
        : Number(pnlCosts?.operator_assignments_missing_rate || 0) > 0
          ? `${pnlCosts.matched_operator_count}/${pnlCosts.operator_assignment_count} operator assignment(s) costed`
          : `${pnlCosts.operator_assignment_count} operator assignment(s) costed from HR master`
  const machineCostAlerts = []
  const labourCostAlerts = []
  const productionRiskAlerts = []
  const dataGapAlerts = []

  if (editingItem && !loadingPnlCosts) {
    if (productionHealth.has_ongoing_process) {
      const ongoingCount = Number(productionHealth.ongoing_item_count || 0)
      const ongoingText = ongoingCount > 0
        ? `Ongoing process: ${ongoingCount} line item(s) are still in production, so this amount is not finalized yet.`
        : 'Ongoing process: this amount is not finalized yet.'
      machineCostAlerts.push({ tone: 'danger', text: ongoingText })
      labourCostAlerts.push({ tone: 'danger', text: ongoingText })
      productionRiskAlerts.push(`${ongoingCount} line item(s) are still in production, so machine and labour amounts are provisional.`)
    }

    if (productionHealth.has_missing_production_logs) {
      const missingLogCount = Number(productionHealth.items_without_logs_count || 0)
      const missingLogText = `Incorrect PnL warning: ${missingLogCount} line item(s) do not have production logs yet, so production cost is still missing.`
      machineCostAlerts.push({ tone: 'danger', text: missingLogText })
      labourCostAlerts.push({ tone: 'danger', text: missingLogText })
      productionRiskAlerts.push(`${missingLogCount} line item(s) do not have production logs yet, so the current PnL may be understated or incorrect.`)
    }

    if (productionHealth.has_missing_schedule_or_logs) {
      const scheduleGapCount = Number(productionHealth.workflow_items_without_schedule_or_logs_count || 0)
      const scheduleGapText = `Scheduling/logging gap: ${scheduleGapCount} workflow line item(s) have neither schedule rows nor production logs.`
      machineCostAlerts.push({ tone: 'danger', text: scheduleGapText })
      labourCostAlerts.push({ tone: 'danger', text: scheduleGapText })
      productionRiskAlerts.push(`${scheduleGapCount} workflow line item(s) have neither scheduler data nor production logs, so costing is incomplete.`)
    }

    if (Number(pnlCosts?.machine_logs_missing_rate || 0) > 0) {
      const missingMachineRateText = `${pnlCosts.machine_logs_missing_rate} machine log(s) used a machine that has no operating cost/hour configured.`
      machineCostAlerts.push({ tone: 'warning', text: missingMachineRateText })
      dataGapAlerts.push(missingMachineRateText)
    }

    if (Number(pnlCosts?.operator_assignments_missing_rate || 0) > 0) {
      const missingLabourRateText = `${pnlCosts.operator_assignments_missing_rate} operator assignment(s) could not be priced from HR salary data.`
      labourCostAlerts.push({ tone: 'warning', text: missingLabourRateText })
      dataGapAlerts.push(missingLabourRateText)
    }

    if (Number(pnlCosts?.duplicate_operator_name_count || 0) > 0) {
      dataGapAlerts.push(`${pnlCosts.duplicate_operator_name_count} operator name(s) matched multiple active employees and should be cleaned up.`)
    }
  }

  const hasProductionRiskAlerts = productionRiskAlerts.length > 0
  const hasDataGapAlerts = dataGapAlerts.length > 0
  const expenseRows = [
    { label: 'Vendor PO Expense', value: vendorPoExpense, helper: `${vendorPOs.length} linked vendor PO(s)`, alerts: [] },
    { label: 'Supplier PO Expense', value: supplierPoExpense, helper: `${supplierPOs.length} linked supplier PO(s)`, alerts: [] },
    { label: 'Machine Cost', value: machineCostExpense, helper: machineCostHelper, alerts: machineCostAlerts },
    { label: 'Labour Cost', value: labourCostExpense, helper: labourCostHelper, alerts: labourCostAlerts }
  ]

  const handleDocumentSelect = (e, category) => {
    const files = Array.from(e.target.files)
    const newUploads = files.map(file => ({
      file,
      category: normalizeWorkOrderDocumentCategory(category),
      description: ''
    }))
    setUploadQueue(prev => [...prev, ...newUploads])
  }

  const removeFromUploadQueue = (index) => {
    setUploadQueue(prev => prev.filter((_, i) => i !== index))
  }

  const pulseSoftSaveField = (fieldRef, setHighlight, timeoutRef) => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
    setHighlight(true)
    fieldRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => {
      fieldRef.current?.focus?.()
      fieldRef.current?.animate?.(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.2)' },
          { transform: 'scale(1)' }
        ],
        {
          duration: 320,
          easing: 'ease-in-out',
          iterations: 2
        }
      )
    }, 220)
    timeoutRef.current = window.setTimeout(() => {
      setHighlight(false)
      timeoutRef.current = null
    }, 900)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (loading) return // Prevent double submission

    const softSaveAttentionFields = []
    if (!editingItem && !jobTypeTouched && formData.job_type === 'with_material') {
      softSaveAttentionFields.push('job_type')
    }
    if (!editingItem && !inspectionRequiredTouched) {
      softSaveAttentionFields.push('inspection_required')
    }
    const softSaveAttentionKey = softSaveAttentionFields.join('|')

    if (softSaveAttentionFields.length && softSaveAcknowledgedKey !== softSaveAttentionKey) {
      setSoftSaveAcknowledgedKey(softSaveAttentionKey)
      setJobTypeSoftSaveNotice(
        softSaveAttentionFields.includes('job_type')
          ? 'Type of Job is still on the default "With Material" selection. If that is intentional, click Save again to continue.'
          : ''
      )
      setInspectionRequiredSoftSaveNotice(
        softSaveAttentionFields.includes('inspection_required')
          ? 'Inspection Required is still on the default "Yes" selection. If that is intentional, click Save again to continue.'
          : ''
      )
      if (softSaveAttentionFields.includes('job_type')) {
        pulseSoftSaveField(jobTypeTriggerRef, setHighlightJobTypeField, jobTypeHighlightTimeoutRef)
      }
      if (softSaveAttentionFields.includes('inspection_required')) {
        pulseSoftSaveField(inspectionRequiredTriggerRef, setHighlightInspectionRequiredField, inspectionRequiredHighlightTimeoutRef)
      }
      return
    }

    setJobTypeSoftSaveNotice('')
    setInspectionRequiredSoftSaveNotice('')
    setLoading(true)

    try {
      // FOR EDIT MODE ONLY: Check for linked invoices before proceeding
      if (editingItem) {
        console.log('Checking linked invoices for WO ID:', editingItem.id)

        try {
          const linkedRes = await fetch(`/api/workorders/${editingItem.id}/linked-invoices`)
          console.log('Linked invoices response status:', linkedRes.status)

          const linkedData = await linkedRes.json()
          console.log('Linked invoices data:', linkedData)

          if (linkedData.success && linkedData.data.total_linked_invoices > 0) {
            const { has_paid_invoices, paid_invoice_count, total_linked_invoices, invoices } = linkedData.data

            // If any invoices are paid, block editing completely
            if (has_paid_invoices) {
              setLoading(false)
              toast.error(`Cannot edit this work order. ${paid_invoice_count} invoice(s) are Partially Paid or Fully Paid: ${invoices.filter(i => ['partially_paid', 'fully_paid', 'partially_paid_overdue'].includes(i.status)).map(i => i.invoice_number).join(', ')}. To edit line items, you must first handle these payments.`)
              return
            }

            // If invoices exist but are not paid, ask for confirmation to cancel them
            const invoiceNumbers = invoices.map(i => i.invoice_number).join(', ')
            const confirmCancel = await confirm({
              title: 'Cancel linked invoices?',
              message: `WARNING: ${total_linked_invoices} invoice(s) are linked to this work order: ${invoiceNumbers}. Updating line items will CANCEL these invoices. The invoiced quantities will be rolled back. Do you want to proceed?`,
              danger: true,
              confirmText: 'Yes, proceed'
            })

            if (!confirmCancel) {
              setLoading(false)
              return
            }

            // User confirmed - cancel all linked invoices
            console.log('Cancelling invoices:', invoices.map(i => i.invoice_number))
            for (const inv of invoices) {
              const cancelRes = await fetch(`/api/invoices/${inv.invoice_id}/cancel`, { method: 'POST' })
              const cancelData = await cancelRes.json()
              console.log('Cancel result for', inv.invoice_number, ':', cancelData)
            }
          }
        } catch (linkError) {
          console.error('Error checking linked invoices:', linkError)
          // Continue with update even if linked check fails
        }
      }

      const url = editingItem
        ? `/api/workorders/${editingItem.id}`
        : '/api/workorders'

      const method = editingItem ? 'PUT' : 'POST'

      const dataToSend = {
        customer_id: parseInt(formData.customer_id),
        job_type: formData.job_type || 'with_material',
        inspection_required: formData.inspection_required === true,
        customer_po_number: formData.customer_po_number || null,
        customer_po_date: formData.customer_po_date || null,
        wo_date: formData.wo_date || null,
        delivery_date: formData.delivery_date || null,
        payment_terms: formData.payment_terms || null,
        delivery_terms: formData.delivery_terms || null,
        specifications: formData.specifications || null,
        terms_conditions: formData.terms_conditions || null,
        remarks: formData.remarks || null,
        wo_status: formData.wo_status,
        customer_grn_id: formData.customer_grn_id || null,
        linked_rfq_id: formData.linked_rfq_id || null,
        tax_treatment: formData.tax_treatment || 'intra_state',
        line_items: formData.line_items
          .filter(item => item.item_code && item.item_code.trim() !== '')
          .map(item => ({
            ...item,
            drawing: item.drawing || null,
            schedule_date: item.schedule_date || null
          }))
      }

      console.log('Submitting work order:', dataToSend)

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSend)
      })

      console.log('Response status:', response.status)

      const responseText = await response.text()
      let data = {}

      if (responseText) {
        try {
          data = JSON.parse(responseText)
        } catch (_parseError) {
          data = {
            success: false,
            error: response.ok
              ? 'Unexpected response from server.'
              : `Server returned ${response.status}.`
          }
        }
      }

      console.log('Response data:', data)

      if (response.ok && data.success) {
        const woId = editingItem ? editingItem.id : data.data.id

        // Upload documents if any (don't let this block navigation)
        if (uploadQueue.length > 0) {
          for (const upload of uploadQueue) {
            try {
              const fd = new FormData()
              fd.append('file', upload.file)
              fd.append('document_category', normalizeWorkOrderDocumentCategory(upload.category))
              fd.append('description', upload.description)

              await fetch(`/api/workorders/${woId}/documents`, {
                method: 'POST',
                body: fd
              })
            } catch (docErr) {
              console.error('Doc upload error:', docErr)
            }
          }
        }

        // Show success and navigate
        setLoading(false)
        toast.success(data.message || 'Work order saved successfully!')

        // Navigate back - try onClose first, fallback to hash change
        if (typeof onClose === 'function') {
          onClose()
        } else {
          window.location.hash = 'workorders'
        }
      } else {
        setLoading(false)
        toast.error(data.error || `Server returned ${response.status}`)
      }
    } catch (error) {
      console.error('Submit error:', error)
      setLoading(false)
      toast.error(error.message || 'Something went wrong')
    }
  }

  const handleCancel = () => {
    if (typeof onClose === 'function') {
      onClose()
    } else {
      window.location.hash = 'workorders'
    }
  }

  const FieldLabel = ({ label, tooltip }) => (
    <Label className="flex items-center gap-2 mb-2">
      {label}
      {tooltip && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info size={14} className="text-slate-400 cursor-help" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p className="whitespace-pre-line">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </Label>
  )

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount || 0)
  }

  const getStatusBadgeColor = (status) => {
    const colors = {
      'Draft': 'bg-gray-100 text-gray-800',
      'Posted': 'bg-blue-100 text-blue-800',
      'Partially Filled': 'bg-orange-100 text-orange-800',
      'Fulfilled': 'bg-green-100 text-green-800',
      'Closed': 'bg-purple-100 text-purple-800',
      'Cancelled': 'bg-red-100 text-red-800'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const handleFinalize = async () => {
    const confirmed = await confirm({
      title: 'Finalize Work Order?',
      message: 'You are about to Finalize this Work Order. After finalization: you CANNOT edit the work order, you can only CANCEL (if no invoices linked), and you can raise invoices against this WO. Do you wish to proceed?',
      confirmText: 'Yes, finalize'
    })
    if (!confirmed) return

    try {
      const response = await fetch(`/api/workorders/${editingItem.id}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({  })
      })
      const data = await response.json()
      if (data.success) {
        setFormData(prev => ({ ...prev, wo_status: 'Posted' }))
        toast.success('Work Order finalized successfully! Status changed to Posted.')
        if (typeof onClose === 'function') {
          onClose()
        } else {
          window.location.hash = 'workorders'
        }
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Error finalizing')
    }
  }

  const handleCancelWO = async () => {
    const reason = prompt('Enter reason for cancellation:')
    if (!reason) return

    try {
      const response = await fetch(`/api/workorders/${editingItem.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancel_reason: reason })
      })
      const data = await response.json()
      if (data.success) {
        setFormData(prev => ({ ...prev, wo_status: 'Cancelled' }))
        toast.success('Work Order cancelled.')
        onClose()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Error cancelling')
    }
  }

  const handleShortClose = async () => {
    // TODO: Implement Short Close modal with quantity reduction
    toast.info('Short Close feature coming soon. This will allow you to reduce pending quantities.')
  }

  const applySelectedCustomerGRN = async (grnId) => {
    if (!grnId) return
    setFetchingGRN(true)
    try {
      const res = await fetch(
        `/api/customer-inward-grn/fetch-grn-for-wo/${grnId}`
      )
      const data = await res.json()
      if (!data.success) {
        throw new Error(data.error || 'GRN not found')
      }
      
      const grn = data.data

      // Validate that the GRN belongs to the selected customer
      if (String(grn.customer_id) !== String(formData.customer_id)) {
        throw new Error(`This GRN belongs to "${grn.customer_name}", not the selected customer.`)
      }

      setLinkedGRNNumber(grn.grn_number || '')
      
      // Autofill line items from GRN items (which now have exact same structure)
      if (grn.items && grn.items.length > 0) {
        const mappedItems = grn.items.map((item, idx) => ({
          sr_no: idx + 1,
          item_code: item.item_code || item.item_description || '', // fallback for old data
          operation: item.operation || '',
          hsn_sac: item.hsn_sac || '',
          qty: item.qty || '', // mapped by backend alias
          unit: item.unit || 'Nos',
          rate_inr: item.rate_inr || '',
          amount_inr: item.amount_inr || 0,
          schedule_date: toDateInputValue(item.schedule_date),
          gst_rate: item.gst_rate || '',
          gst_amount: item.gst_amount || 0,
          sgst_amount: item.sgst_amount || 0,
          cgst_amount: item.cgst_amount || 0
        }))
        setFormData(prev => ({
          ...prev,
          job_type: prev.job_type || 'with_material',
          line_items: mappedItems
        }))
      }
    } catch (err) {
      setFormData((prev) => ({ ...prev, customer_grn_id: '', linked_grn_number: '' }))
      setLinkedGRNNumber('')
      setGrnPickerNotice(err.message || 'Could not load Customer Inward GRN details.')
    }
    setFetchingGRN(false)
  }

  const handleCustomerGRNSelect = (value, item) => {
    setGrnPickerNotice('')
    if (!value) {
      setFormData((prev) => ({ ...prev, customer_grn_id: '', linked_grn_number: '' }))
      setLinkedGRNNumber('')
      return
    }

    setFormData((prev) => ({
      ...prev,
      customer_grn_id: value,
      linked_grn_number: item?.grn_number || ''
    }))
    setLinkedGRNNumber(item?.grn_number || '')
    applySelectedCustomerGRN(value)
  }

  const handleShowAuditTrail = async () => {
    setLoadingAudit(true)
    try {
      const response = await fetch(`/api/workorders/${editingItem.id}/audit`)
      const data = await response.json()
      if (data.success) setAuditTrail(data.data || [])
    } catch (error) {
      console.error('Error fetching audit trail:', error)
    }
    setLoadingAudit(false)
    setShowAuditModal(true)
  }

  const formatAuditDate = (dateString) => new Date(dateString).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  const parseAuditObject = (value) => {
    if (!value) return {}
    if (typeof value === 'object') return value
    try {
      return JSON.parse(value)
    } catch {
      return {}
    }
  }

  const formatAuditFieldLabel = (field) => {
    if (field === 'line_items') return 'Line Items'
    return field.replace(/_/g, ' ')
  }

  const formatAuditValue = (field, value) => {
    if (value === null || value === undefined || value === '') {
      return '(empty)'
    }

    if (field === 'line_items' && Array.isArray(value)) {
      if (!value.length) return '(no line items)'
      return value
        .map((item, index) => `${index + 1}. ${item.item_code || '-'} | ${item.operation || '-'} | Qty ${item.qty || 0} | Rate ${item.rate_inr || 0}`)
        .join('\n')
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No'
    }

    if (Array.isArray(value) || typeof value === 'object') {
      return JSON.stringify(value, null, 2)
    }

    return String(value)
  }

  const getAuditBadgeVariant = (action) => {
    if (action === 'CREATE') return 'default'
    if (action === 'FINALIZE') return 'outline'
    if (action === 'CANCEL') return 'destructive'
    return 'secondary'
  }

  const renderAuditChanges = (oldValues, newValues, action) => {
    if (action === 'CREATE') return <span className="text-green-600">Work Order created</span>
    if (action === 'FINALIZE') return <span className="text-blue-600">Work Order finalized (Draft -&gt; Posted)</span>
    if (action === 'CANCEL') return <span className="text-red-600">Work Order cancelled</span>
    const changes = []
    const oldObj = parseAuditObject(oldValues)
    const newObj = parseAuditObject(newValues)
    Object.keys(newObj).forEach(key => {
      if (['updated_at', 'created_at', 'id', 'company_id', 'created_by', 'updated_by'].includes(key)) return
      if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
        changes.push({ field: key, oldValue: oldObj[key], newValue: newObj[key] })
      }
    })
    if (changes.length === 0) return <span className="text-slate-400">No visible changes</span>
    return (
      <div className="space-y-1">
        {changes.map((change, idx) => (
          <div key={idx} className="text-sm">
            <div className="font-medium capitalize text-slate-800">{formatAuditFieldLabel(change.field)}</div>
            <div className="mt-1 grid gap-2 md:grid-cols-2">
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-700">Before</div>
                <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-xs text-rose-900">{formatAuditValue(change.field, change.oldValue)}</pre>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">After</div>
                <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-xs text-emerald-900">{formatAuditValue(change.field, change.newValue)}</pre>
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }


  return (
    <>
      <Card className="erp-document-section max-h-[90vh] overflow-y-auto">
        <CardContent className="relative space-y-6 p-6">
          <DocumentPageHeader
            onBack={editingItem ? null : onClose}
            title={editingItem ? formData.wo_number : 'Create New Work Order'}
            subtitle={selectedCustomer?.customer_name || 'Manage customer order details, PDF autofill, costing, linked purchase orders, and uploads from one workbench.'}
            badge={editingItem ? <Badge variant="outline">{formData.wo_status}</Badge> : null}
            kicker="Customer Work Order"
            metrics={[
              { label: 'Customer', value: selectedCustomer?.customer_name || 'Select customer' },
              { label: 'Job Type', value: formData.job_type === 'with_material' ? 'With material' : 'Job work only' },
              { label: 'Inspection', value: formData.inspection_required ? 'Required' : 'Not required' },
              { label: 'Grand Total', value: formatCurrency(totals.grandTotal), valueClassName: 'text-emerald-700' }
            ]}
            actions={editingItem && dataLoaded ? (
              <div className="flex flex-nowrap items-center gap-2">
                {formData.wo_status === 'Draft' && (
                  <Button
                    type="button"
                    onClick={handleFinalize}
                    className="bg-green-600 hover:bg-green-700"
                    size="sm"
                  >
                    <CheckCircle size={16} className="mr-1" />
                    Finalize
                  </Button>
                )}
                {['Draft', 'Posted'].includes(formData.wo_status) && invoices.length === 0 && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleCancelWO}
                    size="sm"
                  >
                    <XCircle size={16} className="mr-1" />
                    Cancel WO
                  </Button>
                )}
                {['Posted', 'Partially Filled'].includes(formData.wo_status) && invoices.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleShortClose}
                    size="sm"
                  >
                    <AlertTriangle size={16} className="mr-1" />
                    Short Close
                  </Button>
                )}
                {['Posted', 'Partially Filled'].includes(formData.wo_status) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.location.hash = `bom?wo_id=${editingItem.id}&wo_number=${formData.wo_number}&customer_id=${formData.customer_id}`}
                    size="sm"
                    className="bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200"
                  >
                    <Package size={16} className="mr-1" />
                    Create BOM
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white"
                  onClick={() => openAuthenticatedApiUrl(`/api/workorders/${editingItem.id}/pdf`)}
                  size="sm"
                >
                  <Download size={16} className="mr-1" />
                  Generate PDF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleShowAuditTrail}
                  size="sm"
                  className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                >
                  <History size={16} className="mr-1" />
                  Audit Trail
                </Button>
              </div>
            ) : null}
          />
          {poAutofillLoading && !editingItem && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/35 backdrop-blur-sm">
              <div className="mx-4 w-full max-w-lg rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-2xl">
                <div className="flex flex-col items-center text-center">
                  <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900"></div>
                  <p className="mt-4 text-lg font-semibold text-slate-900">Reading customer PO PDF...</p>
                  <p className="mt-2 text-sm text-slate-600">
                    Please wait while we parse the uploaded PDF and autofill the Work Order draft.
                  </p>
                  <div className="mt-5 w-full">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <span>Parsing progress</span>
                      <span>{poAutofillProgress}%</span>
                    </div>
                    <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200 shadow-inner">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-slate-900 via-blue-600 to-cyan-400 transition-all duration-300 ease-out"
                        style={{ width: `${poAutofillProgress}%` }}
                      />
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-medium text-slate-500">
                    This will stop automatically after 30 seconds if parsing takes too long.
                  </p>
                </div>
              </div>
            </div>
          )}
          <form id="work-order-form" onSubmit={handleSubmit} className="space-y-6">

            {/* Row: WO Number - for new WO */}
            {!editingItem && (
              <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,460px)] xl:items-start">
                <div>
                  <FieldLabel
                    label="Our Work Order Number"
                    tooltip="Auto-generated work order number. Resets every year."
                  />
                  <Input
                    value={formData.wo_number}
                    disabled
                    className="bg-slate-100 font-mono font-bold w-48"
                  />
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
                  <input
                    ref={poAutofillInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={handleCustomerPoAutofill}
                  />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-slate-900">Autofill from Customer PO PDF</div>
                      <p className="text-sm text-slate-500">
                        Upload PDF to auto fill the data. Only this button triggers PDF parsing. Normal document uploads stay normal.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="bg-white sm:shrink-0"
                      onClick={() => poAutofillInputRef.current?.click()}
                      disabled={poAutofillLoading}
                    >
                      <Upload size={14} className="mr-2" />
                      {poAutofillLoading ? 'Reading PDF...' : 'Upload PDF to Auto Fill Data'}
                    </Button>
                  </div>

                  {poAutofillResult && (
                    <div className={`mt-4 rounded-lg border p-4 ${
                      poAutofillResult.customer_match?.status === 'missing'
                        ? 'border-rose-200 bg-rose-50'
                        : poAutofillResult.customer_match?.status === 'suggested'
                          ? 'border-amber-200 bg-amber-50'
                          : 'border-emerald-200 bg-emerald-50'
                    }`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-slate-900">
                            Parsed file: {poAutofillResult.file_name}
                          </div>
                          <div className="text-sm text-slate-700">
                            Detected party: <span className="font-semibold">{poAutofillResult.customer_match?.detected_name || 'Unknown'}</span>
                          </div>
                          <div className="text-sm text-slate-700">
                            Match status: <span className="font-semibold capitalize">{poAutofillResult.customer_match?.status || 'unknown'}</span>
                            {poAutofillResult.customer_match?.selected_customer?.customer_name ? (
                              <> to <span className="font-semibold">{poAutofillResult.customer_match.selected_customer.customer_name}</span></>
                            ) : null}
                          </div>
                          <div className="text-sm text-slate-700">
                            Autofilled fields: {poAutofillSummaryFields.length ? poAutofillSummaryFields.join(', ') : 'None'}
                          </div>
                        </div>
                        {poAutofillResult.customer_match?.selected_customer?.customer_name && (
                          <Badge className="bg-white text-slate-800 border border-slate-300">
                            Confidence {Math.round((poAutofillResult.customer_match.confidence || 0) * 100)}%
                          </Badge>
                        )}
                      </div>

                      {(poAutofillResult.warnings || []).length > 0 && (
                        <div className="mt-3 space-y-1">
                          {poAutofillResult.warnings.map((warning, index) => (
                            <div key={index} className="text-sm font-medium text-rose-700">
                              {warning}
                            </div>
                          ))}
                        </div>
                      )}

                      {(poAutofillResult.customer_match?.alternatives || []).filter((candidate) => (
                        selectableCustomers.some((customer) => String(customer.id) === String(candidate.customer_id))
                      )).length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Possible customers</span>
                          {poAutofillResult.customer_match.alternatives.filter((candidate) => (
                            selectableCustomers.some((customer) => String(customer.id) === String(candidate.customer_id))
                          )).map((candidate) => (
                            <Button
                              key={candidate.customer_id}
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 bg-white"
                              onClick={() => handleApplySuggestedCustomer(candidate.customer_id)}
                            >
                              {candidate.customer_name} ({Math.round((candidate.score || 0) * 100)}%)
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Customer Selection Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start max-w-6xl">
              <div>
                <FieldLabel
                  label="Customer *"
                  tooltip="Select customer from your database. Customer must exist before creating WO."
                />
                <div className="space-y-2">
                  <SearchablePicker
                    items={selectableCustomers}
                    value={formData.customer_id}
                    placeholder="Search customer"
                    searchPlaceholder="Search customers"
                    onSelect={(value) => handleCustomerChange(value)}
                    getLabel={(item) => item.customer_name}
                    getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''} ${item.contact_person || ''} ${item.phone || ''}`}
                    getSubtext={(item) => [item.customer_code, item.contact_person, item.phone].filter(Boolean).join(' | ')}
                    disabled={editingItem !== null}
                  />
                </div>
              </div>

              <div>
                <FieldLabel
                  label="Type of Job"
                  tooltip="Labour Only = customer sends material, so Customer Inward GRN is allowed. With Material = our own material, so Customer Inward GRN is not applicable."
                />
                <Select
                  value={formData.job_type || 'with_material'}
                  onValueChange={(value) => {
                    setJobTypeTouched(true)
                    setJobTypeSoftSaveNotice('')
                    setSoftSaveAcknowledgedKey('')
                    setHighlightJobTypeField(false)
                    if (jobTypeHighlightTimeoutRef.current) {
                      window.clearTimeout(jobTypeHighlightTimeoutRef.current)
                      jobTypeHighlightTimeoutRef.current = null
                    }
                    if (value === 'with_material') {
                      setLinkedGRNNumber('')
                      setGrnPickerNotice('')
                    }
                    setFormData((prev) => ({
                      ...prev,
                      job_type: value,
                      customer_grn_id: value === 'with_material' ? '' : prev.customer_grn_id,
                      linked_grn_number: value === 'with_material' ? '' : prev.linked_grn_number
                    }))
                  }}
                  disabled={isReadOnly}
                >
                  <SelectTrigger
                    ref={jobTypeTriggerRef}
                    className={highlightJobTypeField ? 'border-amber-400 ring-2 ring-amber-200 transition-all' : ''}
                  >
                    <SelectValue placeholder="Select job type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="labour_only">Labour Only</SelectItem>
                    <SelectItem value="with_material">With Material</SelectItem>
                  </SelectContent>
                </Select>
                {!isReadOnly && jobTypeSoftSaveNotice && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    {jobTypeSoftSaveNotice}
                  </div>
                )}
              </div>

              <div>
                <FieldLabel
                  label="Linked RFQ"
                  tooltip="Optionally link this Work Order to an existing Sales RFQ for traceability. Only unlinked RFQs for this customer are shown."
                />
                <SearchablePicker
                  items={eligibleRfqs}
                  value={formData.linked_rfq_id}
                  placeholder={formData.customer_id ? (loadingRfqs ? 'Loading RFQs...' : 'Search and select RFQ') : 'Select customer first'}
                  searchPlaceholder="Search RFQs"
                  onSelect={(value, rfq) => {
                    setFormData((prev) => ({
                      ...prev,
                      linked_rfq_id: value,
                      linked_rfq_number: rfq?.rfq_number || ''
                    }))
                    setRfqPickerNotice('')
                  }}
                  allowClear
                  clearLabel="Remove RFQ link"
                  getLabel={(item) => item.rfq_number}
                  getSearchText={(item) => `${item.rfq_number || ''} ${item.customer_name || ''} ${item.subject || ''} ${item.status || ''}`}
                  getSubtext={(item) => [item.subject, item.status, item.estimated_value ? `Rs. ${Number(item.estimated_value || 0).toLocaleString('en-IN')}` : ''].filter(Boolean).join(' | ')}
                  disabled={isReadOnly || !formData.customer_id || loadingRfqs}
                />
                {!isReadOnly && rfqPickerNotice && (
                  <div className="mt-2 text-xs text-slate-500">{rfqPickerNotice}</div>
                )}
              </div>

              <div>
                <FieldLabel
                  label="Inspection Required"
                  tooltip="If Yes, linked customer inward/outward GRNs will use an inspection report and only accepted quantity will count in received or sent summaries."
                />
                <Select
                  value={formData.inspection_required ? 'yes' : 'no'}
                  onValueChange={(value) => {
                    setInspectionRequiredTouched(true)
                    setInspectionRequiredSoftSaveNotice('')
                    setSoftSaveAcknowledgedKey('')
                    setHighlightInspectionRequiredField(false)
                    if (inspectionRequiredHighlightTimeoutRef.current) {
                      window.clearTimeout(inspectionRequiredHighlightTimeoutRef.current)
                      inspectionRequiredHighlightTimeoutRef.current = null
                    }
                    setFormData((prev) => ({
                      ...prev,
                      inspection_required: value === 'yes'
                    }))
                  }}
                  disabled={isReadOnly}
                >
                  <SelectTrigger
                    ref={inspectionRequiredTriggerRef}
                    className={highlightInspectionRequiredField ? 'border-amber-400 ring-2 ring-amber-200 transition-all' : ''}
                  >
                    <SelectValue placeholder="Select inspection setting" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
                {!isReadOnly && inspectionRequiredSoftSaveNotice && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    {inspectionRequiredSoftSaveNotice}
                  </div>
                )}
                {!isReadOnly && (
                  <div className="mt-2 text-xs text-slate-500">
                    Use Yes when this work order needs dimensional inspection before accepted quantity should affect GRN balances.
                  </div>
                )}
              </div>

              {/* GRN field - new / edit mode inline with Customer */}
              {!isReadOnly && formData.job_type === 'labour_only' && (
                <div>
                  <Label className="flex items-center gap-1 mb-2">
                    Customer Inward GRN
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info size={13} className="text-slate-400 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p>Optional. Select an existing Customer Inward GRN for this customer. Typed text is ignored unless you select a GRN from the list.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </Label>
                  <SearchablePicker
                    items={eligibleInwardGRNs}
                    value={formData.customer_grn_id}
                    placeholder={
                      formData.customer_id
                        ? loadingInwardGRNs
                          ? 'Loading GRNs...'
                          : 'Search and select GRN'
                        : 'Select customer first'
                    }
                    searchPlaceholder="Eligible Customer Inward GRNs"
                    onSelect={handleCustomerGRNSelect}
                    getLabel={(item) => item.grn_number}
                    getSearchText={(item) => `${item.grn_number || ''} ${item.customer_name || ''} ${item.status || ''}`}
                    getSubtext={(item) => [
                      item.grn_date ? formatDateDisplay(item.grn_date) : '',
                      item.status,
                      `${item.item_count || 0} item(s)`,
                      Number(item.total_quantity || 0) ? `Qty ${item.total_quantity}` : ''
                    ].filter(Boolean).join(' | ')}
                    allowClear
                    clearLabel="No GRN link"
                    requireSelection
                    onInvalidSelection={() => {
                      setGrnPickerNotice('Please select a Customer Inward GRN from the list, or leave it blank.')
                    }}
                    disabled={!formData.customer_id || loadingInwardGRNs || fetchingGRN}
                    className="w-64"
                  />
                  {!formData.customer_id && (
                    <p className="mt-1 text-xs text-slate-500">Select a customer first to see available GRNs.</p>
                  )}
                  {formData.customer_id && !loadingInwardGRNs && eligibleInwardGRNs.length === 0 && (
                    <p className="mt-1 text-xs text-slate-500">No unlinked Customer Inward GRNs found for this customer.</p>
                  )}
                  {grnPickerNotice && (
                    <p className="mt-1 text-xs font-medium text-amber-700">{grnPickerNotice}</p>
                  )}
                  {(linkedGRNNumber || formData.linked_grn_number) && (
                    <p className="text-xs text-purple-600 mt-1 font-medium">
                      Linked: {linkedGRNNumber || formData.linked_grn_number}
                      {fetchingGRN ? ' (loading details...)' : ''}
                    </p>
                  )}
                </div>
              )}
              {!isReadOnly && formData.job_type === 'with_material' && (
                <div className="p-3 bg-slate-50 rounded-md border border-slate-200 flex flex-col justify-center">
                  <span className="text-xs text-slate-500 uppercase font-semibold mb-1">Customer Inward GRN</span>
                  <span className="font-medium text-slate-600 text-sm">Not applicable for With Material jobs</span>
                </div>
              )}
              {isReadOnly && (
                <div className="p-3 bg-purple-50 rounded-md border border-purple-100 flex flex-col justify-center">
                  <span className="text-xs text-purple-500 uppercase font-semibold mb-1">Linked Inward GRNs</span>
                  <span className="font-semibold text-purple-800 text-sm">
                    {linkedGRNNumber || formData.linked_grn_number || (formData.customer_grn_id ? `#${formData.customer_grn_id}` : '-')}
                  </span>
                </div>
              )}
            </div>

            {/* Status Field - Only show for existing WO */}
            {editingItem && (
              <div>
                <FieldLabel
                  label="Status"
                  tooltip={`Draft: Editable, not finalized.\nPosted: Finalized, cannot edit, can invoice.\nPartially Filled: Some items invoiced.\nFulfilled: All items fully invoiced.\nClosed: All invoices fully paid.\nCancelled: Order cancelled (only if no invoices).`}
                />
                <Input
                  value={formData.wo_status}
                  disabled
                  className={`w-40 font-semibold ${getStatusBadgeColor(formData.wo_status)} border-2`}
                />
              </div>
            )}



            {/* Customer Details Display */}
            {selectedCustomer && (
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                <h4 className="font-semibold text-sm text-slate-700 mb-2">Customer Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-slate-600">Code:</span> <span className="font-mono">{selectedCustomer.customer_code}</span></div>
                  <div><span className="text-slate-600">GST:</span> <span className="font-mono">{selectedCustomer.gstin || 'N/A'}</span></div>
                  <div className="col-span-2"><span className="text-slate-600">Address:</span> {selectedCustomer.city}, {selectedCustomer.state}</div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl">
              <div>
                <FieldLabel label="Customer PO/WO Number" tooltip="Customer's purchase order or work order reference number." />
                <Input value={formData.customer_po_number} onChange={(e) => setFormData({ ...formData, customer_po_number: e.target.value })} placeholder="e.g., TAL-20-XARP-196" disabled={isReadOnly} />
              </div>
              <div>
                <FieldLabel label="Customer PO Date" tooltip="Date on customer's PO/WO document." />
                <Input type="date" value={formData.customer_po_date} onChange={(e) => setFormData({ ...formData, customer_po_date: e.target.value })} disabled={isReadOnly} />
              </div>
              <div>
                <FieldLabel label="Our WO Date *" tooltip="Date when we received/created this work order." />
                <Input type="date" value={formData.wo_date} onChange={(e) => setFormData({ ...formData, wo_date: e.target.value })} disabled={isReadOnly} />
              </div>
              <div>
                <FieldLabel label="Expected Delivery Date" tooltip="Target delivery date for this work order." />
                <Input type="date" value={formData.delivery_date} onChange={(e) => setFormData({ ...formData, delivery_date: e.target.value })} disabled={isReadOnly} />
              </div>
              <div>
                <FieldLabel label="Payment Terms" tooltip="Payment terms agreed with customer (e.g., 30 Days, 45 Days)." />
                <Input value={formData.payment_terms} onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })} placeholder="e.g., 45 Days" disabled={isReadOnly} />
              </div>
              <div>
                <FieldLabel label="Delivery Terms" tooltip="Delivery terms (e.g., EX-WORKS, FOB, CIF)." />
                <Input value={formData.delivery_terms} onChange={(e) => setFormData({ ...formData, delivery_terms: e.target.value })} placeholder="e.g., EX-WORKS" disabled={isReadOnly} />
              </div>
            </div>

            {/* LINE ITEMS TABLE */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-900">Line Items (Optional)</h3>
                {!isReadOnly && (
                  <Button type="button" onClick={addLineItem} size="sm" variant="outline">
                    <Plus size={14} className="mr-2" />
                    Add Item
                  </Button>
                )}
              </div>
              <div className="grid max-w-md grid-cols-1 gap-2">
                <FieldLabel label="GST Treatment" tooltip="Choose CGST+SGST for intra-state supplies or IGST for inter-state supplies." />
                <Select
                  value={formData.tax_treatment || 'intra_state'}
                  onValueChange={(value) => {
                    setFormData(prev => ({
                      ...prev,
                      tax_treatment: value,
                      line_items: prev.line_items.map(item => calculateLineItem({ ...item, tax_treatment: value }))
                    }))
                  }}
                  disabled={isReadOnly}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select GST treatment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="intra_state">CGST + SGST</SelectItem>
                    <SelectItem value="inter_state">IGST</SelectItem>
                    <SelectItem value="exempt">Exempt / No GST</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.line_items.length > 0 && (
                <div className="border rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="p-2 text-left">Sr</th>
                        <th className="p-2 text-left">Item Code</th>
                        <th className="p-2 text-left">Description</th>
                        <th className="p-2 text-left">Drawing</th>
                        <th className="p-2 text-left">HSN/SAC</th>
                        <th className="p-2 text-left">Qty</th>
                        <th className="p-2 text-left">Unit</th>
                        <th className="p-2 text-right">Rate (Rs.)</th>
                        <th className="p-2 text-right">Amount (Rs.)</th>
                        <th className="p-2 text-left">Schedule Date</th>
                        <th className="p-2 text-right">GST %</th>
                        <th className="p-2 text-right">GST Amt</th>
                        <th className="p-2 text-right">SGST</th>
                        <th className="p-2 text-right">CGST</th>
                        <th className="p-2 text-right">IGST</th>
                        <th className="p-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.line_items.map((item, index) => (
                        <tr key={index} className="border-t">
                          <td className="p-2 font-mono text-slate-600">{index + 1}</td>
                          <td className="p-2">
                            <textarea
                              className="w-48 min-h-[60px] p-2 text-sm border border-slate-400 rounded-md resize-y disabled:bg-slate-100 disabled:opacity-60"
                              value={item.item_code ?? ''}
                              onChange={(e) => updateLineItem(index, 'item_code', e.target.value)}
                              placeholder="Item code"
                              disabled={isReadOnly}
                              rows={2}
                            />
                          </td>
                          <td className="p-2">
                            <textarea
                              className="w-40 min-h-[60px] p-2 text-sm border border-slate-400 rounded-md resize-y disabled:bg-slate-100 disabled:opacity-60"
                              value={item.operation ?? ''}
                              onChange={(e) => updateLineItem(index, 'operation', e.target.value)}
                              placeholder="Description"
                              disabled={isReadOnly}
                              rows={2}
                            />
                          </td>
                          <td className="p-2">
                            <textarea
                              className="w-40 min-h-[60px] p-2 text-sm border border-slate-400 rounded-md resize-y disabled:bg-slate-100 disabled:opacity-60"
                              value={item.drawing || ''}
                              onChange={(e) => updateLineItem(index, 'drawing', e.target.value)}
                              placeholder="Drawing"
                              disabled={isReadOnly}
                              rows={2}
                            />
                          </td>
                          <td className="p-2">
                            {isReadOnly ? (
                              <Input className="w-28" value={item.hsn_sac ?? ''} disabled />
                            ) : (
                              <HsnInlineAutocomplete
                                value={item.hsn_sac ?? ''}
                                onSelect={(hsn) => {
                                  if (hsn) {
                                    updateLineItem(index, 'hsn_sac', hsn.hsn_code)
                                    updateLineItem(index, 'gst_rate', hsn.gst_rate)
                                  }
                                }}
                                className="w-28"
                              />
                            )}
                          </td>
                          <td className="p-2">
                            <Input className="w-20" type="number" step="1" value={item.qty ?? ''} onChange={(e) => updateLineItem(index, 'qty', e.target.value)} placeholder="0" disabled={isReadOnly} />
                          </td>
                          <td className="p-2">
                            <Input className="w-20" value={item.unit ?? ''} onChange={(e) => updateLineItem(index, 'unit', e.target.value)} placeholder="Nos" disabled={isReadOnly} />
                          </td>
                          <td className="p-2">
                            <Input className="w-24 text-right" type="number" step="1" value={item.rate_inr ?? ''} onChange={(e) => updateLineItem(index, 'rate_inr', e.target.value)} placeholder="0" disabled={isReadOnly} />
                          </td>
                          <td className="p-2 text-right font-mono text-sm font-semibold">{formatCurrency(item.amount_inr)}</td>
                          <td className="p-2">
                            <Input className="w-36" type="date" value={item.schedule_date ?? ''} onChange={(e) => updateLineItem(index, 'schedule_date', e.target.value)} disabled={isReadOnly} />
                          </td>
                          <td className="p-2">
                            <Input className="w-20 text-right" type="number" step="1" value={item.gst_rate ?? ''} onChange={(e) => updateLineItem(index, 'gst_rate', e.target.value)} placeholder="18" disabled={isReadOnly} />
                          </td>
                          <td className="p-2 text-right font-mono text-xs">{formatCurrency(item.gst_amount)}</td>
                          <td className="p-2 text-right font-mono text-xs">{formatCurrency(item.sgst_amount)}</td>
                          <td className="p-2 text-right font-mono text-xs">{formatCurrency(item.cgst_amount)}</td>
                          <td className="p-2 text-right font-mono text-xs">{formatCurrency(item.igst_amount)}</td>
                          <td className="p-2">
                            {!isReadOnly && (
                              <Button type="button" size="sm" variant="ghost" onClick={() => removeLineItem(index)}>
                                <Trash2 size={14} className="text-red-600" />
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 border-t-2">
                      <tr>
                        <td colSpan="8" className="p-2 text-right font-semibold">Totals:</td>
                        <td className="p-2 text-right font-mono font-bold">{formatCurrency(totals.basicAmount)}</td>
                        <td colSpan="2"></td>
                        <td className="p-2 text-right font-mono font-semibold">{formatCurrency(totals.totalGst)}</td>
                        <td className="p-2 text-right font-mono font-semibold">{formatCurrency(totals.totalSgst)}</td>
                        <td className="p-2 text-right font-mono font-semibold">{formatCurrency(totals.totalCgst)}</td>
                        <td className="p-2 text-right font-mono font-semibold">{formatCurrency(totals.totalIgst)}</td>
                        <td></td>
                      </tr>
                      <tr>
                        <td colSpan="8" className="p-2 text-right font-bold text-lg">Grand Total:</td>
                        <td colSpan="7" className="p-2 text-right font-mono font-bold text-lg text-blue-600">{formatCurrency(totals.grandTotal)}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Specifications */}
            <div>
              <FieldLabel label="Detailed Specifications" tooltip="Detailed technical specifications, dimensions, materials, etc." />
              <Textarea value={formData.specifications} onChange={(e) => setFormData({ ...formData, specifications: e.target.value })} placeholder="Enter detailed technical specifications..." rows={4} disabled={isReadOnly} />
            </div>

            {/* Terms & Conditions */}
            <div>
              <FieldLabel label={DOCUMENT_TERM_LABELS.work_order} tooltip="Standard commercial, execution, and delivery terms that will also print on the PDF." />
              <Textarea value={formData.terms_conditions} onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })} placeholder="Enter work order terms and conditions..." rows={4} disabled={isReadOnly} />
            </div>

            {/* Remarks */}
            <div>
              <FieldLabel label="Remarks / Additional Notes" tooltip="Any additional notes or special instructions." />
              <Textarea value={formData.remarks} onChange={(e) => setFormData({ ...formData, remarks: e.target.value })} placeholder="Additional notes..." rows={2} disabled={isReadOnly} />
            </div>

            {/* EXISTING DOCUMENTS (Only show in edit mode) */}
            {editingItem && (
              <div className="space-y-4 p-4 bg-white rounded-lg border border-slate-200">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">Existing Documents ({documents.length})</h3>
                </div>

                {documents.length > 0 ? (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
                        <div className="flex items-center gap-3 flex-1">
                          <FileText size={16} className="text-blue-600" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium truncate">{doc.file_name}</p>
                              <span className={`px-2 py-0.5 text-xs rounded ${getCategoryColor(doc.document_category)}`}>
                                {displayDocumentCategory(doc.document_category)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">
                              Uploaded by {doc.uploaded_by_name} on {formatDateDisplay(doc.uploaded_at)}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadExisting(doc.id, doc.file_name)}
                            title="Download"
                          >
                            <Download size={16} />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteExisting(doc.id, doc.uploaded_by_name)}
                            title="Delete"
                          >
                            <Trash2 size={16} className="text-red-600" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 text-center py-4">No documents uploaded yet</p>
                )}
              </div>
            )}

            {/* DOCUMENT UPLOAD SECTION */}
            <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <Upload size={16} />
                Upload Documents (Optional)
              </h3>
              <div className="max-w-md space-y-2">
                <Label className="text-xs text-slate-600 block">Upload Documents</Label>
                <label className="block">
                  <input
                    type="file"
                    onChange={(e) => handleDocumentSelect(e, 'Upload Documents')}
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                    className="hidden"
                    id="file-upload-documents"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full bg-slate-900 text-white hover:bg-slate-800"
                    onClick={() => document.getElementById('file-upload-documents')?.click()}
                  >
                    Choose Files
                  </Button>
                </label>
              </div>
              {uploadQueue.length > 0 && (
                <div className="mt-3">
                  <p className="text-sm font-semibold mb-2">Files to upload ({uploadQueue.length}):</p>
                  <div className="space-y-1">
                    {uploadQueue.map((upload, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-white p-2 rounded text-xs">
                        <span className="truncate flex-1">{upload.file.name} - {upload.category}</span>
                        <Button type="button" size="sm" variant="ghost" onClick={() => removeFromUploadQueue(idx)}>
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* INVOICES SECTION (Only in Edit Mode) */}
            {editingItem && viewMode && (
              <Card className="border-2 border-blue-200 bg-blue-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-blue-900">
                    <Receipt size={20} />
                    Customer Invoices for this Work Order
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">

                  {/* Invoicing Summary by Item */}
                  {invoicingSummary.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm text-slate-700 mb-2">Item-wise Invoicing Status:</h4>
                      <div className="bg-white rounded-lg overflow-hidden">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100">
                            <tr>
                              <th className="p-2 text-left">Item</th>
                              <th className="p-2 text-right">Total Qty</th>
                              <th className="p-2 text-right">Invoiced</th>
                              <th className="p-2 text-right">Remaining</th>
                              <th className="p-2 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {invoicingSummary.map((item, idx) => (
                              <tr key={idx} className="border-b">
                                <td className="p-2">{item.item_code}</td>
                                <td className="p-2 text-right">{parseFloat(item.total_qty).toFixed(2)} {item.unit}</td>
                                <td className="p-2 text-right">{parseFloat(item.invoiced_qty).toFixed(2)}</td>
                                <td className="p-2 text-right font-semibold">{parseFloat(item.remaining_qty).toFixed(2)}</td>
                                <td className="p-2 text-center">
                                  <span className={`px-2 py-1 rounded text-xs ${getInvoicingStatusColor(item.status)}`}>
                                    {item.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Invoices List */}
                  <div>
                    <h4 className="font-semibold text-sm text-slate-700 mb-2">Invoices Raised:</h4>
                    {invoices.length === 0 ? (
                      <div className="bg-white rounded-lg p-4 text-center text-sm text-slate-500">
                        No invoices raised yet for this work order
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {invoices.map((inv) => (
                          <div
                            key={inv.invoice_id}
                            className="bg-white rounded-lg p-3 border border-slate-200"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-mono font-semibold text-blue-600 text-sm">
                                    {inv.invoice_number}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded text-xs ${getInvoiceStatusColor(inv.status)}`}>
                                    {inv.status}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-600">
                                  <span className="mr-3">
                                    <strong>Date:</strong> {formatDateDisplay(inv.invoice_date)}
                                  </span>
                                  <span>
                                    <strong>Amount:</strong> {formatCurrency(inv.grand_total)}
                                  </span>
                                </div>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  // Store current location to return to after closing invoice
                                  sessionStorage.setItem('invoiceViewReturnTo', window.location.hash.replace('#', ''))

                                  // Navigate to invoice view
                                  window.location.hash = `invoices?view=${inv.invoice_id}`
                                }}
                              >
                                <Eye size={14} className="mr-1" />
                                View Invoice
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Stats */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blue-200">
                    <div className="text-sm">
                      <span className="text-slate-600">Total Invoiced:</span>
                      <span className="font-semibold ml-2">
                        {formatCurrency(invoices.reduce((sum, inv) => sum + parseFloat(inv.grand_total || 0), 0))}
                      </span>
                    </div>
                    <div className="text-sm text-right">
                      <span className="text-slate-600">Number of Invoices:</span>
                      <span className="font-semibold ml-2">{invoices.length}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            {/* VENDOR POs SECTION (Only in Edit Mode) */}
            {editingItem && viewMode && (
              <Card className="border-2 border-slate-300 bg-slate-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Package size={20} />
                    Vendor Purchase Orders raised for this Work Order
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {vendorPOs.length === 0 ? (
                    <div className="bg-white rounded-lg p-4 text-center text-sm text-slate-500">
                      No Vendor POs raised for this work order
                    </div>
                  ) : (
                    <div className="bg-white rounded-lg overflow-hidden border border-slate-200">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="p-3 text-left font-semibold text-slate-700">Vendor PO Number</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Total Qty Raised</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Total Qty Sent</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Total Qty Received</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Grand Total</th>
                            <th className="p-3 text-center font-semibold text-slate-700">Vendor Payment Status</th>
                            <th className="p-3 text-center font-semibold text-slate-700">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {vendorPOs.map((po, idx) => (
                            <tr key={po.id} className="border-b hover:bg-slate-50">
                              <td className="p-3 font-mono font-medium text-slate-900">{po.po_number}</td>
                              <td className="p-3 text-right">{parseFloat(po.total_qty_raised).toFixed(2)}</td>
                              <td className="p-3 text-right">{parseFloat(po.total_qty_sent).toFixed(2)}</td>
                              <td className="p-3 text-right">{parseFloat(po.total_qty_received).toFixed(2)}</td>
                              <td className="p-3 text-right font-medium">{formatCurrency(po.grand_total)}</td>
                              <td className="p-3 text-center">
                                <Badge variant="outline" className="bg-slate-100 text-slate-600">Pending</Badge>
                              </td>
                              <td className="p-3 text-center">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => window.open(`/#vendor-purchase-orders?view=${po.id}`, '_blank')}
                                  title="View PO"
                                >
                                  <ExternalLink size={14} className="text-blue-600" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Vendor PO Quick Stats */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-300">
                    <div className="text-sm">
                      <span className="text-slate-600">Total Amount:</span>
                      <span className="font-semibold ml-2">
                        {formatCurrency(vendorPOs.reduce((sum, po) => sum + parseFloat(po.grand_total || 0), 0))}
                      </span>
                    </div>
                    <div className="text-sm text-right">
                      <span className="text-slate-600">Number of POs:</span>
                      <span className="font-semibold ml-2">{vendorPOs.length}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            {/* SUPPLIER POs SECTION (Only in Edit/View Mode when WO exists) */}
            {editingItem && viewMode && (
              <Card className="border-2 border-emerald-200 bg-emerald-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-emerald-900">
                    <Package size={20} />
                    Supplier Purchase Orders raised for this Work Order / BOM
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {supplierPOs.length === 0 ? (
                    <div className="bg-white rounded-lg p-4 text-center text-sm text-slate-500">
                      No Supplier POs linked to this work order or its BOMs
                    </div>
                  ) : (
                    <div className="bg-white rounded-lg overflow-hidden border border-emerald-200">
                      <table className="w-full text-sm">
                        <thead className="bg-emerald-100">
                          <tr>
                            <th className="p-3 text-left font-semibold text-slate-700">Supplier PO Number</th>
                            <th className="p-3 text-left font-semibold text-slate-700">Supplier</th>
                            <th className="p-3 text-left font-semibold text-slate-700">Linked Through</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Qty Ordered</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Qty Received</th>
                            <th className="p-3 text-right font-semibold text-slate-700">Grand Total</th>
                            <th className="p-3 text-center font-semibold text-slate-700">Status</th>
                            <th className="p-3 text-center font-semibold text-slate-700">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {supplierPOs.map((po) => (
                            <tr key={po.id} className="border-b hover:bg-emerald-50/50">
                              <td className="p-3">
                                <div className="font-mono font-medium text-emerald-700">{po.po_number}</div>
                                <div className="text-xs text-slate-500">{formatDateDisplay(po.po_date)}</div>
                              </td>
                              <td className="p-3">{po.supplier_name}</td>
                              <td className="p-3">
                                <div className="space-y-1">
                                  {po.linked_directly_to_wo ? (
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Direct WO Link</Badge>
                                  ) : null}
                                  {po.linked_bom_numbers ? (
                                    <div className="text-xs text-slate-600">
                                      <span className="font-medium">BOM:</span> {po.linked_bom_numbers}
                                    </div>
                                  ) : null}
                                  {!po.linked_directly_to_wo && !po.linked_bom_numbers ? <span className="text-slate-400 text-xs">-</span> : null}
                                </div>
                              </td>
                              <td className="p-3 text-right">{parseFloat(po.total_qty_ordered || 0).toFixed(2)}</td>
                              <td className="p-3 text-right">{parseFloat(po.total_qty_received || 0).toFixed(2)}</td>
                              <td className="p-3 text-right font-medium">{formatCurrency(po.grand_total)}</td>
                              <td className="p-3 text-center">
                                <Badge variant="outline" className={
                                  po.doc_status === 2 || po.status === 'Cancelled'
                                    ? 'bg-red-100 text-red-700 border-red-200'
                                    : po.status === 'Fulfilled'
                                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                      : po.status === 'Partially Received'
                                        ? 'bg-amber-100 text-amber-700 border-amber-200'
                                        : po.doc_status === 1 || po.status === 'Posted'
                                          ? 'bg-blue-100 text-blue-700 border-blue-200'
                                          : 'bg-slate-100 text-slate-700 border-slate-200'
                                }>
                                  {po.status || 'Draft'}
                                </Badge>
                              </td>
                              <td className="p-3 text-center">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => window.open(`/#supplier-purchase-orders?view=${po.id}`, '_blank')}
                                  title="View Supplier PO"
                                >
                                  <ExternalLink size={14} className="text-blue-600" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-200">
                    <div className="text-sm">
                      <span className="text-slate-600">Total Amount:</span>
                      <span className="font-semibold ml-2">
                        {formatCurrency(supplierPOs.reduce((sum, po) => sum + parseFloat(po.grand_total || 0), 0))}
                      </span>
                    </div>
                    <div className="text-sm text-right">
                      <span className="text-slate-600">Number of Supplier POs:</span>
                      <span className="font-semibold ml-2">{supplierPOs.length}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            {editingItem && viewMode && (
              <Card className="overflow-hidden border-2 border-violet-200/70 bg-white shadow-[0_18px_50px_rgba(76,29,149,0.08)]">
                <CardHeader className="relative overflow-hidden border-b border-violet-100 bg-[radial-gradient(circle_at_top_left,_rgba(196,181,253,0.28),_transparent_34%),linear-gradient(135deg,_#fcfbff_0%,_#f5f3ff_48%,_#eef2ff_100%)] p-0 text-slate-900">
                  <div className="pointer-events-none absolute -right-10 top-0 h-28 w-28 rounded-full bg-violet-200/30 blur-2xl" />
                  <div className="pointer-events-none absolute left-0 top-0 h-24 w-24 rounded-full bg-emerald-200/30 blur-2xl" />
                  <div className="relative px-6 py-6">
                    <div className="max-w-3xl">
                      <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-violet-700 shadow-sm">
                        <Wallet size={13} />
                        Work Order Economics
                      </div>
                      <CardTitle className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
                        PnL Statement
                      </CardTitle>
                      <div className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                        A live profitability snapshot for this work order, designed to make revenue, cost pressure, and net result visible in one glance.
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 p-5">
                  <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/60 p-5">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700">
                        <TrendingUp size={14} />
                        Income
                      </div>
                      <div className="mt-4 rounded-2xl border border-emerald-200 bg-white px-4 py-4 shadow-sm">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">Work Order Amount</div>
                            <div className="mt-1 text-xs text-slate-500">Current WO grand total based on line items and GST</div>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-semibold text-emerald-700">{formatCurrency(totals.grandTotal)}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-orange-50 p-5">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-rose-700">
                        <TrendingDown size={14} />
                        Expenses
                      </div>
                      <div className="mt-4 space-y-3">
                        {expenseRows.map((row) => (
                          <div key={row.label} className="rounded-2xl border border-rose-100 bg-white px-4 py-3 shadow-sm">
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <div className="text-sm font-semibold text-slate-900">{row.label}</div>
                                <div className="mt-1 text-xs text-slate-500">{row.helper}</div>
                                {row.alerts?.length ? (
                                  <div className="mt-2 space-y-1">
                                    {row.alerts.map((alert, index) => (
                                      <div
                                        key={`${row.label}-alert-${index}`}
                                        className={`text-xs font-medium ${alert.tone === 'danger' ? 'text-rose-600' : 'text-amber-700'}`}
                                      >
                                        {alert.text}
                                      </div>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                              <div className="text-right text-lg font-semibold text-rose-700">{formatCurrency(row.value)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                    <div className="rounded-3xl border border-slate-200 bg-gradient-to-r from-white via-slate-50 to-slate-100 p-5">
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Revenue / Unit</div>
                          <div className="mt-2 text-xl font-semibold text-slate-900">{formatCurrency(revenuePerUnit)}</div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Expense / Unit</div>
                          <div className="mt-2 text-xl font-semibold text-slate-900">{formatCurrency(expensePerUnit)}</div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Profit / Unit</div>
                          <div className={`mt-2 text-xl font-semibold ${profitPerUnit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{formatCurrency(profitPerUnit)}</div>
                        </div>
                      </div>
                      <div className="mt-4 text-xs text-slate-500">
                        Unit economics use the current WO amount plus linked Vendor PO, Supplier PO, and active-production machine/labour costs. Labour hourly rate is derived from matched employee salary as Daily / 8 hours or Monthly / 26 days / 8 hours.
                      </div>
                    </div>

                    <div className={`rounded-3xl border p-5 shadow-sm ${netProfit >= 0 ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/80' : 'border-rose-200 bg-gradient-to-br from-rose-50 via-white to-orange-100/70'}`}>
                      <div className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Net Result</div>
                      <div className="mt-3 text-sm text-slate-600">Income minus expense for this work order</div>
                      <div className={`mt-5 text-4xl font-semibold ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {formatCurrency(netProfit)}
                      </div>
                      <div className="mt-3 inline-flex rounded-full px-3 py-1 text-sm font-medium shadow-sm">
                        <span className={netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                          {netProfit >= 0 ? 'Net Profit' : 'Net Loss'}
                        </span>
                      </div>
                      <div className="mt-5 space-y-2 text-sm">
                        <div className="flex items-center justify-between text-slate-600">
                          <span>Total Income</span>
                          <span className="font-semibold text-slate-900">{formatCurrency(totals.grandTotal)}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-600">
                          <span>Total Expense</span>
                          <span className="font-semibold text-slate-900">{formatCurrency(totalExpense)}</span>
                        </div>
                        <div className="border-t border-slate-200 pt-2 text-xs text-slate-500">
                          This section is designed to make WO-level profitability visible instantly during review.
                        </div>
                      </div>
                    </div>
                  </div>

                  {(hasProductionRiskAlerts || hasDataGapAlerts) ? (
                    <div className="space-y-3">
                      {hasProductionRiskAlerts ? (
                        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                          <div className="flex items-start gap-3">
                            <AlertTriangle size={16} className="mt-0.5 text-rose-600" />
                            <div>
                              <div className="font-medium">Production is still open or missing in places, so this PnL is not final yet.</div>
                              <div className="mt-1 space-y-1 text-xs text-rose-800">
                                {productionRiskAlerts.map((alert, index) => (
                                  <div key={`production-risk-${index}`}>{alert}</div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {hasDataGapAlerts ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                          <div className="flex items-start gap-3">
                            <AlertTriangle size={16} className="mt-0.5 text-amber-600" />
                            <div>
                              <div className="font-medium">Some costing master data is missing.</div>
                              <div className="mt-1 space-y-1 text-xs text-amber-800">
                                {dataGapAlerts.map((alert, index) => (
                                  <div key={`data-gap-${index}`}>{alert}</div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            )}

            {/* Status dropdown removed - Status is now shown in header and can only be changed via Finalize/Cancel buttons */}

            {/* Form Actions - Hide in view mode, show only for Draft in edit mode */}
            {!viewMode && formData.wo_status === 'Draft' && (
              <div className="flex gap-2 pt-4 border-t mt-4">
                <Button type="submit" disabled={loading || isReadOnly}>
                  {loading ? 'Saving...' : (editingItem ? 'Update' : 'Submit')}
                </Button>
                <Button type="button" variant="outline" onClick={handleCancel}>
                  {editingItem ? 'Close' : 'Cancel'}
                </Button>
              </div>
            )}
            {/* For view mode or non-Draft, just show Close button */}
            {(viewMode || (editingItem && formData.wo_status !== 'Draft')) && (
              <div className="flex gap-2 pt-4 border-t mt-4">
                <Button type="button" variant="outline" onClick={onClose}>
                  Close
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      <AuditTrailDialog
        open={showAuditModal}
        onOpenChange={setShowAuditModal}
        title={`Audit Trail - ${formData.wo_number}`}
        auditTrail={auditTrail}
      />
    </>
  )
}





