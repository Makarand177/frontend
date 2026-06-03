'use client'

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/components/auth/AuthContext'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, ArrowRightLeft, Banknote, CheckCircle2, History, PackagePlus, ReceiptIndianRupee, RefreshCw, Save, Search, Send, ShoppingCart, Trash2, Users } from 'lucide-react'
import MaterialAutocomplete from '@/components/bom/MaterialAutocomplete'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

const API = '/api/internal-procurement'

function formatCurrency(value) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value || 0))
}

function formatDate(value) {
    return formatDateDisplay(value)
}

function blankRequestItem() {
    return {
        department_id: '',
        material_id: null,
        item_name: '',
        item_description: '',
        hsn_code: '',
        unit: 'Nos',
        quantity_requested: '',
        estimated_rate: '',
        line_remarks: '',
        new_material: null
    }
}

function blankRequestForm() {
    return {
        id: null,
        request_date: todayDateInput(),
        title: '',
        purpose: '',
        needed_by_date: '',
        priority: 'Normal',
        items: [blankRequestItem()]
    }
}

function blankVendorForm() {
    return {
        id: null,
        vendor_name: '',
        contact_person: '',
        phone: '',
        email: '',
        gstin: '',
        address: '',
        payment_terms: '',
        credit_days: '',
        is_active: true
    }
}

function blankPoForm() {
    return {
        id: null,
        request_id: '',
        vendor_id: 'none',
        other_vendor_name: '',
        other_vendor_contact: '',
        other_vendor_phone: '',
        other_vendor_gstin: '',
        other_vendor_address: '',
        po_date: todayDateInput(),
        expected_delivery_date: '',
        payment_terms: '',
        terms_conditions: '',
        notes: '',
        items: []
    }
}

function blankInvoiceForm() {
    return {
        id: null,
        vendor_id: 'none',
        other_vendor_name: '',
        invoice_date: todayDateInput(),
        notes: '',
        po_ids: []
    }
}

function blankPaymentForm() {
    return {
        id: null,
        vendor_id: 'none',
        other_vendor_name: '',
        payment_date: todayDateInput(),
        payment_method: '',
        reference_number: '',
        total_amount: '',
        notes: ''
    }
}

function statusBadge(status) {
    const tone =
        status === 'Approved' || status === 'Fully Paid' || status === 'Closed' || status === 'Fully Procured' ? 'bg-emerald-100 text-emerald-700'
            : status === 'Awaiting Approval' || status === 'Partially Paid' || status === 'Partially Ordered' || status === 'Partially Procured' ? 'bg-amber-100 text-amber-700'
                : status === 'Rejected' || status === 'Cancelled' ? 'bg-rose-100 text-rose-700'
                    : status === 'Sent Back' ? 'bg-orange-100 text-orange-700'
                        : 'bg-slate-100 text-slate-700'
    return <Badge className={tone}>{status}</Badge>
}

function resolveCancelReason() {
    const response = window.prompt('Cancel reason')
    if (response === null) return null
    return response.trim() || 'Cancelled'
}

function sameOtherVendorName(left, right) {
    return String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase()
}

