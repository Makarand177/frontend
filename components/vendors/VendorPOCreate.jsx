'use client'
import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, Plus, Trash2, Link, Search, HelpCircle, ClipboardList } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import SearchablePicker from '@/components/ui/SearchablePicker'
import MaterialAutocomplete from '@/components/bom/MaterialAutocomplete'
import { FeedbackDialog } from '@/components/ui/app-dialogs'
import { fetchDefaultTerms } from '@/lib/document-terms'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { formatAddressSummary, getAddressLabel, getPreferredAddress } from '@/lib/invoice-addresses'
import { formatDecimalInputValue, formatSmartCurrency } from '@/lib/format-number'

function isActiveParty(record) {
    const activeFlag = record?.is_active ?? record?.active
    if (typeof activeFlag === 'boolean') return activeFlag
    const status = String(record?.status ?? record?.vendor_status ?? '').trim().toLowerCase()
    if (!status) return true
    return !['inactive', 'disabled', 'deactivated', 'blocked', 'suspended', 'closed'].includes(status)
}

const normalizeTaxTreatment = (value) => {
    if (value === 'inter_state' || value === 'exempt') return value
    return 'intra_state'
}

const splitGst = (amount, gstPercent, taxTreatment) => {
    const treatment = normalizeTaxTreatment(taxTreatment)
    const taxTotal = treatment === 'exempt' ? 0 : amount * ((parseFloat(gstPercent) || 0) / 100)
    if (treatment === 'inter_state') {
        return { cgst: 0, sgst: 0, igst: taxTotal, total: taxTotal }
    }
    return { cgst: taxTotal / 2, sgst: taxTotal / 2, igst: 0, total: taxTotal }
}