export default function InternalProcurementManager({ defaultSection = 'requests' }) {
    const { user, logout } = useAuth()
    const canApprove = user?.is_super_admin === true || user?.is_platform_superadmin === true
    const section = defaultSection === 'approvals' && !canApprove ? 'requests' : defaultSection

    const [loading, setLoading] = useState(false)
    const [notice, setNotice] = useState(null)
    const [bootstrap, setBootstrap] = useState({ departments: [], users: [], vendors: [] })

    const [requests, setRequests] = useState([])
    const [approvalQueue, setApprovalQueue] = useState([])
    const [vendors, setVendors] = useState([])
    const [purchaseOrders, setPurchaseOrders] = useState([])
    const [invoices, setInvoices] = useState([])
    const [payments, setPayments] = useState([])

    const [requestForm, setRequestForm] = useState(blankRequestForm())
    const [requestDetail, setRequestDetail] = useState(null)
    const [requestMode, setRequestMode] = useState('list')
    const [approvalTab, setApprovalTab] = useState('pending')

    const [vendorForm, setVendorForm] = useState(blankVendorForm())
    const [vendorMode, setVendorMode] = useState('list')

    const [poForm, setPoForm] = useState(blankPoForm())
    const [poLines, setPoLines] = useState([])
    const [poDetail, setPoDetail] = useState(null)
    const [poMode, setPoMode] = useState('list')

    const [invoiceForm, setInvoiceForm] = useState(blankInvoiceForm())
    const [availablePos, setAvailablePos] = useState([])
    const [invoicePoSearch, setInvoicePoSearch] = useState('')
    const [invoicePoDetails, setInvoicePoDetails] = useState([])
    const [invoiceDetail, setInvoiceDetail] = useState(null)
    const [invoiceMode, setInvoiceMode] = useState('list')

    const [paymentForm, setPaymentForm] = useState(blankPaymentForm())
    const [outstandingInvoices, setOutstandingInvoices] = useState([])
    const [paymentAllocations, setPaymentAllocations] = useState({})
    const [paymentDetail, setPaymentDetail] = useState(null)
    const [paymentMode, setPaymentMode] = useState('list')
    const [auditTrail, setAuditTrail] = useState([])
    const [auditTrailTitle, setAuditTrailTitle] = useState('Audit Trail')
    const [showAuditTrail, setShowAuditTrail] = useState(false)
    const [loadingAuditTrail, setLoadingAuditTrail] = useState(false)

    async function readApi(url, init) {
        const response = await fetch(url, init)
        let data = null

        try {
            data = await response.json()
        } catch (_error) {
            data = null
        }

        const errorMessage = data?.error || data?.message || `Request failed (${response.status})`
        const tokenExpired = response.status === 401 || /token expired|invalid token|session expired/i.test(errorMessage)

        if (tokenExpired) {
            setNotice({ type: 'error', message: 'Session expired. Please log in again.' })
            await logout()
            return { success: false, error: errorMessage, unauthorized: true, data: null }
        }

        if (!response.ok || !data?.success) {
            return { success: false, error: errorMessage, data: data?.data || null }
        }

        return data
    }

    async function loadBootstrap() {
        const data = await readApi(`${API}/bootstrap`)
        if (data.success) setBootstrap(data.data)
    }

    async function loadRequests() {
        const data = await readApi(`${API}/requests`)
        if (data.success) setRequests(data.data || [])
    }

    async function loadApprovalQueue() {
        if (!canApprove) return
        const data = await readApi(`${API}/approval-queue`)
        if (data.success) setApprovalQueue(data.data || [])
    }

    async function loadVendors() {
        const data = await readApi(`${API}/vendors`)
        if (data.success) {
            setVendors(data.data || [])
        }
    }

    async function loadPurchaseOrders() {
        const data = await readApi(`${API}/purchase-orders`)
        if (data.success) setPurchaseOrders(data.data || [])
    }

    async function loadInvoices() {
        const data = await readApi(`${API}/invoices`)
        if (data.success) setInvoices(data.data || [])
    }

    async function loadPayments() {
        const data = await readApi(`${API}/payments`)
        if (data.success) setPayments(data.data || [])
    }

    async function refreshAll() {
        setLoading(true)
        try {
            await Promise.all([
                loadBootstrap(),
                loadRequests(),
                loadApprovalQueue(),
                loadVendors(),
                loadPurchaseOrders(),
                loadInvoices(),
                loadPayments()
            ])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        refreshAll()
        // `refreshAll` intentionally runs once on mount for this workspace shell.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        setNotice(null)
        setRequestMode('list')
        setRequestDetail(null)
        setApprovalTab('pending')
        setVendorMode('list')
        setVendorForm(blankVendorForm())
        setPoMode('list')
        setPoDetail(null)
        setPoForm(blankPoForm())
        setPoLines([])
        setInvoiceMode('list')
        setInvoiceDetail(null)
        setInvoiceForm(blankInvoiceForm())
        setAvailablePos([])
        setInvoicePoSearch('')
        setInvoicePoDetails([])
        setPaymentMode('list')
        setPaymentDetail(null)
        setPaymentForm(blankPaymentForm())
        setOutstandingInvoices([])
        setPaymentAllocations({})
    }, [section])

    useEffect(() => {
        if (invoiceMode === 'new' || invoiceMode === 'edit') {
            loadInvoicePoDetails(invoiceForm.po_ids)
        }
        if (invoiceMode === 'new' || invoiceMode === 'edit') {
            return
        }
        if (invoiceMode === 'list') {
            setInvoicePoDetails([])
        }
        // invoice detail mode is loaded explicitly in openInvoice to avoid duplicate fetches.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [invoiceMode, invoiceForm.po_ids])

    const approvedRequests = useMemo(
        () => requests.filter((item) => item.status === 'Approved' && !['Fully Procured', 'Fully Ordered'].includes(item.procurement_status)),
        [requests]
    )
    const poSelectableRequests = useMemo(() => {
        if (!poForm.request_id) return approvedRequests
        const current = requests.find((item) => String(item.id) === String(poForm.request_id))
        if (!current) return approvedRequests
        return approvedRequests.some((item) => item.id === current.id) ? approvedRequests : [current, ...approvedRequests]
    }, [approvedRequests, poForm.request_id, requests])

    function setSuccess(message) {
        setNotice({ type: 'success', message })
    }

    function setError(error) {
        setNotice({ type: 'error', message: error?.message || error || 'Something went wrong.' })
    }

    async function openAuditTrail(tableName, recordId, title) {
        if (!recordId) return
        try {
            setLoadingAuditTrail(true)
            const data = await readApi(`/api/audit-log?table_name=${encodeURIComponent(tableName)}&record_id=${encodeURIComponent(recordId)}`)
            if (!data.success) {
                if (!data.unauthorized) setError(data.error || 'Failed to load audit trail.')
                return
            }
            setAuditTrail(data.data || [])
            setAuditTrailTitle(title || 'Audit Trail')
            setShowAuditTrail(true)
        } finally {
            setLoadingAuditTrail(false)
        }
    }

    function resetRequestEditor() {
        setRequestForm(blankRequestForm())
        setRequestMode('list')
        setRequestDetail(null)
    }

    function startNewRequest() {
        setRequestForm(blankRequestForm())
        setRequestDetail(null)
        setRequestMode('new')
    }

    function startNewVendor() {
        setVendorForm(blankVendorForm())
        setVendorMode('new')
    }

    function startNewPo() {
        setPoForm(blankPoForm())
        setPoLines([])
        setPoDetail(null)
        setPoMode('new')
    }

    function startNewInvoice() {
        setInvoiceForm(blankInvoiceForm())
        setAvailablePos([])
        setInvoicePoSearch('')
        setInvoicePoDetails([])
        setInvoiceDetail(null)
        setInvoiceMode('new')
    }

    function startNewPayment() {
        setPaymentForm(blankPaymentForm())
        setOutstandingInvoices([])
        setPaymentAllocations({})
        setPaymentDetail(null)
        setPaymentMode('new')
    }

    async function addInvoicePo(poId) {
        const po = availablePos.find((row) => Number(row.id) === Number(poId)) || invoiceSearchResults.find((row) => Number(row.id) === Number(poId))
        if (!po) return

        let nextForm = null
        setInvoiceForm((prev) => {
            if (prev.vendor_id === 'OTHER') {
                if (prev.other_vendor_name && !sameOtherVendorName(prev.other_vendor_name, po.other_vendor_name)) {
                    setError('This PO belongs to another Other Vendor and cannot be combined in the same invoice.')
                    nextForm = prev
                    return prev
                }

                nextForm = {
                    ...prev,
                    other_vendor_name: prev.other_vendor_name || po.other_vendor_name || '',
                    po_ids: prev.po_ids.includes(poId) ? prev.po_ids : [...prev.po_ids, poId]
                }
                return nextForm
            }

            nextForm = {
                ...prev,
                po_ids: prev.po_ids.includes(poId) ? prev.po_ids : [...prev.po_ids, poId]
            }
            return nextForm
        })

        if (nextForm) {
            await loadAvailablePos(nextForm, invoicePoSearch)
        }
    }

    async function removeInvoicePo(poId) {
        let nextForm = null
        setInvoiceForm((prev) => {
            const nextPoIds = prev.po_ids.filter((id) => id !== poId)
            nextForm = {
                ...prev,
                other_vendor_name: prev.vendor_id === 'OTHER' && nextPoIds.length === 0 ? '' : prev.other_vendor_name,
                po_ids: nextPoIds
            }
            return nextForm
        })
        if (nextForm) {
            await loadAvailablePos(nextForm, invoicePoSearch)
        }
    }

    function resetVendorEditor() {
        setVendorForm(blankVendorForm())
        setVendorMode('list')
    }

    function resetPoEditor() {
        setPoForm(blankPoForm())
        setPoLines([])
        setPoDetail(null)
        setPoMode('list')
    }

    function resetInvoiceEditor() {
        setInvoiceForm(blankInvoiceForm())
        setAvailablePos([])
        setInvoicePoSearch('')
        setInvoicePoDetails([])
        setInvoiceDetail(null)
        setInvoiceMode('list')
    }

    function resetPaymentEditor() {
        setPaymentForm(blankPaymentForm())
        setOutstandingInvoices([])
        setPaymentAllocations({})
        setPaymentDetail(null)
        setPaymentMode('list')
    }

    function updateRequestItem(index, patch) {
        setRequestForm((prev) => ({
            ...prev,
            items: prev.items.map((item, currentIndex) => currentIndex === index ? { ...item, ...patch } : item)
        }))
    }

    function removeRequestItem(index) {
        setRequestForm((prev) => {
            if (prev.items.length === 1) {
                return {
                    ...prev,
                    items: [blankRequestItem()]
                }
            }

            return {
                ...prev,
                items: prev.items.filter((_, currentIndex) => currentIndex !== index)
            }
        })
    }

    function getPoLinePendingLimit(line) {
        const pendingQty = Number(line.pending_qty || line.quantity || 0)
        return Number.isFinite(pendingQty) ? Math.max(0, pendingQty) : 0
    }

    function removePoLine(lineId) {
        setPoLines((prev) => prev.map((row) => row.id === lineId ? {
            ...row,
            selected: false,
            quantity: '',
            ui_error: ''
        } : row))
    }

    function updatePoLineQuantity(lineId, rawValue) {
        setPoLines((prev) => prev.map((row) => {
            if (row.id !== lineId) return row

            if (rawValue === '') {
                return {
                    ...row,
                    quantity: '',
                    ui_error: ''
                }
            }

            const limit = getPoLinePendingLimit(row)
            const nextValue = Number(rawValue)

            if (!Number.isFinite(nextValue)) {
                return {
                    ...row,
                    quantity: '',
                    ui_error: ''
                }
            }

            const clampedValue = Math.max(0, Math.min(nextValue, limit))
            let ui_error = ''

            if (limit <= 0) {
                ui_error = `${row.item_name} is already fully ordered, so it cannot be added again.`
            } else if (nextValue > limit) {
                ui_error = `${row.item_name} pending quantity is only ${limit} ${row.unit || 'Nos'}, so the entered quantity was reset to ${limit}.`
            }

            return {
                ...row,
                selected: true,
                quantity: String(clampedValue),
                ui_error
            }
        }))
    }

    async function openRequest(id, mode = 'view') {
        const data = await readApi(`${API}/requests/${id}`)
        if (!data.success) {
            if (!data.unauthorized) setError(data.error || 'Failed to load request.')
            return
        }
        setRequestDetail(data.data)
        setRequestMode(mode)
        if (mode !== 'view') {
            setRequestForm({
                id: data.data.id,
                request_date: toDateInputValue(data.data.request_date),
                title: data.data.title || '',
                purpose: data.data.purpose || '',
                needed_by_date: toDateInputValue(data.data.needed_by_date),
                priority: data.data.priority || 'Normal',
                items: (data.data.lines || []).map((line) => ({
                    department_id: line.department_id ? String(line.department_id) : '',
                    material_id: line.material_id,
                    item_name: line.item_name || '',
                    item_description: line.item_description || '',
                    hsn_code: line.hsn_code || '',
                    unit: line.unit || 'Nos',
                    quantity_requested: String(line.quantity_requested || ''),
                    estimated_rate: String(line.estimated_rate || ''),
                    line_remarks: line.line_remarks || '',
                    new_material: null
                }))
            })
        }
    }

    async function saveRequest(asSend = false) {
        try {
            const payload = {
                ...requestForm,
                items: requestForm.items.filter((item) => item.item_name && item.quantity_requested)
            }
            if (!payload.items.length) throw new Error('Add at least one valid RR line item.')
            const response = await fetch(
                requestForm.id ? `${API}/requests/${requestForm.id}` : `${API}/requests`,
                {
                    method: requestForm.id ? 'PUT' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                }
            )
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save RR.')

            if (asSend) {
                const sendResponse = await fetch(`${API}/requests/${data.data.id}/send-for-approval`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({})
                })
                const sendData = await sendResponse.json()
                if (!sendData.success) throw new Error(sendData.error || 'Failed to send RR for approval.')
                setSuccess(sendData.message)
            } else {
                setSuccess(data.message)
            }
            await loadRequests()
            await loadApprovalQueue()
            resetRequestEditor()
        } catch (error) {
            setError(error)
        }
    }

    async function runApprovalAction(action, id, needsNote = false) {
        try {
            const note = needsNote ? window.prompt('Enter remarks') : ''
            if (needsNote && !note) return
            const response = await fetch(`${API}/requests/${id}/${action}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ note })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Approval action failed.')
            setRequestDetail(data.data)
            setSuccess(data.message)
            await loadRequests()
            await loadApprovalQueue()
        } catch (error) {
            setError(error)
        }
    }

    async function closeRequest(id) {
        try {
            const close_note = window.prompt('Close note (optional)') || ''
            const response = await fetch(`${API}/requests/${id}/close`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ close_note })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to close RR.')
            setRequestDetail(data.data)
            setSuccess(data.message)
            await loadRequests()
        } catch (error) {
            setError(error)
        }
    }

    async function uploadLineFiles(itemId, files) {
        if (!files?.length) return
        try {
            const formData = new FormData()
            Array.from(files).forEach((file) => formData.append('files', file))
            const response = await fetch(`${API}/request-items/${itemId}/files`, {
                method: 'POST',
                body: formData
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to upload files.')
            setSuccess(data.message)
            if (requestDetail?.id) {
                await openRequest(requestDetail.id, 'view')
            }
        } catch (error) {
            setError(error)
        }
    }

    async function saveVendor() {
        try {
            const response = await fetch(vendorForm.id ? `${API}/vendors/${vendorForm.id}` : `${API}/vendors`, {
                method: vendorForm.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(vendorForm)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save RR vendor.')
            setSuccess(data.message)
            await loadVendors()
            await loadBootstrap()
            resetVendorEditor()
        } catch (error) {
            setError(error)
        }
    }

    function editVendor(vendor) {
        setVendorForm({
            ...vendor,
            credit_days: String(vendor.credit_days || ''),
            is_active: vendor.is_active !== false
        })
        setVendorMode('edit')
    }

    async function loadPoLines(requestId) {
        if (!requestId) {
            setPoLines([])
            return
        }
        const data = await readApi(`${API}/requests/${requestId}/po-ready-lines`)
        if (!data.success) {
            setPoLines([])
            if (!data.unauthorized) setError(data.error || 'Failed to load RR lines for PO.')
            return
        }
        setPoLines((data.data || []).filter((line) => Number(line.pending_qty || 0) > 0).map((line) => ({
            ...line,
            selected: true,
            quantity: String(line.pending_qty),
            rate: '',
            gst_percent: '18',
            ui_error: ''
        })))
    }

    async function openPurchaseOrder(id, mode = 'view') {
        const data = await readApi(`${API}/purchase-orders/${id}`)
        if (!data.success) {
            if (!data.unauthorized) setError(data.error || 'Failed to load RR PO.')
            return
        }
        setPoDetail(data.data)
        setPoMode(mode)
        if (mode !== 'view') {
            setPoForm({
                id: data.data.id,
                request_id: data.data.request_id ? String(data.data.request_id) : '',
                vendor_id: data.data.vendor_id ? String(data.data.vendor_id) : (data.data.other_vendor_name ? 'OTHER' : 'none'),
                other_vendor_name: data.data.other_vendor_name || '',
                other_vendor_contact: data.data.other_vendor_contact || '',
                other_vendor_phone: data.data.other_vendor_phone || '',
                other_vendor_gstin: data.data.other_vendor_gstin || '',
                other_vendor_address: data.data.other_vendor_address || '',
                po_date: toDateInputValue(data.data.po_date),
                expected_delivery_date: toDateInputValue(data.data.expected_delivery_date),
                payment_terms: data.data.payment_terms || '',
                terms_conditions: data.data.terms_conditions || '',
                notes: data.data.notes || '',
                items: []
            })
            setPoLines((data.data.items || []).map((line) => ({
                ...line,
                request_item_id: Number(line.request_item_id || line.id),
                selected: true,
                quantity: String(line.quantity || ''),
                rate: String(line.rate || ''),
                gst_percent: String(line.gst_percent || 18),
                pending_qty: Number(line.quantity || 0),
                ui_error: ''
            })))
        }
    }

    async function savePurchaseOrder() {
        try {
            const payload = {
                ...poForm,
                vendor_id: poForm.vendor_id === 'OTHER' || poForm.vendor_id === 'none' ? '' : poForm.vendor_id,
                other_vendor_name: isOtherPoVendor ? poForm.other_vendor_name : '',
                other_vendor_contact: isOtherPoVendor ? poForm.other_vendor_contact : '',
                other_vendor_phone: isOtherPoVendor ? poForm.other_vendor_phone : '',
                other_vendor_gstin: isOtherPoVendor ? poForm.other_vendor_gstin : '',
                other_vendor_address: isOtherPoVendor ? poForm.other_vendor_address : '',
                items: poLines.filter((line) => line.selected && Number(line.quantity) > 0).map((line) => ({
                    request_item_id: Number(line.request_item_id || line.id),
                    quantity: Number(line.quantity),
                    rate: Number(line.rate || 0),
                    gst_percent: Number(line.gst_percent || 18),
                    unit: line.unit || 'Nos'
                }))
            }
            if (!payload.request_id) throw new Error('Select approved RR first.')
            if (poForm.vendor_id === 'none') throw new Error('Select RR vendor or choose Other.')
            if (isOtherPoVendor && !poForm.other_vendor_name.trim()) throw new Error('Enter Other Vendor Name.')
            if (!payload.items.length) throw new Error('Select at least one RR line for PO.')
            const invalidRateLine = payload.items.find((line) => Number(line.rate) <= 0)
            if (invalidRateLine) throw new Error('Enter rate greater than zero for every selected PO line before saving.')
            const response = await fetch(poForm.id ? `${API}/purchase-orders/${poForm.id}` : `${API}/purchase-orders`, {
                method: poForm.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save RR PO.')
            setSuccess(data.message)
            await Promise.all([loadPurchaseOrders(), loadRequests()])
            resetPoEditor()
        } catch (error) {
            setError(error)
        }
    }

    async function poAction(id, action) {
        try {
            if (action === 'post') {
                const detail = poDetail?.id === id ? poDetail : purchaseOrders.find((row) => row.id === id)
                if (detail && !detail.vendor_id && !detail.other_vendor_name) {
                    throw new Error('Select an RR Vendor before posting this RR PO.')
                }
                if ((poDetail?.id === id ? poDetail.items || [] : []).some((item) => Number(item.rate || 0) <= 0)) {
                    throw new Error('Rate must be greater than zero for every PO line before posting.')
                }
                const confirmed = await confirm({
                    title: 'Post RR Purchase Order?',
                    message: 'You are about to finalize and post this RR Purchase Order. After posting, it should be treated as finalized. Do you want to continue?',
                    confirmText: 'Post',
                    cancelText: 'Cancel'
                })
                if (!confirmed) return
            }
            let body = {}
            if (action === 'cancel') {
                const cancel_reason = resolveCancelReason()
                if (cancel_reason === null) return
                body = { cancel_reason }
            }
            const response = await fetch(`${API}/purchase-orders/${id}/${action}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || `Failed to ${action} RR PO.`)
            setSuccess(data.message)
            await Promise.all([loadPurchaseOrders(), loadRequests()])
            if (poDetail?.id === id) {
                await openPurchaseOrder(id, 'view')
            }
        } catch (error) {
            setError(error)
        }
    }

    async function loadAvailablePos(nextInvoiceForm = invoiceForm, searchText = invoicePoSearch) {
        const params = new URLSearchParams()
        if (nextInvoiceForm.vendor_id && nextInvoiceForm.vendor_id !== 'none' && nextInvoiceForm.vendor_id !== 'OTHER') {
            params.set('vendor_id', nextInvoiceForm.vendor_id)
        }
        if (nextInvoiceForm.vendor_id === 'OTHER') {
            params.set('include_other_pool', '1')
            if (nextInvoiceForm.other_vendor_name) {
                params.set('other_vendor_name', nextInvoiceForm.other_vendor_name)
            }
        }
        if (searchText?.trim()) {
            params.set('search', searchText.trim())
        }
        if (![...params.keys()].length) {
            setAvailablePos([])
            return
        }
        const data = await readApi(`${API}/purchase-orders/available-for-invoice/list?${params.toString()}`)
        if (!data.success) {
            setAvailablePos([])
            if (!data.unauthorized) setError(data.error || 'Failed to load RR POs.')
            return
        }
        setAvailablePos(data.data || [])
    }

    async function loadInvoicePoDetails(poIds) {
        const normalizedIds = Array.isArray(poIds) ? poIds.map(Number).filter(Boolean) : []
        if (!normalizedIds.length) {
            setInvoicePoDetails([])
            return
        }

        const responses = await Promise.all(
            normalizedIds.map((poId) => readApi(`${API}/purchase-orders/${poId}`))
        )

        const firstError = responses.find((response) => !response.success && !response.unauthorized)
        if (firstError) {
            setInvoicePoDetails([])
            setError(firstError.error || 'Failed to load selected RR PO details.')
            return
        }

        const detailMap = new Map(
            responses
                .filter((response) => response.success && response.data)
                .map((response) => [Number(response.data.id), response.data])
        )

        setInvoicePoDetails(
            normalizedIds
                .map((poId) => detailMap.get(poId))
                .filter(Boolean)
        )
    }

    async function openInvoice(id, mode = 'view') {
        const data = await readApi(`${API}/invoices/${id}`)
        if (!data.success) {
            if (!data.unauthorized) setError(data.error || 'Failed to load RR invoice.')
            return
        }
        setInvoiceDetail(data.data)
        setInvoicePoSearch('')
        setInvoiceMode(mode)
        await loadInvoicePoDetails((data.data.purchase_orders || []).map((po) => Number(po.po_id || po.id)).filter(Boolean))
        if (mode !== 'view') {
            const nextForm = {
                id: data.data.id,
                vendor_id: data.data.vendor_id ? String(data.data.vendor_id) : (data.data.other_vendor_name ? 'OTHER' : 'none'),
                other_vendor_name: data.data.other_vendor_name || '',
                invoice_date: toDateInputValue(data.data.invoice_date),
                notes: data.data.notes || '',
                po_ids: (data.data.purchase_orders || []).map((po) => po.po_id)
            }
            setInvoiceForm(nextForm)
            await loadAvailablePos(nextForm)
        }
    }

    async function saveInvoice() {
        try {
            if (invoiceForm.vendor_id === 'none') throw new Error('Select RR vendor or choose Other.')
            if (isOtherInvoiceVendor && !invoiceForm.other_vendor_name.trim()) throw new Error('Enter Other Vendor Name.')
            const payload = {
                ...invoiceForm,
                vendor_id: invoiceForm.vendor_id === 'OTHER' || invoiceForm.vendor_id === 'none' ? '' : invoiceForm.vendor_id,
                other_vendor_name: isOtherInvoiceVendor ? invoiceForm.other_vendor_name : '',
                po_ids: invoiceForm.po_ids
            }
            const response = await fetch(invoiceForm.id ? `${API}/invoices/${invoiceForm.id}` : `${API}/invoices`, {
                method: invoiceForm.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save RR Invoice.')
            setSuccess(data.message)
            await Promise.all([loadInvoices(), loadPurchaseOrders(), loadRequests()])
            resetInvoiceEditor()
        } catch (error) {
            setError(error)
        }
    }

    async function invoiceAction(id, action) {
        try {
            let body = {}
            if (action === 'post') {
                const confirmed = await confirm({
                    title: 'Post RR Invoice?',
                    message: 'You are about to finalize and post this RR Invoice. After posting, it should be treated as finalized. Do you want to continue?',
                    confirmText: 'Post',
                    cancelText: 'Cancel'
                })
                if (!confirmed) return
            }
            if (action === 'cancel') {
                const cancel_reason = resolveCancelReason()
                if (cancel_reason === null) return
                body = { cancel_reason }
            }
            const response = await fetch(`${API}/invoices/${id}/${action}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || `Failed to ${action} invoice.`)
            setSuccess(data.message)
            await Promise.all([loadInvoices(), loadPurchaseOrders(), loadRequests()])
            if (invoiceDetail?.id === id) {
                await openInvoice(id, 'view')
            }
        } catch (error) {
            setError(error)
        }
    }

    async function openPayment(id) {
        const data = await readApi(`${API}/payments/${id}`)
        if (!data.success) {
            if (!data.unauthorized) setError(data.error || 'Failed to load RR payment.')
            return
        }
        setPaymentDetail(data.data)
        setPaymentMode('view')
    }

    async function loadOutstandingInvoices(nextForm = paymentForm) {
        const params = new URLSearchParams()
        if (nextForm.vendor_id && nextForm.vendor_id !== 'none' && nextForm.vendor_id !== 'OTHER') {
            params.set('vendor_id', nextForm.vendor_id)
        }
        if (nextForm.vendor_id === 'OTHER' && nextForm.other_vendor_name) {
            params.set('other_vendor_name', nextForm.other_vendor_name)
        }
        if (![...params.keys()].length) {
            setOutstandingInvoices([])
            return
        }
        const data = await readApi(`${API}/invoices/outstanding/list?${params.toString()}`)
        if (!data.success) {
            setOutstandingInvoices([])
            if (!data.unauthorized) setError(data.error || 'Failed to load outstanding invoices.')
            return
        }
        setOutstandingInvoices(data.data || [])
    }

    async function savePayment() {
        try {
            if (paymentForm.vendor_id === 'none') throw new Error('Select RR vendor or choose Other.')
            if (isOtherPaymentVendor && !paymentForm.other_vendor_name.trim()) throw new Error('Enter Other Vendor Name.')
            const allocations = Object.entries(paymentAllocations)
                .filter(([, amount]) => Number(amount) > 0)
                .map(([invoice_id, amount_allocated]) => ({ invoice_id: Number(invoice_id), amount_allocated: Number(amount_allocated) }))

            const response = await fetch(`${API}/payments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...paymentForm,
                    vendor_id: paymentForm.vendor_id === 'OTHER' || paymentForm.vendor_id === 'none' ? '' : paymentForm.vendor_id,
                    other_vendor_name: isOtherPaymentVendor ? paymentForm.other_vendor_name : '',
                    total_amount: Number(paymentForm.total_amount || 0),
                    allocations
                })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save RR payment.')
            setSuccess(data.message)
            await Promise.all([loadPayments(), loadInvoices(), loadPurchaseOrders(), loadRequests()])
            resetPaymentEditor()
        } catch (error) {
            setError(error)
        }
    }

    async function cancelPayment(id) {
        try {
            const cancel_reason = resolveCancelReason()
            if (cancel_reason === null) return
            const response = await fetch(`${API}/payments/${id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to cancel payment.')
            setSuccess(data.message)
            await Promise.all([loadPayments(), loadInvoices(), loadPurchaseOrders(), loadRequests()])
            if (paymentDetail?.id === id) {
                await openPayment(id)
            }
        } catch (error) {
            setError(error)
        }
    }

    const selectedPoTotal = useMemo(
        () => invoicePoDetails.reduce((sum, po) => sum + Number(po.grand_total || 0), 0),
        [invoicePoDetails]
    )
    const invoiceLineItems = useMemo(
        () => invoicePoDetails.flatMap((po) => (po.items || []).map((item) => ({
            ...item,
            po_number: po.po_number,
            request_number: po.request_number,
            vendor_name: po.vendor_name
        }))),
        [invoicePoDetails]
    )
    const invoiceSearchResults = useMemo(
        () => availablePos.filter((po) => !invoiceForm.po_ids.includes(Number(po.id))),
        [availablePos, invoiceForm.po_ids]
    )

    const totalPayment = Number(paymentForm.total_amount || 0)
    const totalAllocated = Object.values(paymentAllocations).reduce((sum, amount) => sum + Number(amount || 0), 0)
    const paymentRemaining = Number((totalPayment - totalAllocated).toFixed(2))
    const selectedRequestMissingProofs = (requestDetail?.lines || []).filter((line) => (line.files || []).length === 0)
    const approvedApprovalRows = useMemo(
        () => requests.filter((row) => ['Approved', 'Closed'].includes(row.status)),
        [requests]
    )
    const isOtherPoVendor = poForm.vendor_id === 'OTHER'
    const isOtherInvoiceVendor = invoiceForm.vendor_id === 'OTHER'
    const isOtherPaymentVendor = paymentForm.vendor_id === 'OTHER'
    const selectedPoLines = poLines.filter((line) => line.selected && Number(line.quantity) > 0)
    const hasSelectedPoLineMissingRate = selectedPoLines.some((line) => Number(line.rate || 0) <= 0)
    const hasValidPoVendor = poForm.vendor_id !== 'none' && (!isOtherPoVendor || Boolean(poForm.other_vendor_name.trim()))
    const canSavePo = Boolean(poForm.request_id) && hasValidPoVendor && selectedPoLines.length > 0 && !hasSelectedPoLineMissingRate
    const canSendRequestFromView = requestDetail && ['Draft', 'Sent Back'].includes(requestDetail.status)
    const sectionMeta = {
        requests: {
            title: 'Requisition Requests',
            description: 'Raise internal material and consumable requests, then track their approval, procurement, payment, and closure.'
        },
        approvals: {
            title: 'RR Approval Queue',
            description: 'Review pending approvals and revisit approved requisition requests from one Super Admin queue.'
        },
        vendors: {
            title: 'RR Vendors',
            description: 'Manage vendors used for internal procurement, including repeat petty and operational suppliers.'
        },
        pos: {
            title: 'RR Purchase Orders',
            description: 'Create purchase orders from approved requisition lines using RR vendors or the Others flow.'
        },
        invoices: {
            title: 'RR Invoices',
            description: 'Create and post RR invoices against posted RR purchase orders.'
        },
        payments: {
            title: 'RR Payments',
            description: 'Record outward payments against RR invoices with mandatory full allocation before save.'
        }
    }[section]

    const sectionAction = (() => {
        switch (section) {
            case 'requests':
                return requestMode === 'list'
                    ? <Button onClick={startNewRequest} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><PackagePlus size={16} className="mr-2" /> New RR</Button>
                    : <Button onClick={resetRequestEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
            case 'vendors':
                return vendorMode === 'list'
                    ? <Button onClick={startNewVendor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Users size={16} className="mr-2" /> Add Vendor</Button>
                    : <Button onClick={resetVendorEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
            case 'pos':
                return poMode === 'list'
                    ? <Button onClick={startNewPo} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ShoppingCart size={16} className="mr-2" /> Create RR PO</Button>
                    : <Button onClick={resetPoEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
            case 'invoices':
                return invoiceMode === 'list'
                    ? <Button onClick={startNewInvoice} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ReceiptIndianRupee size={16} className="mr-2" /> Create RR Invoice</Button>
                    : <Button onClick={resetInvoiceEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
            case 'payments':
                return paymentMode === 'list'
                    ? <Button onClick={startNewPayment} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Banknote size={16} className="mr-2" /> Record RR Payment</Button>
                    : <Button onClick={resetPaymentEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back to List</Button>
            default:
                return null
        }
    })()

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-900">{sectionMeta?.title || 'Internal Procurement'}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{sectionMeta?.description || 'Manage internal procurement workflow.'}</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={refreshAll} disabled={loading}>
                        <RefreshCw size={16} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    {sectionAction}
                </div>
                </div>
            </div>

            {notice ? <div className={`text-sm font-medium ${notice.type === 'error' ? 'text-rose-600' : 'text-emerald-600'}`}>{notice.message}</div> : null}

            {section === 'requests' ? (
                    <div className="mx-auto w-full max-w-[1400px] space-y-6">
                        {requestMode === 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>{canApprove ? 'RR List' : 'My RR List'}</CardTitle></CardHeader>
                            <CardContent className="pt-0">
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>RR No</TableHead><TableHead>Status</TableHead><TableHead>Procurement</TableHead><TableHead>Finance</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {requests.length ? requests.map((row) => (
                                            <TableRow key={row.id}>
                                                <TableCell><div className="font-semibold text-slate-900">{row.request_number}</div><div className="text-xs text-slate-500">{row.title || row.purpose || '-'}</div></TableCell>
                                                <TableCell>{statusBadge(row.status)}</TableCell>
                                                <TableCell>{statusBadge(row.procurement_status)}</TableCell>
                                                <TableCell>{statusBadge(row.finance_status)}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button size="sm" variant="outline" onClick={() => openRequest(row.id, 'view')}>View</Button>
                                                    {['Draft', 'Sent Back'].includes(row.status) ? <Button size="sm" onClick={() => openRequest(row.id, 'edit')}>Edit</Button> : null}
                                                </TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={5} className="py-10 text-center text-slate-500">No requisition requests yet.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                        ) : null}

                        {requestMode !== 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>{requestMode === 'edit' ? 'Edit RR' : requestMode === 'view' ? 'RR Detail' : 'Create RR'}</CardTitle></CardHeader>
                            <CardContent className="space-y-6">
                                {requestMode === 'view' && requestDetail ? (
                                    <div className="space-y-4">
                                        <div className="grid gap-3 md:grid-cols-4">
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">RR Number</div><div className="text-lg font-semibold text-slate-900">{requestDetail.request_number}</div></div>
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Status</div><div className="mt-1">{statusBadge(requestDetail.status)}</div></div>
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Procurement</div><div className="mt-1">{statusBadge(requestDetail.procurement_status)}</div></div>
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Finance</div><div className="mt-1">{statusBadge(requestDetail.finance_status)}</div></div>
                                        </div>
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <div><Label>Title</Label><div className="mt-1 text-sm text-slate-700">{requestDetail.title || '-'}</div></div>
                                            <div><Label>Requester</Label><div className="mt-1 text-sm text-slate-700">{requestDetail.requester_display || '-'}</div></div>
                                            <div className="md:col-span-2"><Label>Purpose</Label><div className="mt-1 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">{requestDetail.purpose || '-'}</div></div>
                                        </div>
                                        <div className="space-y-3">
                                            {(requestDetail.lines || []).map((line) => (
                                                <div key={line.id} className="rounded-2xl border border-slate-200 p-4">
                                                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                                                        <div>
                                                            <div className="font-semibold text-slate-900">{line.item_name}</div>
                                                            <div className="text-xs text-slate-500">{line.department_name || 'No department'} - Qty {line.quantity_requested} {line.unit}</div>
                                                        </div>
                                                        <div className="text-xs text-slate-500">Ordered {line.ordered_qty} / {line.quantity_requested}</div>
                                                    </div>
                                                    <div className="mt-3 text-sm text-slate-600">{line.item_description || line.line_remarks || 'No line note.'}</div>
                                                    <div className="mt-3 flex flex-wrap gap-2">
                                                        {(line.files || []).map((file) => (
                                                            <button
                                                                key={file.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    openProtectedFile('internal-procurement-files', file.id).catch((error) => {
                                                                        toast.error(`Unable to open proof file: ${error.message}`)
                                                                    })
                                                                }}
                                                                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-blue-700"
                                                            >
                                                                {file.original_name || 'Proof file'}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <div className="mt-3">
                                                        <Input type="file" multiple onChange={(event) => uploadLineFiles(line.id, event.target.files)} />
                                                        <div className="mt-2 text-xs text-slate-500">
                                                            Upload multiple bill photos, actual item images, or supporting proofs for this line item.
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        {requestDetail.finance_status === 'Fully Paid' && selectedRequestMissingProofs.length ? (
                                            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                                Finance is fully paid, but {selectedRequestMissingProofs.length} line item(s) still have no proof attachment. You can still close manually later, but this is a useful audit check before closure.
                                            </div>
                                        ) : null}
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                variant="outline"
                                                className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                                onClick={() => openAuditTrail('rr_requests', requestDetail.id, `Audit Trail - ${requestDetail.request_number}`)}
                                                disabled={loadingAuditTrail}
                                            >
                                                <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                                            </Button>
                                            {['Draft', 'Sent Back'].includes(requestDetail.status) ? <Button onClick={() => openRequest(requestDetail.id, 'edit')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Save size={16} className="mr-2" /> Edit</Button> : null}
                                            {canSendRequestFromView ? <Button variant="outline" onClick={async () => {
                                                try {
                                                    const response = await fetch(`${API}/requests/${requestDetail.id}/send-for-approval`, {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({})
                                                    })
                                                    const data = await response.json()
                                                    if (!data.success) throw new Error(data.error || 'Failed to send RR for approval.')
                                                    setRequestDetail(data.data)
                                                    setSuccess(data.message)
                                                    await Promise.all([loadRequests(), loadApprovalQueue()])
                                                } catch (error) {
                                                    setError(error)
                                                }
                                            }}><Send size={16} className="mr-2" /> Send For Approval</Button> : null}
                                            {requestDetail.status === 'Approved' && requestDetail.finance_status === 'Fully Paid' ? <Button variant="outline" onClick={() => closeRequest(requestDetail.id)}><CheckCircle2 size={16} className="mr-2" /> Close RR</Button> : null}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="grid gap-4 md:grid-cols-2">
                                            <div><Label>Request Date</Label><Input type="date" value={requestForm.request_date} onChange={(event) => setRequestForm((prev) => ({ ...prev, request_date: event.target.value }))} className="mt-1" /></div>
                                            <div><Label>Priority</Label><Select value={requestForm.priority} onValueChange={(value) => setRequestForm((prev) => ({ ...prev, priority: value }))}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Low">Low</SelectItem><SelectItem value="Normal">Normal</SelectItem><SelectItem value="Urgent">Urgent</SelectItem><SelectItem value="Critical">Critical</SelectItem></SelectContent></Select></div>
                                            <div><Label>Title</Label><Input value={requestForm.title} onChange={(event) => setRequestForm((prev) => ({ ...prev, title: event.target.value }))} className="mt-1" /></div>
                                            <div><Label>Needed By</Label><Input type="date" value={requestForm.needed_by_date} onChange={(event) => setRequestForm((prev) => ({ ...prev, needed_by_date: event.target.value }))} className="mt-1" /></div>
                                            <div className="md:col-span-2"><Label>Purpose</Label><Textarea value={requestForm.purpose} onChange={(event) => setRequestForm((prev) => ({ ...prev, purpose: event.target.value }))} className="mt-1 min-h-[88px]" /></div>
                                        </div>
                                    <div className="rounded-2xl border border-slate-200">
                                        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                                            <div className="text-sm font-semibold text-slate-900">Line Items</div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setRequestForm((prev) => ({ ...prev, items: [...prev.items, blankRequestItem()] }))}
                                            >
                                                <PackagePlus size={14} className="mr-1" /> Add Item
                                            </Button>
                                        </div>
                                        <div className="w-full overflow-hidden">
                                            <table className="w-full table-fixed text-sm">
                                                <thead className="bg-slate-50 border-b border-slate-200">
                                                    <tr>
                                                        <th className="w-12 p-3 text-left font-medium text-slate-700">#</th>
                                                        <th className="w-[170px] p-3 text-left font-medium text-slate-700">Department</th>
                                                        <th className="w-[280px] p-3 text-left font-medium text-slate-700">Item</th>
                                                        <th className="w-[260px] p-3 text-left font-medium text-slate-700">Description</th>
                                                        <th className="w-[90px] p-3 text-left font-medium text-slate-700">Qty</th>
                                                        <th className="w-[90px] p-3 text-left font-medium text-slate-700">Unit</th>
                                                        <th className="w-[100px] p-3 text-left font-medium text-slate-700">Est. Rate</th>
                                                        <th className="p-3 text-left font-medium text-slate-700">Remarks</th>
                                                        <th className="w-12 p-3"></th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {requestForm.items.map((item, index) => (
                                                        <tr key={`rr-line-${index}`} className="border-b border-slate-100 align-top">
                                                            <td className="p-2 text-center text-slate-500">{index + 1}</td>
                                                            <td className="p-2">
                                                                <Select value={item.department_id} onValueChange={(value) => updateRequestItem(index, { department_id: value })}>
                                                                    <SelectTrigger className="h-10"><SelectValue placeholder="Select" /></SelectTrigger>
                                                                    <SelectContent>{bootstrap.departments.map((department) => <SelectItem key={department.id} value={String(department.id)}>{department.dept_name}</SelectItem>)}</SelectContent>
                                                                </Select>
                                                            </td>
                                                            <td className="p-2">
                                                                <div className="min-w-0">
                                                                    <MaterialAutocomplete
                                                                        value={item.material_id ? { id: item.material_id, name: item.item_name } : item.item_name ? { name: item.item_name, isNew: !!item.new_material } : null}
                                                                        onSelect={(material) => updateRequestItem(index, { material_id: material?.material_id || null, item_name: material?.material_name || '', hsn_code: material?.hsn_code || '', unit: material?.uom || 'Nos', new_material: material?.new_material || null })}
                                                                        placeholder="Search or create item..."
                                                                    />
                                                                </div>
                                                            </td>
                                                            <td className="p-2">
                                                                <Input value={item.item_description} onChange={(event) => updateRequestItem(index, { item_description: event.target.value })} placeholder="Description" />
                                                            </td>
                                                            <td className="p-2">
                                                                <Input type="number" value={item.quantity_requested} onChange={(event) => updateRequestItem(index, { quantity_requested: event.target.value })} />
                                                            </td>
                                                            <td className="p-2">
                                                                <Input value={item.unit} onChange={(event) => updateRequestItem(index, { unit: event.target.value })} />
                                                            </td>
                                                            <td className="p-2">
                                                                <Input type="number" value={item.estimated_rate} onChange={(event) => updateRequestItem(index, { estimated_rate: event.target.value })} />
                                                            </td>
                                                            <td className="p-2">
                                                                <Input value={item.line_remarks} onChange={(event) => updateRequestItem(index, { line_remarks: event.target.value })} placeholder="Remarks" />
                                                            </td>
                                                            <td className="p-2">
                                                                <Button type="button" variant="ghost" size="sm" onClick={() => removeRequestItem(index)}>
                                                                    <Trash2 size={14} className="text-red-600" />
                                                                </Button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button onClick={() => saveRequest(false)}><Save size={16} className="mr-2" /> Save Draft</Button>
                                        <Button variant="outline" onClick={() => saveRequest(true)}><Send size={16} className="mr-2" /> Save & Send</Button>
                                    </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                        ) : null}
                    </div>
                ) : null}

            {section === 'approvals' && canApprove ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader className="space-y-4">
                                <CardTitle>RR Approval Queue</CardTitle>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={approvalTab === 'pending' ? 'default' : 'outline'}
                                        onClick={() => setApprovalTab('pending')}
                                    >
                                        Pending Approval
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={approvalTab === 'approved' ? 'default' : 'outline'}
                                        onClick={() => setApprovalTab('approved')}
                                    >
                                        Approved
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>RR No</TableHead><TableHead>Requester</TableHead><TableHead>Priority</TableHead><TableHead>{approvalTab === 'approved' ? 'Status' : 'Needed By'}</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {(approvalTab === 'pending' ? approvalQueue : approvedApprovalRows).length ? (approvalTab === 'pending' ? approvalQueue : approvedApprovalRows).map((row) => (
                                            <TableRow key={row.id}>
                                                <TableCell>{row.request_number}</TableCell>
                                                <TableCell>{row.requester_display || '-'}</TableCell>
                                                <TableCell>{row.priority}</TableCell>
                                                <TableCell>{approvalTab === 'approved' ? statusBadge(row.status) : formatDate(row.needed_by_date)}</TableCell>
                                                <TableCell className="text-right"><Button size="sm" onClick={() => openRequest(row.id, 'view')}>{approvalTab === 'approved' ? 'View' : 'Review'}</Button></TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={5} className="py-10 text-center text-slate-500">{approvalTab === 'approved' ? 'No approved RR yet.' : 'No RR pending approval.'}</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                                {requestDetail && (approvalTab === 'approved' ? ['Approved', 'Closed'].includes(requestDetail.status) : requestDetail.status === 'Awaiting Approval') ? (
                                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                                        <div className="grid gap-3 md:grid-cols-4">
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">RR Number</div><div className="text-lg font-semibold text-slate-900">{requestDetail.request_number}</div></div>
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Requester</div><div className="text-sm font-semibold text-slate-900">{requestDetail.requester_display}</div></div>
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Priority</div><div className="text-sm font-semibold text-slate-900">{requestDetail.priority}</div></div>
                                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Needed By</div><div className="text-sm font-semibold text-slate-900">{formatDate(requestDetail.needed_by_date)}</div></div>
                                        </div>
                                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                            <div className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">Purpose</div>
                                            <div className="mt-2 text-sm text-slate-700">{requestDetail.purpose || '-'}</div>
                                        </div>
                                        <div className="space-y-3">
                                            {(requestDetail.lines || []).map((line) => (
                                                <div key={line.id} className="rounded-2xl border border-slate-200 p-4">
                                                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                                                        <div>
                                                            <div className="font-semibold text-slate-900">{line.item_name}</div>
                                                            <div className="text-xs text-slate-500">{line.department_name || 'No department'} - Qty {line.quantity_requested} {line.unit}</div>
                                                        </div>
                                                        <div className="text-sm text-slate-600">Est. Rate {formatCurrency(line.estimated_rate)}</div>
                                                    </div>
                                                    <div className="mt-2 text-sm text-slate-600">{line.item_description || line.line_remarks || 'No additional note.'}</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                                        Select an RR from the {approvalTab === 'approved' ? 'approved' : 'pending'} queue to review its lines and workflow details.
                                    </div>
                                )}
                                {approvalTab === 'pending' && requestDetail?.status === 'Awaiting Approval' ? (
                                    <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <Button onClick={() => runApprovalAction('approve', requestDetail.id)}><CheckCircle2 size={16} className="mr-2" /> Approve</Button>
                                        <Button variant="outline" onClick={() => runApprovalAction('send-back', requestDetail.id, true)}><ArrowRightLeft size={16} className="mr-2" /> Send Back</Button>
                                        <Button variant="destructive" onClick={() => runApprovalAction('reject', requestDetail.id, true)}>Reject</Button>
                                    </div>
                                ) : null}
                            </CardContent>
                        </Card>
                ) : null}

            {section === 'vendors' ? (
                    <div className="space-y-6">
                        {vendorMode === 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>RR Vendors</CardTitle></CardHeader>
                            <CardContent className="pt-0">
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>Code</TableHead><TableHead>Vendor</TableHead><TableHead>Contact</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {vendors.length ? vendors.map((vendor) => (
                                            <TableRow key={vendor.id}>
                                                <TableCell>{vendor.vendor_code}</TableCell>
                                                <TableCell>{vendor.vendor_name}</TableCell>
                                                <TableCell>{vendor.contact_person || vendor.phone || '-'}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                                        onClick={() => openAuditTrail('rr_vendors', vendor.id, `Audit Trail - ${vendor.vendor_name}`)}
                                                    >
                                                        <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                                                    </Button>
                                                    <Button size="sm" variant="outline" onClick={() => editVendor(vendor)}>Edit</Button>
                                                </TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={4} className="py-10 text-center text-slate-500">No RR vendors yet.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                        ) : null}
                        {vendorMode !== 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle>{vendorForm.id ? 'Edit RR Vendor' : 'Add RR Vendor'}</CardTitle>
                                {vendorForm.id ? (
                                    <Button
                                        variant="outline"
                                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                        onClick={() => openAuditTrail('rr_vendors', vendorForm.id, `Audit Trail - ${vendorForm.vendor_name || 'RR Vendor'}`)}
                                    >
                                        <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                                    </Button>
                                ) : null}
                            </CardHeader>
                            <CardContent className="grid gap-4 md:grid-cols-2">
                                <div className="md:col-span-2"><Label>Vendor Name</Label><Input value={vendorForm.vendor_name} onChange={(event) => setVendorForm((prev) => ({ ...prev, vendor_name: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Contact Person</Label><Input value={vendorForm.contact_person} onChange={(event) => setVendorForm((prev) => ({ ...prev, contact_person: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Phone</Label><Input value={vendorForm.phone} onChange={(event) => setVendorForm((prev) => ({ ...prev, phone: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Email</Label><Input value={vendorForm.email} onChange={(event) => setVendorForm((prev) => ({ ...prev, email: event.target.value }))} className="mt-1" /></div>
                                <div><Label>GSTIN</Label><Input value={vendorForm.gstin} onChange={(event) => setVendorForm((prev) => ({ ...prev, gstin: event.target.value }))} className="mt-1" /></div>
                                <div><Label>Credit Days</Label><Input value={vendorForm.credit_days} onChange={(event) => setVendorForm((prev) => ({ ...prev, credit_days: event.target.value }))} className="mt-1" /></div>
                                <div className="md:col-span-2"><Label>Payment Terms</Label><Input value={vendorForm.payment_terms} onChange={(event) => setVendorForm((prev) => ({ ...prev, payment_terms: event.target.value }))} className="mt-1" /></div>
                                <div className="md:col-span-2"><Label>Address</Label><Textarea value={vendorForm.address} onChange={(event) => setVendorForm((prev) => ({ ...prev, address: event.target.value }))} className="mt-1" /></div>
                                <div className="md:col-span-2 flex gap-2"><Button onClick={saveVendor} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Users size={16} className="mr-2" /> Save Vendor</Button><Button onClick={resetVendorEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button></div>
                            </CardContent>
                        </Card>
                        ) : null}
                    </div>
                ) : null}

            {section === 'pos' ? (
                    <div className="space-y-6">
                        {poMode === 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>RR Purchase Orders</CardTitle></CardHeader>
                            <CardContent className="pt-0">
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>PO No</TableHead><TableHead>Vendor</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {purchaseOrders.length ? purchaseOrders.map((po) => (
                                            <TableRow key={po.id}>
                                                <TableCell><div className="font-semibold text-slate-900">{po.po_number}</div><div className="text-xs text-slate-500">{po.request_number}</div></TableCell>
                                                <TableCell>{po.vendor_name}</TableCell>
                                                <TableCell>{statusBadge(po.status)}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button size="sm" variant="outline" onClick={() => openPurchaseOrder(po.id, 'view')}>View</Button>
                                                    {po.status === 'Draft' ? <Button size="sm" onClick={() => openPurchaseOrder(po.id, 'edit')}>Edit</Button> : null}
                                                </TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={4} className="py-10 text-center text-slate-500">No RR POs yet.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                        ) : null}
                        {poMode === 'view' && poDetail ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>RR Purchase Order Detail</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-3 md:grid-cols-4">
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">PO Number</div><div className="text-lg font-semibold text-slate-900">{poDetail.po_number}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">RR Number</div><div className="text-sm font-semibold text-slate-900">{poDetail.request_number}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Vendor</div><div className="text-sm font-semibold text-slate-900">{poDetail.vendor_name}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Status</div><div className="mt-1">{statusBadge(poDetail.status)}</div></div>
                                </div>
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>Item</TableHead><TableHead>Department</TableHead><TableHead>Qty</TableHead><TableHead>Rate</TableHead><TableHead>GST %</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {(poDetail.items || []).map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>{item.item_name}</TableCell>
                                                <TableCell>{item.department_name || '-'}</TableCell>
                                                <TableCell>{item.quantity} {item.unit}</TableCell>
                                                <TableCell>{formatCurrency(item.rate)}</TableCell>
                                                <TableCell>{item.gst_percent}%</TableCell>
                                                <TableCell className="text-right">{formatCurrency(item.line_total)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="outline"
                                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                        onClick={() => openAuditTrail('rr_purchase_orders', poDetail.id, `Audit Trail - ${poDetail.po_number}`)}
                                        disabled={loadingAuditTrail}
                                    >
                                        <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                                    </Button>
                                    {poDetail.status === 'Draft' ? <Button onClick={() => openPurchaseOrder(poDetail.id, 'edit')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Save size={16} className="mr-2" /> Edit</Button> : null}
                                    {poDetail.status === 'Draft' ? <Button onClick={() => poAction(poDetail.id, 'post')} className="bg-green-600 hover:bg-green-700">Finalize</Button> : null}
                                    {poDetail.status !== 'Cancelled' ? <Button variant="outline" onClick={() => poAction(poDetail.id, 'cancel')}>Cancel</Button> : null}
                                </div>
                            </CardContent>
                        </Card>
                        ) : null}
                        {poMode !== 'list' && poMode !== 'view' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>{poForm.id ? 'Edit RR Purchase Order' : 'Create RR Purchase Order'}</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-4 md:grid-cols-2">
                                    <div><Label>Approved RR</Label><Select value={poForm.request_id} onValueChange={async (value) => { setPoForm((prev) => ({ ...prev, request_id: value })); await loadPoLines(value) }}><SelectTrigger className="mt-1"><SelectValue placeholder="Select RR" /></SelectTrigger><SelectContent>{poSelectableRequests.map((request) => <SelectItem key={request.id} value={String(request.id)}>{request.request_number} - {request.title || request.purpose || 'RR'}</SelectItem>)}</SelectContent></Select></div>
                                    <div>
                                        <Label>RR Vendor</Label>
                                        <div className="mt-1 flex gap-2 items-start">
                                            <Select
                                                value={poForm.vendor_id || 'none'}
                                                onValueChange={(value) => setPoForm((prev) => ({
                                                    ...prev,
                                                    vendor_id: value,
                                                    other_vendor_name: value === 'OTHER' ? prev.other_vendor_name : '',
                                                    other_vendor_contact: value === 'OTHER' ? prev.other_vendor_contact : '',
                                                    other_vendor_phone: value === 'OTHER' ? prev.other_vendor_phone : '',
                                                    other_vendor_gstin: value === 'OTHER' ? prev.other_vendor_gstin : '',
                                                    other_vendor_address: value === 'OTHER' ? prev.other_vendor_address : ''
                                                }))}
                                            >
                                                <SelectTrigger className="flex-1"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">None</SelectItem>
                                                    {bootstrap.vendors.map((vendor) => <SelectItem key={vendor.id} value={String(vendor.id)}>{vendor.vendor_name}</SelectItem>)}
                                                    <SelectItem value="OTHER">Other (enter name)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            {isOtherPoVendor ? (
                                                <Input
                                                    className="flex-1"
                                                    placeholder="e.g. Ramlal Patel"
                                                    value={poForm.other_vendor_name}
                                                    onChange={(event) => setPoForm((prev) => ({ ...prev, other_vendor_name: event.target.value }))}
                                                />
                                            ) : null}
                                        </div>
                                        {!hasValidPoVendor ? (
                                            <div className="mt-2 text-sm text-rose-600">
                                                Select an RR Vendor before saving this purchase order.
                                            </div>
                                        ) : null}
                                    </div>
                                    <div><Label>PO Date</Label><Input type="date" value={poForm.po_date} onChange={(event) => setPoForm((prev) => ({ ...prev, po_date: event.target.value }))} className="mt-1" /></div>
                                    <div><Label>Expected Delivery</Label><Input type="date" value={poForm.expected_delivery_date} onChange={(event) => setPoForm((prev) => ({ ...prev, expected_delivery_date: event.target.value }))} className="mt-1" /></div>
                                    {isOtherPoVendor ? <div><Label>Contact</Label><Input value={poForm.other_vendor_contact} onChange={(event) => setPoForm((prev) => ({ ...prev, other_vendor_contact: event.target.value }))} className="mt-1" /></div> : null}
                                    {isOtherPoVendor ? <div><Label>Phone</Label><Input value={poForm.other_vendor_phone} onChange={(event) => setPoForm((prev) => ({ ...prev, other_vendor_phone: event.target.value }))} className="mt-1" /></div> : null}
                                    {isOtherPoVendor ? <div><Label>GSTIN</Label><Input value={poForm.other_vendor_gstin} onChange={(event) => setPoForm((prev) => ({ ...prev, other_vendor_gstin: event.target.value }))} className="mt-1" placeholder="Optional for unregistered local vendors" /></div> : null}
                                    {isOtherPoVendor ? <div className="md:col-span-2"><Label>Address</Label><Textarea value={poForm.other_vendor_address} onChange={(event) => setPoForm((prev) => ({ ...prev, other_vendor_address: event.target.value }))} className="mt-1" /></div> : null}
                                    <div className="md:col-span-2"><Label>Payment Terms</Label><Input value={poForm.payment_terms} onChange={(event) => setPoForm((prev) => ({ ...prev, payment_terms: event.target.value }))} className="mt-1" /></div>
                                    <div className="md:col-span-2"><Label>Internal Notes</Label><Textarea value={poForm.notes} onChange={(event) => setPoForm((prev) => ({ ...prev, notes: event.target.value }))} className="mt-1" /></div>
                                </div>
                                <div className="space-y-3">
                                    {poLines.length ? poLines.map((line) => (
                                        <div key={line.id} className="rounded-2xl border border-slate-200 p-4">
                                            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto]">
                                                <div className="flex items-center gap-3 xl:col-span-2"><Checkbox checked={line.selected} onCheckedChange={(checked) => setPoLines((prev) => prev.map((row) => row.id === line.id ? { ...row, selected: checked === true } : row))} /><div><div className="font-semibold text-slate-900">{line.item_name}</div><div className="text-xs text-slate-500">{line.department_name || 'No department'} - Pending {line.pending_qty} {line.unit}</div></div></div>
                                                <div><Label>Qty</Label><Input type="number" min="0" max={getPoLinePendingLimit(line)} value={line.quantity} onChange={(event) => updatePoLineQuantity(line.id, event.target.value)} className="mt-1" /></div>
                                                <div><Label>Rate</Label><Input type="number" value={line.rate} onChange={(event) => setPoLines((prev) => prev.map((row) => row.id === line.id ? { ...row, rate: event.target.value } : row))} className="mt-1" /></div>
                                                <div><Label>GST %</Label><Input type="number" value={line.gst_percent} onChange={(event) => setPoLines((prev) => prev.map((row) => row.id === line.id ? { ...row, gst_percent: event.target.value } : row))} className="mt-1" /></div>
                                                <div className="flex flex-col items-end justify-between gap-3 text-right text-sm text-slate-500">
                                                    <div>Approx: {formatCurrency((Number(line.quantity || 0) * Number(line.rate || 0)) * (1 + Number(line.gst_percent || 0) / 100))}</div>
                                                    <Button type="button" size="sm" variant="outline" onClick={() => removePoLine(line.id)}><Trash2 size={14} className="mr-2" /> Remove</Button>
                                                </div>
                                            </div>
                                            {line.ui_error ? <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{line.ui_error}</div> : null}
                                        </div>
                                    )) : (
                                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-sm text-slate-500">
                                            All RR line items are already fully ordered for this requisition. No pending PO lines are available.
                                        </div>
                                    )}
                                </div>
                                {hasSelectedPoLineMissingRate ? (
                                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                        Enter rate greater than zero for every selected PO line before saving this RR Purchase Order.
                                    </div>
                                ) : null}
                                <div className="flex gap-2">
                                    <Button onClick={savePurchaseOrder} disabled={!canSavePo} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ShoppingCart size={16} className="mr-2" /> Save RR PO</Button>
                                    <Button onClick={resetPoEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                                </div>
                            </CardContent>
                        </Card>
                        ) : null}
                    </div>
                ) : null}

            {section === 'invoices' ? (
                    <div className="space-y-6">
                        {invoiceMode === 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>RR Invoices</CardTitle></CardHeader>
                            <CardContent className="pt-0">
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>Invoice</TableHead><TableHead>Vendor</TableHead><TableHead>Payment</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {invoices.length ? invoices.map((invoice) => (
                                            <TableRow key={invoice.id}>
                                                <TableCell><div className="font-semibold text-slate-900">{invoice.invoice_number}</div><div className="text-xs text-slate-500">{formatCurrency(invoice.total_amount)}</div></TableCell>
                                                <TableCell>{invoice.vendor_name}</TableCell>
                                                <TableCell>{statusBadge(invoice.payment_status)}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button size="sm" variant="outline" onClick={() => openInvoice(invoice.id, 'view')}>View</Button>
                                                    {invoice.status === 'Draft' ? <Button size="sm" onClick={() => openInvoice(invoice.id, 'edit')}>Edit</Button> : null}
                                                </TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={4} className="py-10 text-center text-slate-500">No RR invoices yet.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                        ) : null}
                        {invoiceMode === 'view' && invoiceDetail ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>RR Invoice Detail</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-3 md:grid-cols-5">
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Invoice</div><div className="text-lg font-semibold text-slate-900">{invoiceDetail.invoice_number}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Vendor</div><div className="text-sm font-semibold text-slate-900">{invoiceDetail.vendor_name}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Invoice Date</div><div className="text-sm font-semibold text-slate-900">{formatDate(invoiceDetail.invoice_date)}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Total Amount</div><div className="text-sm font-semibold text-slate-900">{formatCurrency(invoiceDetail.total_amount)}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Status</div><div className="mt-1">{statusBadge(invoiceDetail.status)}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Payment</div><div className="mt-1">{statusBadge(invoiceDetail.payment_status)}</div></div>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                                    Notes: <span className="text-slate-900">{invoiceDetail.notes || '-'}</span>
                                </div>
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>Linked PO</TableHead><TableHead>RR No</TableHead><TableHead>PO Date</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {(invoiceDetail.purchase_orders || []).map((po) => (
                                            <TableRow key={po.id}>
                                                <TableCell>{po.po_number || `PO #${po.po_id}`}</TableCell>
                                                <TableCell>{po.request_number || '-'}</TableCell>
                                                <TableCell>{formatDate(po.po_date)}</TableCell>
                                                <TableCell>{statusBadge(po.po_status)}</TableCell>
                                                <TableCell className="text-right">{formatCurrency(po.link_amount || po.grand_total)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                                {invoiceLineItems.length ? (
                                    <div className="space-y-3">
                                        <div className="text-sm font-semibold text-slate-900">Invoice Line Items</div>
                                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className="bg-slate-50">
                                                        <TableHead>PO No</TableHead>
                                                        <TableHead>Department</TableHead>
                                                        <TableHead>Item</TableHead>
                                                        <TableHead className="text-right">Qty</TableHead>
                                                        <TableHead>Unit</TableHead>
                                                        <TableHead className="text-right">Rate</TableHead>
                                                        <TableHead className="text-right">GST %</TableHead>
                                                        <TableHead className="text-right">Line Total</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {invoiceLineItems.map((item) => (
                                                        <TableRow key={`invoice-view-item-${item.id}`}>
                                                            <TableCell className="font-medium text-slate-900">{item.po_number}</TableCell>
                                                            <TableCell>{item.department_name || '-'}</TableCell>
                                                            <TableCell>
                                                                <div className="font-medium text-slate-900">{item.item_name}</div>
                                                                <div className="text-xs text-slate-500">{item.item_description || '-'}</div>
                                                            </TableCell>
                                                            <TableCell className="text-right">{item.quantity}</TableCell>
                                                            <TableCell>{item.unit}</TableCell>
                                                            <TableCell className="text-right">{formatCurrency(item.rate)}</TableCell>
                                                            <TableCell className="text-right">{item.gst_percent}</TableCell>
                                                            <TableCell className="text-right font-semibold text-slate-900">{formatCurrency(item.total_amount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    </div>
                                ) : null}
                                {(invoiceDetail.payments || []).length ? (
                                    <Table>
                                        <TableHeader><TableRow className="bg-slate-50"><TableHead>Payment</TableHead><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Allocated</TableHead></TableRow></TableHeader>
                                        <TableBody>
                                            {invoiceDetail.payments.map((payment) => (
                                                <TableRow key={payment.id}>
                                                    <TableCell>{payment.payment_number}</TableCell>
                                                    <TableCell>{formatDate(payment.payment_date)}</TableCell>
                                                    <TableCell>{payment.payment_method || '-'}</TableCell>
                                                    <TableCell className="text-right">{formatCurrency(payment.amount_allocated)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : null}
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="outline"
                                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                        onClick={() => openAuditTrail('rr_invoices', invoiceDetail.id, `Audit Trail - ${invoiceDetail.invoice_number}`)}
                                        disabled={loadingAuditTrail}
                                    >
                                        <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                                    </Button>
                                    {invoiceDetail.status === 'Draft' ? <Button onClick={() => openInvoice(invoiceDetail.id, 'edit')} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Save size={16} className="mr-2" /> Edit</Button> : null}
                                    {invoiceDetail.status === 'Draft' ? <Button onClick={() => invoiceAction(invoiceDetail.id, 'post')} className="bg-green-600 hover:bg-green-700">Finalize</Button> : null}
                                    {invoiceDetail.status !== 'Cancelled' ? <Button variant="outline" onClick={() => invoiceAction(invoiceDetail.id, 'cancel')}>Cancel</Button> : null}
                                </div>
                            </CardContent>
                        </Card>
                        ) : null}
                        {invoiceMode !== 'list' && invoiceMode !== 'view' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>{invoiceForm.id ? 'Edit RR Invoice' : 'Create RR Invoice'}</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-4 md:grid-cols-2">
                                    <div>
                                        <Label>RR Vendor</Label>
                                        <div className="mt-1 flex gap-2 items-start">
                                            <Select
                                                value={invoiceForm.vendor_id || 'none'}
                                                onValueChange={async (value) => {
                                                    const next = value === 'OTHER'
                                                        ? { ...invoiceForm, vendor_id: 'OTHER', other_vendor_name: '', po_ids: [] }
                                                        : { ...invoiceForm, vendor_id: value, other_vendor_name: '', po_ids: [] }
                                                    setInvoiceForm(next)
                                                    setAvailablePos([])
                                                    setInvoicePoSearch('')
                                                    if (value !== 'none') await loadAvailablePos(next, '')
                                                }}
                                            >
                                                <SelectTrigger className="flex-1"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">None</SelectItem>
                                                    {bootstrap.vendors.map((vendor) => <SelectItem key={vendor.id} value={String(vendor.id)}>{vendor.vendor_name}</SelectItem>)}
                                                    <SelectItem value="OTHER">Other Vendors</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            {isOtherInvoiceVendor ? (
                                                <Input
                                                    className="flex-1"
                                                    placeholder={invoiceForm.po_ids.length ? 'Vendor locked from selected PO' : 'Optional: filter by other vendor name'}
                                                    value={invoiceForm.other_vendor_name}
                                                    disabled={invoiceForm.po_ids.length > 0}
                                                    onChange={async (event) => {
                                                        const next = { ...invoiceForm, vendor_id: 'OTHER', other_vendor_name: event.target.value }
                                                        setInvoiceForm(next)
                                                        await loadAvailablePos(next, invoicePoSearch)
                                                    }}
                                                />
                                            ) : null}
                                        </div>
                                    </div>
                                    <div><Label>Invoice Date</Label><Input type="date" value={invoiceForm.invoice_date} onChange={(event) => setInvoiceForm((prev) => ({ ...prev, invoice_date: event.target.value }))} className="mt-1" /></div>
                                    <div className="md:col-span-2"><Label>Notes</Label><Textarea value={invoiceForm.notes} onChange={(event) => setInvoiceForm((prev) => ({ ...prev, notes: event.target.value }))} className="mt-1" /></div>
                                </div>
                                <div className="space-y-4 rounded-2xl border border-slate-200 p-4">
                                    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                                        <div>
                                            <div className="text-base font-semibold text-slate-900">Select RR PO(s)</div>
                                            <p className="text-sm text-slate-500">Raise this invoice against Posted RR POs from the selected vendor.</p>
                                        </div>
                                        <div className="w-full lg:w-[320px]">
                                            <Label className="text-xs uppercase tracking-wide text-slate-500">Search PO / RR No</Label>
                                            <div className="relative mt-1">
                                                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                                <Input
                                                    className="pl-9"
                                                    placeholder="Search RR-PO or RR number..."
                                                    value={invoicePoSearch}
                                                    disabled={invoiceForm.vendor_id === 'none'}
                                                    onChange={async (event) => {
                                                        const value = event.target.value
                                                        setInvoicePoSearch(value)
                                                        await loadAvailablePos(invoiceForm, value)
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {invoiceForm.po_ids.length ? (
                                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className="bg-slate-50">
                                                        <TableHead>Selected PO</TableHead>
                                                        <TableHead>RR No</TableHead>
                                                        <TableHead>Date</TableHead>
                                                        <TableHead className="text-right">Amount</TableHead>
                                                        <TableHead className="text-right">Action</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {invoicePoDetails.map((po) => (
                                                        <TableRow key={`selected-po-${po.id}`}>
                                                            <TableCell>
                                                                <div className="font-semibold text-slate-900">{po.po_number}</div>
                                                                <div className="text-xs text-slate-500">{po.vendor_name}</div>
                                                            </TableCell>
                                                            <TableCell>{po.request_number || '-'}</TableCell>
                                                            <TableCell>{formatDate(po.po_date)}</TableCell>
                                                            <TableCell className="text-right">{formatCurrency(po.grand_total)}</TableCell>
                                                            <TableCell className="text-right">
                                                                <Button size="sm" variant="outline" onClick={() => removeInvoicePo(po.id)}>Remove</Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    ) : (
                                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                                            No RR PO selected yet. Search and add one or more Posted RR POs from the same vendor.
                                        </div>
                                    )}

                                    {invoiceForm.vendor_id === 'none' ? (
                                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                                            Select an RR vendor or choose <span className="font-medium text-slate-700">Other Vendors</span> to load pending RR POs.
                                        </div>
                                    ) : null}

                                    {isOtherInvoiceVendor && invoiceForm.po_ids.length ? (
                                        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-6 text-sm text-sky-800">
                                            This invoice is locked to Other Vendor: <span className="font-semibold">{invoiceForm.other_vendor_name || 'Unnamed Other Vendor'}</span>. Only RR POs from the same Other Vendor can be added.
                                        </div>
                                    ) : isOtherInvoiceVendor ? (
                                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                                            Showing all pending RR POs created under Other Vendors. Add one PO to lock this invoice to that vendor name.
                                        </div>
                                    ) : null}

                                    {invoiceForm.vendor_id !== 'none' && invoiceSearchResults.length ? (
                                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className="bg-slate-50">
                                                        <TableHead>PO No</TableHead>
                                                        <TableHead>RR No</TableHead>
                                                        <TableHead>Date</TableHead>
                                                        <TableHead>Vendor</TableHead>
                                                        <TableHead className="text-right">Amount</TableHead>
                                                        <TableHead className="text-right">Action</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {invoiceSearchResults.map((po) => (
                                                        <TableRow key={`available-po-${po.id}`}>
                                                            <TableCell className="font-semibold text-slate-900">{po.po_number}</TableCell>
                                                            <TableCell>{po.request_number || '-'}</TableCell>
                                                            <TableCell>{formatDate(po.po_date)}</TableCell>
                                                            <TableCell>{po.vendor_name}</TableCell>
                                                            <TableCell className="text-right">{formatCurrency(po.grand_total)}</TableCell>
                                                            <TableCell className="text-right">
                                                                <Button size="sm" variant="outline" onClick={() => addInvoicePo(Number(po.id))}>Add PO</Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    ) : invoiceForm.vendor_id !== 'none' ? (
                                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                                            {invoicePoSearch.trim()
                                                ? 'No matching Posted RR POs found for this search.'
                                                : 'No Posted RR POs are pending invoice for this vendor yet. Post the RR PO first before creating the invoice.'}
                                        </div>
                                    ) : null}
                                </div>
                                {invoiceLineItems.length ? (
                                    <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
                                        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                                            <div>
                                                <div className="text-base font-semibold text-slate-900">Invoice Line Items</div>
                                                <p className="text-sm text-slate-500">These lines are pulled directly from the selected RR PO(s).</p>
                                            </div>
                                            <div className="rounded-full bg-slate-100 px-4 py-2 text-sm text-slate-700">
                                                Selected PO Total: <span className="font-semibold text-slate-900">{formatCurrency(selectedPoTotal)}</span>
                                            </div>
                                        </div>
                                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className="bg-slate-50">
                                                        <TableHead>PO No</TableHead>
                                                        <TableHead>Department</TableHead>
                                                        <TableHead>Item</TableHead>
                                                        <TableHead className="text-right">Qty</TableHead>
                                                        <TableHead>Unit</TableHead>
                                                        <TableHead className="text-right">Rate</TableHead>
                                                        <TableHead className="text-right">GST %</TableHead>
                                                        <TableHead className="text-right">Line Total</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {invoiceLineItems.map((item) => (
                                                        <TableRow key={`invoice-edit-item-${item.id}`}>
                                                            <TableCell className="font-medium text-slate-900">{item.po_number}</TableCell>
                                                            <TableCell>{item.department_name || '-'}</TableCell>
                                                            <TableCell>
                                                                <div className="font-medium text-slate-900">{item.item_name}</div>
                                                                <div className="text-xs text-slate-500">{item.item_description || '-'}</div>
                                                            </TableCell>
                                                            <TableCell className="text-right">{item.quantity}</TableCell>
                                                            <TableCell>{item.unit}</TableCell>
                                                            <TableCell className="text-right">{formatCurrency(item.rate)}</TableCell>
                                                            <TableCell className="text-right">{item.gst_percent}</TableCell>
                                                            <TableCell className="text-right font-semibold text-slate-900">{formatCurrency(item.total_amount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    </div>
                                ) : null}
                                <div className="flex gap-2">
                                    <Button onClick={saveInvoice} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ReceiptIndianRupee size={16} className="mr-2" /> Save RR Invoice</Button>
                                    <Button onClick={resetInvoiceEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                                </div>
                            </CardContent>
                        </Card>
                        ) : null}
                    </div>
                ) : null}

            {section === 'payments' ? (
                    <div className="space-y-6">
                        {paymentMode === 'list' ? (
                        <Card className="rounded-xl bg-white p-6 shadow-sm">
                            <CardHeader><CardTitle>RR Payments</CardTitle></CardHeader>
                            <CardContent className="pt-0">
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>Payment</TableHead><TableHead>Vendor</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Allocated</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {payments.length ? payments.map((payment) => (
                                            <TableRow key={payment.id}>
                                                <TableCell><div className="font-semibold text-slate-900">{payment.payment_number}</div><div className="text-xs text-slate-500">{formatDate(payment.payment_date)}</div></TableCell>
                                                <TableCell>{payment.vendor_name}</TableCell>
                                                <TableCell>{payment.payment_method || '-'}</TableCell>
                                                <TableCell className="text-right">{formatCurrency(payment.total_amount)}</TableCell>
                                                <TableCell className="text-right text-emerald-700">{formatCurrency(payment.allocated_amount || payment.total_amount)}</TableCell>
                                                <TableCell>{statusBadge(payment.status)}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                    <Button size="sm" variant="outline" onClick={() => openPayment(payment.id)}>View</Button>
                                                    {payment.status !== 'Cancelled' ? <Button size="sm" variant="outline" onClick={() => cancelPayment(payment.id)}>Cancel</Button> : null}
                                                </TableCell>
                                            </TableRow>
                                        )) : <TableRow><TableCell colSpan={7} className="py-10 text-center text-slate-500">No RR payments yet.</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                        ) : null}
                        {paymentMode === 'view' && paymentDetail ? (
                        <Card className="border-slate-200">
                            <CardHeader><CardTitle>RR Payment Detail</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-3 md:grid-cols-4">
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Payment</div><div className="text-lg font-semibold text-slate-900">{paymentDetail.payment_number}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Vendor</div><div className="text-sm font-semibold text-slate-900">{paymentDetail.vendor_name}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Method</div><div className="text-sm font-semibold text-slate-900">{paymentDetail.payment_method || '-'}</div></div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs text-slate-500">Status</div><div className="mt-1">{statusBadge(paymentDetail.status)}</div></div>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                                    Reference: <span className="text-slate-900">{paymentDetail.reference_number || '-'}</span>
                                </div>
                                <Table>
                                    <TableHeader><TableRow className="bg-slate-50"><TableHead>Invoice</TableHead><TableHead>Invoice Date</TableHead><TableHead className="text-right">Allocated</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {(paymentDetail.allocations || []).map((allocation) => (
                                            <TableRow key={allocation.id}>
                                                <TableCell>{allocation.invoice_number || `Invoice #${allocation.invoice_id}`}</TableCell>
                                                <TableCell>{formatDate(allocation.invoice_date)}</TableCell>
                                                <TableCell className="text-right">{formatCurrency(allocation.amount_allocated)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="outline"
                                        className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                        onClick={() => openAuditTrail('rr_payments', paymentDetail.id, `Audit Trail - ${paymentDetail.payment_number}`)}
                                        disabled={loadingAuditTrail}
                                    >
                                        <History size={16} className="mr-2" /> {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                                    </Button>
                                    {paymentDetail.status !== 'Cancelled' ? <Button variant="outline" onClick={() => cancelPayment(paymentDetail.id)}>Cancel Payment</Button> : null}
                                </div>
                            </CardContent>
                        </Card>
                        ) : null}
                        {paymentMode === 'new' ? (
                        <Card className="border-slate-200">
                            <CardHeader><CardTitle>Payment Details</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                {isOtherPaymentVendor ? (
                                    <Badge className="bg-amber-100 text-amber-800 border-amber-300">Other Vendor - Direct Selection</Badge>
                                ) : null}
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                    <div className="md:col-span-3">
                                        <Label>RR Vendor</Label>
                                        <div className="mt-1 flex gap-2 items-start">
                                            <Select
                                                value={paymentForm.vendor_id || 'none'}
                                                onValueChange={async (value) => {
                                                    const next = value === 'OTHER'
                                                        ? { ...paymentForm, vendor_id: 'OTHER' }
                                                        : { ...paymentForm, vendor_id: value, other_vendor_name: '' }
                                                    setPaymentForm(next)
                                                    setPaymentAllocations({})
                                                    setOutstandingInvoices([])
                                                    if (value !== 'OTHER' && value !== 'none') await loadOutstandingInvoices(next)
                                                }}
                                            >
                                                <SelectTrigger className="flex-1"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">None</SelectItem>
                                                    {bootstrap.vendors.map((vendor) => <SelectItem key={vendor.id} value={String(vendor.id)}>{vendor.vendor_name}</SelectItem>)}
                                                    <SelectItem value="OTHER">Other Vendors</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            {isOtherPaymentVendor ? (
                                                <Input
                                                    className="flex-1"
                                                    placeholder="Enter other vendor name"
                                                    value={paymentForm.other_vendor_name}
                                                    onChange={async (event) => {
                                                        const next = { ...paymentForm, vendor_id: 'OTHER', other_vendor_name: event.target.value }
                                                        setPaymentForm(next)
                                                        setPaymentAllocations({})
                                                        if (event.target.value.trim().length >= 2) await loadOutstandingInvoices(next)
                                                        else setOutstandingInvoices([])
                                                    }}
                                                />
                                            ) : null}
                                        </div>
                                    </div>
                                    <div><Label>Payment Date *</Label><Input type="date" value={paymentForm.payment_date} onChange={(event) => setPaymentForm((prev) => ({ ...prev, payment_date: event.target.value }))} className="mt-1" /></div>
                                    <div><Label>Payment Method *</Label><Select value={paymentForm.payment_method} onValueChange={(value) => setPaymentForm((prev) => ({ ...prev, payment_method: value }))}><SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{['Cash', 'UPI', 'NEFT', 'RTGS', 'Cheque', 'Bank Transfer'].map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div>
                                    <div><Label>Payment Amount (Rs.) *</Label><Input type="number" step="0.01" value={paymentForm.total_amount} onChange={(event) => setPaymentForm((prev) => ({ ...prev, total_amount: event.target.value }))} className="mt-1" placeholder="0.00" /></div>
                                    <div><Label>Reference / UTR No</Label><Input value={paymentForm.reference_number} onChange={(event) => setPaymentForm((prev) => ({ ...prev, reference_number: event.target.value }))} className="mt-1" placeholder="UTR/Cheque No" /></div>
                                    <div className="md:col-span-3"><Label>Notes</Label><Textarea value={paymentForm.notes} onChange={(event) => setPaymentForm((prev) => ({ ...prev, notes: event.target.value }))} className="mt-1" rows={2} /></div>
                                </div>
                                {paymentForm.vendor_id && paymentForm.vendor_id !== 'none' ? (
                                    <div>
                                        <div className="mb-4 flex items-center justify-between text-sm">
                                            <span>Allocated: <strong className="text-green-600">{formatCurrency(totalAllocated)}</strong></span>
                                            <span>Remaining: <strong className={paymentRemaining < 0 ? 'text-red-600' : 'text-orange-600'}>{formatCurrency(paymentRemaining)}</strong></span>
                                        </div>
                                        {outstandingInvoices.length === 0 ? (
                                            <p className="py-8 text-center text-slate-500">No outstanding invoices for this vendor</p>
                                        ) : (
                                            <table className="w-full text-sm">
                                                <thead className="bg-slate-100">
                                                    <tr>
                                                        <th className="p-3 w-12"></th>
                                                        <th className="p-3 text-left">Invoice #</th>
                                                        <th className="p-3 text-left">Date</th>
                                                        <th className="p-3 text-right">Total</th>
                                                        <th className="p-3 text-right">Balance Due</th>
                                                        <th className="p-3 text-right">Amount to Settle</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {outstandingInvoices.map((invoice) => {
                                                        const isChecked = paymentAllocations[invoice.id] !== undefined
                                                        return (
                                                            <tr key={invoice.id} className="border-b hover:bg-slate-50">
                                                                <td className="p-3"><Checkbox checked={isChecked} onCheckedChange={(checked) => setPaymentAllocations((prev) => checked ? { ...prev, [invoice.id]: Math.min(paymentRemaining > 0 ? paymentRemaining : Number(invoice.balance_due), Number(invoice.balance_due)) } : Object.fromEntries(Object.entries(prev).filter(([key]) => Number(key) !== invoice.id)))} /></td>
                                                                <td className="p-3 font-mono text-blue-600 font-medium">{invoice.invoice_number}</td>
                                                                <td className="p-3">{formatDate(invoice.invoice_date)}</td>
                                                                <td className="p-3 text-right">{formatCurrency(invoice.total_amount)}</td>
                                                                <td className="p-3 text-right font-semibold text-orange-600">{formatCurrency(invoice.balance_due)}</td>
                                                                <td className="p-3 text-right">{isChecked ? <Input type="number" step="0.01" value={paymentAllocations[invoice.id] || 0} onChange={(event) => setPaymentAllocations((prev) => ({ ...prev, [invoice.id]: Math.min(Number(event.target.value || 0), Number(invoice.balance_due || 0)) }))} className="ml-auto w-32 text-right" /> : <span className="text-slate-400">-</span>}</td>
                                                            </tr>
                                                        )
                                                    })}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                ) : null}
                                {Math.abs(paymentRemaining) > 0.01 ? (
                                    <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                        <strong>{formatCurrency(Math.abs(paymentRemaining))}</strong>{' '}
                                        {paymentRemaining > 0 ? 'is unallocated - allocate all invoices before saving.' : 'is over-allocated - reduce allocation.'}
                                    </div>
                                ) : null}
                                <div className="flex justify-end gap-4">
                                    <Button type="button" onClick={resetPaymentEditor} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                                    <Button onClick={savePayment} disabled={Math.abs(paymentRemaining) > 0.01 || totalPayment <= 0} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Banknote size={16} className="mr-2" /> {Math.abs(paymentRemaining) > 0.01 ? (paymentRemaining > 0 ? `Allocate ${formatCurrency(paymentRemaining)} first` : `Over-allocated by ${formatCurrency(-paymentRemaining)}`) : 'Save RR Payment'}</Button>
                                </div>
                            </CardContent>
                        </Card>
                        ) : null}
                    </div>
                ) : null}
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title={auditTrailTitle}
                auditTrail={auditTrail}
            />
        </div>
    )
}