export default function VendorPOCreate({ onSave, onCancel, editMode = false, editingPO = null }) {
    const [loading, setLoading] = useState(false)
    const [vendors, setVendors] = useState([])
    const [vendorAddresses, setVendorAddresses] = useState([])
    const [selectedVendorAddressId, setSelectedVendorAddressId] = useState('')
    const [loadingVendorAddresses, setLoadingVendorAddresses] = useState(false)
    const [allWorkOrders, setAllWorkOrders] = useState([])
    const [woSearch, setWoSearch] = useState('')
    const [notice, setNotice] = useState(null)

    const [formData, setFormData] = useState({
        vendor_id: '',
        vendor_name: '',
        work_order_id: '',
        wo_number: '',
        fulfillment_type: 'job_work_our_material',
        tax_treatment: 'intra_state',
        inspection_required: true,
        po_date: todayDateInput(),
        expected_delivery_date: '',
        delivery_address: '',
        terms_conditions: '',
        notes: ''
    })

    const blankReceiveItem = () => ({ row_type: 'item_master', material_id: null, material_code: '', item_description: '', specifications: '', unit: 'Nos', quantity: '', rate: '', gst_percent: 18 })
    const blankMaterialItem = () => ({ row_type: 'item_master', material_id: null, material_code: '', item_description: '', specifications: '', drawing: '', unit: 'Nos', quantity: '' })
    const [items, setItems] = useState([blankReceiveItem()])
    const [materialItems, setMaterialItems] = useState([blankMaterialItem()])
    const [inspectionRequiredTouched, setInspectionRequiredTouched] = useState(false)
    const [gstTreatmentTouched, setGstTreatmentTouched] = useState(false)
    const [inspectionRequiredSoftSaveNotice, setInspectionRequiredSoftSaveNotice] = useState('')
    const [gstTreatmentSoftSaveNotice, setGstTreatmentSoftSaveNotice] = useState('')
    const [softSaveAcknowledgedKey, setSoftSaveAcknowledgedKey] = useState('')
    const [highlightInspectionRequiredField, setHighlightInspectionRequiredField] = useState(false)
    const [highlightGstTreatmentField, setHighlightGstTreatmentField] = useState(false)
    const inspectionRequiredTriggerRef = useRef(null)
    const gstTreatmentTriggerRef = useRef(null)
    const inspectionRequiredHighlightTimeoutRef = useRef(null)
    const gstTreatmentHighlightTimeoutRef = useRef(null)
    const selectableVendors = editMode ? vendors : vendors.filter(isActiveParty)

    // Filter work orders - exclude completed/commercially closed WOs from new vendor-job linking
    const filteredWorkOrders = allWorkOrders.filter(wo =>
        !['Fulfilled', 'Draft', 'Cancelled'].includes(wo.wo_status) &&
        !['Fully Delivered'].includes(wo.work_status) &&
        !['Fully Invoiced', 'Fully Paid'].includes(wo.payment_status) &&
        wo.wo_number.toLowerCase().includes(woSearch.toLowerCase())
    )

    function loadEditData() {
        setFormData({
            vendor_id: String(editingPO.vendor_id),
            vendor_name: editingPO.vendor_name,
            work_order_id: editingPO.work_order_id ? String(editingPO.work_order_id) : '',
            wo_number: editingPO.linked_wo_number || '',
            fulfillment_type: editingPO.fulfillment_type || 'job_work_our_material',
            tax_treatment: normalizeTaxTreatment(editingPO.tax_treatment),
            inspection_required: editingPO.inspection_required === true,
            po_date: toDateInputValue(editingPO.po_date),
            expected_delivery_date: toDateInputValue(editingPO.expected_delivery_date),
            delivery_address: editingPO.delivery_address || '',
            terms_conditions: editingPO.terms_conditions || '',
            notes: editingPO.notes || ''
        })
        if (editingPO.items?.length > 0) {
            setItems(editingPO.items.map(i => ({
                wo_item_id: i.wo_item_id,
                row_type: i.row_type || (i.material_id ? 'item_master' : 'plain_text'),
                material_id: i.material_id || null,
                material_code: i.material_code || '',
                item_description: i.item_description || '',
                specifications: i.specifications || '',
                unit: i.unit || 'Nos',
                quantity: formatDecimalInputValue(i.quantity, '1'),
                rate: formatDecimalInputValue(i.rate, '0'),
                amount: Number(i.amount || 0),
                gst_percent: formatDecimalInputValue(i.gst_percent, '18'),
                tax_treatment: normalizeTaxTreatment(i.tax_treatment || editingPO.tax_treatment),
                gst_amount: Number(i.gst_amount || 0),
                cgst_amount: Number(i.cgst_amount || 0),
                sgst_amount: Number(i.sgst_amount || 0),
                igst_amount: Number(i.igst_amount || 0),
                total: Number(i.total || 0),
                sac_code: i.sac_code || ''
            })))
        }
        if (editingPO.material_items?.length > 0) {
            setMaterialItems(editingPO.material_items.map(i => ({
                row_type: i.row_type || (i.material_id ? 'item_master' : 'plain_text'),
                material_id: i.material_id || null,
                material_code: i.material_code || '',
                item_description: i.item_description || '',
                specifications: i.specifications || '',
                drawing: i.drawing || '',
                unit: i.unit || 'Nos',
                quantity: formatDecimalInputValue(i.quantity, '1')
            })))
        }
    }

    useEffect(() => {
        const loadBaseData = async () => {
            try {
                const [vendorRes, workOrderRes] = await Promise.all([
                    fetch('/api/vendors'),
                    fetch('/api/workorders')
                ])
                const [vendorData, workOrderData] = await Promise.all([
                    vendorRes.json(),
                    workOrderRes.json()
                ])
                if (vendorData.success) setVendors(vendorData.data || [])
                if (workOrderData.success) setAllWorkOrders(workOrderData.data || [])
            } catch (error) {
                console.error('Error loading vendor PO dependencies:', error)
            }
        }

        loadBaseData()
        if (!editMode) {
            fetchDefaultTerms('vendor_po').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching vendor PO default terms:', error))
        }
        if (editMode && editingPO) {
            queueMicrotask(() => {
                loadEditData()
            })
        }
    }, [editMode, editingPO])

    const buildFallbackVendorAddress = (vendor) => {
        if (!vendor) return null
        const address = {
            id: 'vendor-default',
            label: 'Vendor Address',
            address_line1: vendor.address || '',
            address_line2: '',
            city: vendor.city || '',
            state: vendor.state || '',
            pincode: vendor.pincode || '',
            country: vendor.country || 'India',
            is_default: true
        }
        return formatAddressSummary(address) ? address : null
    }

    const applyVendorAddress = (address) => {
        setSelectedVendorAddressId(address?.id ? String(address.id) : '')
        setFormData(prev => ({
            ...prev,
            delivery_address: address ? formatAddressSummary(address) : ''
        }))
    }

    const fetchVendorAddresses = async (vendorId, { preserveExisting = false } = {}) => {
        const vendor = selectableVendors.find(v => String(v.id) === String(vendorId)) || vendors.find(v => String(v.id) === String(vendorId))
        setLoadingVendorAddresses(true)
        try {
            const res = await fetch(`/api/entity-addresses?entity_type=vendor&entity_id=${vendorId}`)
            const data = await res.json()
            const fallback = buildFallbackVendorAddress(vendor)
            const addresses = data.success ? (data.data || []) : []
            const options = addresses.length > 0 ? addresses : [fallback].filter(Boolean)
            setVendorAddresses(options)
            if (!preserveExisting || !formData.delivery_address) {
                applyVendorAddress(getPreferredAddress(options))
            }
        } catch (error) {
            console.error('Error fetching vendor addresses:', error)
            const fallback = buildFallbackVendorAddress(vendor)
            setVendorAddresses([fallback].filter(Boolean))
            if (!preserveExisting || !formData.delivery_address) applyVendorAddress(fallback)
        } finally {
            setLoadingVendorAddresses(false)
        }
    }

    const handleWoSelect = async (wo) => {
        setFormData({ ...formData, work_order_id: String(wo.id), wo_number: wo.wo_number })
        setWoSearch('') // Clear search to hide dropdown
    }

    const handleVendorChange = (vendorId) => {
        const vendor = selectableVendors.find(v => String(v.id) === vendorId)
        setFormData({ ...formData, vendor_id: vendorId, vendor_name: vendor?.vendor_name || '', delivery_address: '' })
        setSelectedVendorAddressId('')
        setVendorAddresses([])
        if (vendorId) fetchVendorAddresses(vendorId)
    }

    const handleVendorAddressChange = (addressId) => {
        const address = vendorAddresses.find(a => String(a.id) === String(addressId))
        applyVendorAddress(address)
    }

    useEffect(() => {
        if (!formData.vendor_id || vendors.length === 0) return
        if (vendorAddresses.length > 0) return
        fetchVendorAddresses(formData.vendor_id, { preserveExisting: editMode })
    }, [formData.vendor_id, vendors.length])

    const recalculateReceiveItem = (item, taxTreatment = formData.tax_treatment) => {
        const qty = parseFloat(item.quantity) || 0
        const rate = parseFloat(item.rate) || 0
        const amount = qty * rate
        const taxSplit = splitGst(amount, item.gst_percent, taxTreatment)
        return {
            ...item,
            tax_treatment: normalizeTaxTreatment(taxTreatment),
            amount,
            gst_amount: taxSplit.total,
            cgst_amount: taxSplit.cgst,
            sgst_amount: taxSplit.sgst,
            igst_amount: taxSplit.igst,
            total: amount + taxSplit.total
        }
    }

    const clearSoftSaveWarning = (field) => {
        setSoftSaveAcknowledgedKey('')
        if (field === 'inspection_required') {
            setInspectionRequiredTouched(true)
            setInspectionRequiredSoftSaveNotice('')
            setHighlightInspectionRequiredField(false)
            if (inspectionRequiredHighlightTimeoutRef.current) {
                window.clearTimeout(inspectionRequiredHighlightTimeoutRef.current)
                inspectionRequiredHighlightTimeoutRef.current = null
            }
        }
        if (field === 'tax_treatment') {
            setGstTreatmentTouched(true)
            setGstTreatmentSoftSaveNotice('')
            setHighlightGstTreatmentField(false)
            if (gstTreatmentHighlightTimeoutRef.current) {
                window.clearTimeout(gstTreatmentHighlightTimeoutRef.current)
                gstTreatmentHighlightTimeoutRef.current = null
            }
        }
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
                { duration: 320, easing: 'ease-in-out', iterations: 2 }
            )
        }, 220)
        timeoutRef.current = window.setTimeout(() => {
            setHighlight(false)
            timeoutRef.current = null
        }, 900)
    }

    const setTaxTreatment = (value) => {
        clearSoftSaveWarning('tax_treatment')
        const taxTreatment = normalizeTaxTreatment(value)
        setFormData({ ...formData, tax_treatment: taxTreatment })
        setItems((prevItems) => prevItems.map((item) => recalculateReceiveItem(item, taxTreatment)))
    }

    const updateItem = (index, field, value) => {
        const newItems = [...items]
        newItems[index][field] = value
        newItems[index] = recalculateReceiveItem(newItems[index])
        setItems(newItems)
    }

    const updateMaterialItem = (index, field, value) => {
        const newItems = [...materialItems]
        newItems[index][field] = value
        setMaterialItems(newItems)
    }

    const handleReceiveMaterialSelect = (index, material) => {
        const newItems = [...items]
        if (!material) {
            newItems[index] = { ...newItems[index], material_id: null, material_code: '' }
        } else {
            const hasMaterialId = !!material.material_id
            newItems[index] = {
                ...newItems[index],
                row_type: hasMaterialId ? 'item_master' : 'plain_text',
                material_id: material.material_id || null,
                material_code: material.material_code || '',
                item_description: material.material_code || material.material_name || '',
                specifications: material.material_name || newItems[index].specifications || '',
                unit: material.uom || newItems[index].unit || 'Nos',
                gst_percent: material.gst_rate ?? newItems[index].gst_percent ?? 18
            }
            newItems[index] = recalculateReceiveItem(newItems[index])
        }
        setItems(newItems)
    }

    const handleSendMaterialSelect = (index, material) => {
        const newItems = [...materialItems]
        if (!material) {
            newItems[index] = { ...newItems[index], material_id: null, material_code: '' }
        } else {
            const hasMaterialId = !!material.material_id
            newItems[index] = {
                ...newItems[index],
                row_type: hasMaterialId ? 'item_master' : 'plain_text',
                material_id: material.material_id || null,
                material_code: material.material_code || '',
                item_description: material.material_code || material.material_name || '',
                specifications: material.material_name || newItems[index].specifications || '',
                unit: material.uom || newItems[index].unit || 'Nos'
            }
        }
        setMaterialItems(newItems)
    }

    const setReceiveNotItem = (index, checked) => {
        const newItems = [...items]
        newItems[index] = {
            ...newItems[index],
            row_type: checked ? 'plain_text' : 'item_master',
            material_id: checked ? null : newItems[index].material_id,
            material_code: checked ? '' : newItems[index].material_code,
            item_description: checked ? newItems[index].item_description : '',
            specifications: checked ? newItems[index].specifications : ''
        }
        setItems(newItems)
    }

    const setSendNotItem = (index, checked) => {
        const newItems = [...materialItems]
        newItems[index] = {
            ...newItems[index],
            row_type: checked ? 'plain_text' : 'item_master',
            material_id: checked ? null : newItems[index].material_id,
            material_code: checked ? '' : newItems[index].material_code,
            item_description: checked ? newItems[index].item_description : '',
            specifications: checked ? newItems[index].specifications : ''
        }
        setMaterialItems(newItems)
    }

    const addItem = () => setItems([...items, blankReceiveItem()])
    const removeItem = (index) => items.length > 1 && setItems(items.filter((_, i) => i !== index))
    const addMaterialItem = () => setMaterialItems([...materialItems, blankMaterialItem()])
    const removeMaterialItem = (index) => materialItems.length > 1 && setMaterialItems(materialItems.filter((_, i) => i !== index))

    const subtotal = items.reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0)
    const gstTotal = items.reduce((sum, i) => sum + (parseFloat(i.gst_amount) || 0), 0)
    const cgstTotal = items.reduce((sum, i) => sum + (parseFloat(i.cgst_amount) || 0), 0)
    const sgstTotal = items.reduce((sum, i) => sum + (parseFloat(i.sgst_amount) || 0), 0)
    const igstTotal = items.reduce((sum, i) => sum + (parseFloat(i.igst_amount) || 0), 0)
    const grandTotal = subtotal + gstTotal
    const showNotice = (message, title = 'Vendor PO', tone = 'warning') => {
        setNotice({ title, message, tone })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!formData.vendor_id) { showNotice('Please select a vendor before saving.'); return }
        if (items.length === 0 || !items[0].item_description) { showNotice('Add at least one item to receive before saving.'); return }
        if (formData.fulfillment_type === 'job_work_our_material' && (materialItems.length === 0 || !materialItems.some(i => i.item_description))) {
            showNotice('Add at least one material to send for Job Work with Our Material.')
            return
        }

        const softSaveAttentionFields = []
        if (!editMode && !inspectionRequiredTouched) {
            softSaveAttentionFields.push('inspection_required')
        }
        if (!editMode && !gstTreatmentTouched) {
            softSaveAttentionFields.push('tax_treatment')
        }
        const softSaveAttentionKey = softSaveAttentionFields.join('|')
        if (softSaveAttentionFields.length && softSaveAcknowledgedKey !== softSaveAttentionKey) {
            setSoftSaveAcknowledgedKey(softSaveAttentionKey)
            setInspectionRequiredSoftSaveNotice(
                softSaveAttentionFields.includes('inspection_required')
                    ? 'Inspection Required is still on the default "Yes" selection. If that is intentional, click Save again to continue.'
                    : ''
            )
            setGstTreatmentSoftSaveNotice(
                softSaveAttentionFields.includes('tax_treatment')
                    ? 'GST Treatment is still on the default "CGST + SGST" selection. If that is intentional, click Save again to continue.'
                    : ''
            )
            if (softSaveAttentionFields.includes('inspection_required')) {
                pulseSoftSaveField(inspectionRequiredTriggerRef, setHighlightInspectionRequiredField, inspectionRequiredHighlightTimeoutRef)
            }
            if (softSaveAttentionFields.includes('tax_treatment')) {
                pulseSoftSaveField(gstTreatmentTriggerRef, setHighlightGstTreatmentField, gstTreatmentHighlightTimeoutRef)
            }
            return
        }

        setInspectionRequiredSoftSaveNotice('')
        setGstTreatmentSoftSaveNotice('')

        setLoading(true)
        try {
            const payload = {
                ...formData,
                work_order_id: formData.work_order_id || null,
                expected_delivery_date: formData.expected_delivery_date || null,
                items: items.map(i => ({
                    ...i,
                    tax_treatment: normalizeTaxTreatment(formData.tax_treatment),
                    amount: parseFloat(i.amount) || 0,
                    gst_amount: parseFloat(i.gst_amount) || 0,
                    cgst_amount: parseFloat(i.cgst_amount) || 0,
                    sgst_amount: parseFloat(i.sgst_amount) || 0,
                    igst_amount: parseFloat(i.igst_amount) || 0,
                    total: parseFloat(i.total) || 0
                })),
                material_items: formData.fulfillment_type === 'job_work_our_material'
                    ? materialItems.filter(i => i.item_description).map(i => ({ ...i, quantity: parseFloat(i.quantity) || 0 }))
                    : []
            }
            const url = editMode ? `/api/vendor-purchase-orders/${editingPO.id}` : '/api/vendor-purchase-orders'
            const res = await fetch(url, { method: editMode ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
            const data = await res.json()
            if (data.success) { onSave() }
            else showNotice(data.error || 'Unable to save Vendor PO.', 'Could not save Vendor PO', 'danger')
        } catch (error) { console.error('Error:', error); showNotice('The server did not complete the request.', 'Could not save Vendor PO', 'danger') }
        setLoading(false)
    }

    const formatCurrency = (amt) => formatSmartCurrency(amt)

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                        <Button type="button" onClick={onCancel} className="mb-2 bg-slate-900 text-white transition-all hover:bg-slate-800">
                            <ArrowLeft size={16} className="mr-2" /> Back
                        </Button>
                        <div className="erp-vpo-kicker">
                            <ClipboardList size={14} />
                            Vendor Operations
                        </div>
                        <h1 className="mt-3 text-2xl font-semibold text-slate-950">{editMode ? 'Edit Vendor PO' : 'Create Vendor PO'}</h1>
                        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                            Define what the vendor will receive, what we expect back, and how inspection will control final quantities.
                        </p>
                    </div>
                    <div className="erp-vpo-metric-strip grid min-w-full rounded-lg sm:min-w-[520px] sm:grid-cols-3">
                        <div className="px-4 py-3">
                            <div className="text-[11px] font-semibold uppercase text-slate-500">Vendor</div>
                            <div className="mt-1 truncate text-sm font-bold text-slate-950">{formData.vendor_name || 'Not selected'}</div>
                        </div>
                        <div className="border-t border-slate-200 px-4 py-3 sm:border-l sm:border-t-0">
                            <div className="text-[11px] font-semibold uppercase text-slate-500">Workflow</div>
                            <div className="mt-1 text-sm font-bold text-slate-950">{formData.fulfillment_type === 'vendor_own_material' ? 'Vendor Own Material' : 'Our Material'}</div>
                        </div>
                        <div className="border-t border-slate-200 px-4 py-3 sm:border-l sm:border-t-0">
                            <div className="text-[11px] font-semibold uppercase text-slate-500">Grand Total</div>
                            <div className="erp-numeric mt-1 text-lg font-black text-cyan-800">{formatCurrency(grandTotal)}</div>
                        </div>
                    </div>
                </div>
            </div>

            <TooltipProvider>
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>Basic Details</CardTitle></CardHeader>
                    <CardContent>
                        <div className="erp-field-grid">
                            <div>
                                <Label className="flex items-center gap-1">Vendor *
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Select the vendor for job work</TooltipContent></Tooltip>
                                </Label>
                                <div className="mt-1">
                                    <SearchablePicker
                                        items={selectableVendors}
                                        value={formData.vendor_id}
                                        placeholder="Search vendor"
                                        searchPlaceholder="Search vendors"
                                        onSelect={(value) => handleVendorChange(value)}
                                        getLabel={(item) => item.vendor_name}
                                        getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''}`}
                                        getSubtext={(item) => item.vendor_code || ''}
                                        disabled={editMode}
                                    />
                                </div>
                            </div>
                            <div className="relative">
                                <Label className="flex items-center gap-1">Link to Work Order (Optional)
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent className="max-w-xs">Link to a Customer Work Order to auto-fetch line items. Closed work orders are excluded, including Fully Delivered, Fully Invoiced, and Fully Paid.</TooltipContent></Tooltip>
                                </Label>
                                <div className="relative mt-1">
                                    <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                                    <Input
                                        value={woSearch}
                                        onChange={(e) => setWoSearch(e.target.value)}
                                        placeholder="Type to search WO (e.g., WO-2026-0001)..."
                                        className="pl-10"
                                    />
                                </div>
                                {woSearch && (
                                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                        {filteredWorkOrders.length > 0 ? (
                                            filteredWorkOrders.slice(0, 10).map(wo => (
                                                <div key={wo.id} className="p-3 hover:bg-slate-100 cursor-pointer border-b" onClick={() => handleWoSelect(wo)}>
                                                    <div className="font-medium text-blue-600">{wo.wo_number}</div>
                                                    <div className="text-sm text-slate-500">{wo.customer_name}</div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-4 py-2 text-slate-500">No work orders found</div>
                                        )}
                                    </div>
                                )}
                                {formData.wo_number && <div className="mt-1 text-sm text-green-600 flex items-center gap-1"><Link size={12} /> Linked to {formData.wo_number}</div>}
                            </div>
                            <div>
                                <Label>PO Date *</Label>
                                <Input type="date" value={formData.po_date} onChange={(e) => setFormData({ ...formData, po_date: e.target.value })} className="mt-1" />
                            </div>
                            <div>
                                <Label className="flex items-center gap-1">PO Fulfillment Type *
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent className="max-w-xs">Choose whether the vendor works on your material or supplies/returns using their own material. This controls outward/inward GRN workflow.</TooltipContent></Tooltip>
                                </Label>
                                <Select value={formData.fulfillment_type} onValueChange={(value) => setFormData({ ...formData, fulfillment_type: value })}>
                                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="job_work_our_material">Job Work with Our Material</SelectItem>
                                        <SelectItem value="vendor_own_material">Vendor Own Material</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label className="flex items-center gap-1">GST Treatment
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent className="max-w-xs">Choose whether this Vendor PO uses CGST+SGST, IGST, or no GST. Vendor invoices will inherit this treatment from the PO.</TooltipContent></Tooltip>
                                </Label>
                                <Select value={formData.tax_treatment || 'intra_state'} onValueChange={setTaxTreatment}>
                                    <SelectTrigger
                                        ref={gstTreatmentTriggerRef}
                                        className={`mt-1 ${highlightGstTreatmentField ? 'border-amber-400 ring-2 ring-amber-200 transition-all' : ''}`}
                                    >
                                        <SelectValue placeholder="Select GST treatment" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="intra_state">CGST + SGST</SelectItem>
                                        <SelectItem value="inter_state">IGST</SelectItem>
                                        <SelectItem value="exempt">Exempt / No GST</SelectItem>
                                    </SelectContent>
                                </Select>
                                {!editMode && gstTreatmentSoftSaveNotice && (
                                    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                                        {gstTreatmentSoftSaveNotice}
                                    </div>
                                )}
                            </div>
                            <div>
                                <Label className="flex items-center gap-1">Inspection Required
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent className="max-w-xs">If enabled, linked vendor GRNs will use inspection reports and only accepted quantity will count in sent or received balances.</TooltipContent></Tooltip>
                                </Label>
                                <Select
                                    value={formData.inspection_required ? 'yes' : 'no'}
                                    onValueChange={(value) => {
                                        clearSoftSaveWarning('inspection_required')
                                        setFormData({ ...formData, inspection_required: value === 'yes' })
                                    }}
                                >
                                    <SelectTrigger
                                        ref={inspectionRequiredTriggerRef}
                                        className={`mt-1 ${highlightInspectionRequiredField ? 'border-amber-400 ring-2 ring-amber-200 transition-all' : ''}`}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="no">No</SelectItem>
                                        <SelectItem value="yes">Yes</SelectItem>
                                    </SelectContent>
                                </Select>
                                {!editMode && inspectionRequiredSoftSaveNotice && (
                                    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                                        {inspectionRequiredSoftSaveNotice}
                                    </div>
                                )}
                            </div>
                            <div>
                                <Label>Expected Delivery Date</Label>
                                <Input type="date" value={formData.expected_delivery_date} onChange={(e) => setFormData({ ...formData, expected_delivery_date: e.target.value })} className="mt-1" />
                            </div>
                            <div className="md:col-span-2">
                                <Label>Vendor Address</Label>
                                <Select
                                    value={selectedVendorAddressId}
                                    onValueChange={handleVendorAddressChange}
                                    disabled={!formData.vendor_id || loadingVendorAddresses}
                                >
                                    <SelectTrigger className="mt-1">
                                        <SelectValue placeholder={loadingVendorAddresses ? 'Loading addresses...' : 'Select vendor address'} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {vendorAddresses.map(address => (
                                            <SelectItem key={address.id || getAddressLabel(address)} value={String(address.id || getAddressLabel(address))}>
                                                {getAddressLabel(address, 'Vendor Address')}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {formData.delivery_address && (
                                    <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                                        {formData.delivery_address}
                                    </div>
                                )}
                            </div>
                            <div className="md:col-span-3">
                                <div className="erp-vpo-info-strip rounded-lg px-4 py-3 text-sm">
                                    {formData.fulfillment_type === 'vendor_own_material'
                                        ? 'Vendor Own Material: You can receive directly through Vendor Inward GRN. Vendor Outward GRN is not required or allowed for this PO.'
                                        : 'Job Work with Our Material: Send material through Vendor Outward GRN first, then receive processed material through Vendor Inward GRN.'}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {formData.fulfillment_type === 'job_work_our_material' && (
                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle>Materials to Send</CardTitle>
                            <Button type="button" variant="outline" onClick={addMaterialItem}><Plus size={14} className="mr-1" /> Add Material</Button>
                        </CardHeader>
                        <CardContent>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1080px] text-sm">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="p-2 text-left w-8">#</th>
                                            <th className="p-2 text-left min-w-[360px]">Item / Material</th>
                                            <th className="p-2 text-center w-28">Not Item</th>
                                            <th className="p-2 text-left">Description</th>
                                            <th className="p-2 text-left">Drawing</th>
                                            <th className="p-2 text-left w-24">Unit</th>
                                            <th className="p-2 text-right w-28">Qty to Send</th>
                                            <th className="p-2 w-10"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {materialItems.map((item, idx) => (
                                            <tr key={idx} className="align-top hover:bg-gray-50">
                                                <td className="p-2 text-center text-slate-500">{idx + 1}</td>
                                                <td className="p-2 min-w-[360px]">
                                                    {item.row_type === 'item_master' ? (
                                                        <MaterialAutocomplete
                                                            value={item.material_id ? { id: item.material_id, name: item.specifications || item.item_description, material_code: item.material_code, uom: item.unit } : null}
                                                            onSelect={(material) => handleSendMaterialSelect(idx, material)}
                                                            placeholder="Search material..."
                                                        />
                                                    ) : (
                                                        <Input value={item.item_description} onChange={(e) => updateMaterialItem(idx, 'item_description', e.target.value)} placeholder="Material name" />
                                                    )}
                                                </td>
                                                <td className="p-2 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={item.row_type === 'plain_text'}
                                                        onChange={(e) => setSendNotItem(idx, e.target.checked)}
                                                        className="h-4 w-4 rounded border-slate-300"
                                                    />
                                                </td>
                                                <td className="p-2"><Input value={item.specifications} onChange={(e) => updateMaterialItem(idx, 'specifications', e.target.value)} placeholder="Description" /></td>
                                                <td className="p-2"><Input value={item.drawing || ''} onChange={(e) => updateMaterialItem(idx, 'drawing', e.target.value)} placeholder="Drawing" /></td>
                                                <td className="p-2"><Input value={item.unit} onChange={(e) => updateMaterialItem(idx, 'unit', e.target.value)} placeholder="Unit" /></td>
                                                <td className="p-2"><Input type="number" step="0.001" value={item.quantity} onChange={(e) => updateMaterialItem(idx, 'quantity', e.target.value)} placeholder="1" className="text-right" /></td>
                                                <td className="p-2"><Button type="button" variant="ghost" size="sm" onClick={() => removeMaterialItem(idx)}><Trash2 size={14} className="text-red-500" /></Button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-xs text-slate-500 mt-2">Unchecked rows search Item Master and reduce inventory when Vendor Outward GRN is posted. Check Not Item for document-only text rows.</p>
                        </CardContent>
                    </Card>
                )}

                {/* Line Items */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Items to Receive</CardTitle>
                        <Button type="button" variant="outline" onClick={addItem}><Plus size={14} className="mr-1" /> Add Item</Button>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1080px] text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-2 text-left w-8">#</th>
                                        <th className="p-2 text-left min-w-[360px]">Item Code</th>
                                        <th className="p-2 text-center w-28">Not Item</th>
                                        <th className="p-2 text-left">Description</th>
                                        <th className="p-2 text-left w-24">Unit</th>
                                        <th className="p-2 text-right w-20">Qty</th>
                                        <th className="p-2 text-right w-28">Rate</th>
                                        <th className="p-2 text-right w-28">Amount</th>
                                        <th className="p-2 text-right w-20">GST %</th>
                                        <th className="p-2 text-right w-28">Total</th>
                                        <th className="p-2 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {items.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-gray-50">
                                            <td className="p-2 text-center text-slate-500">{idx + 1}</td>
                                            <td className="p-2 min-w-[360px]">
                                                {item.row_type === 'item_master' ? (
                                                    <MaterialAutocomplete
                                                        value={item.material_id ? { id: item.material_id, name: item.specifications || item.item_description, material_code: item.material_code, uom: item.unit } : null}
                                                        onSelect={(material) => handleReceiveMaterialSelect(idx, material)}
                                                        placeholder="Search item..."
                                                    />
                                                ) : (
                                                    <Input value={item.item_description} onChange={(e) => updateItem(idx, 'item_description', e.target.value)} placeholder="Item code" />
                                                )}
                                            </td>
                                            <td className="p-2 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={item.row_type === 'plain_text'}
                                                    onChange={(e) => setReceiveNotItem(idx, e.target.checked)}
                                                    className="h-4 w-4 rounded border-slate-300"
                                                />
                                            </td>
                                            <td className="p-2"><Input value={item.specifications} onChange={(e) => updateItem(idx, 'specifications', e.target.value)} placeholder="Description" /></td>
                                            <td className="p-2"><Input value={item.unit} onChange={(e) => updateItem(idx, 'unit', e.target.value)} placeholder="Unit" /></td>
                                            <td className="p-2"><Input type="number" value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} placeholder="1" className="text-right" /></td>
                                            <td className="p-2"><Input type="number" value={item.rate} onChange={(e) => updateItem(idx, 'rate', e.target.value)} placeholder="0" className="text-right" /></td>
                                            <td className="p-2 text-right font-medium">{formatCurrency(item.amount || 0)}</td>
                                            <td className="p-2"><Input type="number" value={item.gst_percent} onChange={(e) => updateItem(idx, 'gst_percent', e.target.value)} className="text-right w-16" /></td>
                                            <td className="p-2 text-right font-semibold text-green-600">{formatCurrency(item.total || 0)}</td>
                                            <td className="p-2"><Button type="button" variant="ghost" size="sm" onClick={() => removeItem(idx)}><Trash2 size={14} className="text-red-500" /></Button></td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-slate-50">
                                    <tr><td colSpan={7} className="p-3 text-right font-medium">Subtotal:</td><td className="p-3 text-right font-semibold">{formatCurrency(subtotal)}</td><td colSpan={3}></td></tr>
                                    <tr><td colSpan={7} className="p-3 text-right font-medium">GST:</td><td className="p-3 text-right">{formatCurrency(gstTotal)}</td><td colSpan={3}></td></tr>
                                    <tr><td colSpan={7} className="p-3 text-right text-xs text-slate-500">GST Breakup:</td><td className="p-3 text-right text-xs text-slate-500">{formData.tax_treatment === 'inter_state' ? `IGST ${formatCurrency(igstTotal)}` : formData.tax_treatment === 'exempt' ? 'No GST' : `CGST ${formatCurrency(cgstTotal)} + SGST ${formatCurrency(sgstTotal)}`}</td><td colSpan={3}></td></tr>
                                    <tr className="text-lg"><td colSpan={7} className="p-3 text-right font-bold">Grand Total:</td><td className="p-3 text-right font-bold text-green-600">{formatCurrency(grandTotal)}</td><td colSpan={3}></td></tr>
                                </tfoot>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardContent className="pt-6">
                        <Label>Terms & Conditions</Label>
                        <Textarea value={formData.terms_conditions} onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })} className="mt-1" rows={3} />
                        <Label className="mt-4 block">Notes</Label>
                        <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="mt-1" rows={2} />
                    </CardContent>
                </Card>
            </TooltipProvider>

            <div className="flex justify-start gap-3 rounded-xl bg-white p-6 shadow-sm">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{loading ? 'Saving...' : 'Save PO'}</Button>
            </div>
            <FeedbackDialog
                open={Boolean(notice)}
                onOpenChange={() => setNotice(null)}
                title={notice?.title}
                message={notice?.message}
                tone={notice?.tone || 'warning'}
            />
        </form>
    )
}

