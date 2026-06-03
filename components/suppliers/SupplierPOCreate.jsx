'use client'
import { useState, useEffect, useRef } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Save, Plus, Trash2, X, FileText, Package, HelpCircle } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import MaterialAutocomplete from '@/components/bom/MaterialAutocomplete'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import DocumentPageHeader from '@/components/ui/document-page-header'
import { buildGstBreakdownRows } from '@/lib/gst-breakdown'

function isActiveParty(record) {
    const activeFlag = record?.is_active ?? record?.active
    if (typeof activeFlag === 'boolean') return activeFlag
    const status = String(record?.status ?? record?.supplier_status ?? '').trim().toLowerCase()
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

export default function SupplierPOCreate({ onSave, onCancel, editMode = false, editingPO = null }) {
    const createGeneralItem = () => ({
        item_name: '',
        description: '',
        hsn_code: '',
        quantity: '',
        unit: 'Nos',
        rate: '',
        gst_percent: '18',
        source_type: 'GENERAL',
        material_id: null,
        material_code: '',
        new_material: null,
        ui_error: '',
        max_allowed_qty: null,
        suggested_qty: null,
        required_qty: null,
        allocated_stock_qty: null,
        already_ordered_qty: null,
        restrict_to_pending_qty: true
    })

    const formatQty = (value) => {
        const numeric = Number(value)
        if (!Number.isFinite(numeric)) return ''
        return numeric % 1 === 0 ? String(numeric) : numeric.toFixed(3).replace(/\.?0+$/, '')
    }

    const hasMeaningfulManualContent = (item) => {
        if (!item || item.source_type === 'BOM') return false
        return Boolean(
            item.material_id ||
            item.new_material ||
            item.item_name?.trim() ||
            item.description?.trim() ||
            item.hsn_code?.trim() ||
            item.quantity ||
            item.rate
        )
    }

    const getBomQuantityLimit = (item) => {
        if (!item || item.source_type !== 'BOM') return null
        const requiredBalance = Number(item.max_allowed_qty)
        const pendingQty = Number(item.suggested_qty)
        if (item.restrict_to_pending_qty !== false && Number.isFinite(pendingQty)) {
            return Math.max(0, pendingQty)
        }
        if (Number.isFinite(requiredBalance)) {
            return Math.max(0, requiredBalance)
        }
        return null
    }

    const buildBomClampMessage = (maxAllowedQty, item) => {
        if (item?.restrict_to_pending_qty !== false) {
            return `Restricted to pending purchase qty ${formatQty(maxAllowedQty)}. Turn off "Restrict to pending" to order up to the BOM required balance.`
        }
        return `Max quantity allowed is ${formatQty(maxAllowedQty)} because the BOM required balance cannot be exceeded.`
    }

    const removeBomImportedItems = (currentItems) => {
        const manualItems = (currentItems || []).filter((item) => item.source_type !== 'BOM')
        return manualItems.length ? manualItems : [createGeneralItem()]
    }

    const [suppliers, setSuppliers] = useState([])
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        supplier_id: '',
        po_date: todayDateInput(),
        tax_treatment: 'intra_state',
        inspection_required: true,
        expected_delivery_date: '',
        payment_terms: '',
        terms_conditions: '',
        notes: ''
    })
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
    const [items, setItems] = useState([createGeneralItem()])
    const selectableSuppliers = editMode ? suppliers : suppliers.filter(isActiveParty)

    // Work Order Selection - like Invoice module
    const [allWorkOrders, setAllWorkOrders] = useState([])
    const [selectedWorkOrders, setSelectedWorkOrders] = useState([])
    const [woInput, setWoInput] = useState('')

    // BOM Import
    const [bomSearch, setBomSearch] = useState('')
    const [bomResults, setBomResults] = useState([])
    const [selectedBOMs, setSelectedBOMs] = useState([])
    const [bomLoading, setBomLoading] = useState(false)

    useEffect(() => {
        const loadBaseData = async () => {
            try {
                const [supplierRes, workOrderRes] = await Promise.all([
                    fetch('/api/suppliers'),
                    fetch('/api/workorders')
                ])
                const [supplierData, workOrderData] = await Promise.all([
                    supplierRes.json(),
                    workOrderRes.json()
                ])
                if (supplierData.success) setSuppliers(supplierData.data || [])
                if (workOrderData.success) setAllWorkOrders(workOrderData.data || [])
            } catch (error) {
                console.error('Error loading supplier PO dependencies:', error)
            }
        }

        loadBaseData()
        if (!editMode) {
            fetchDefaultTerms('supplier_po').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching supplier PO default terms:', error))
        }
    }, [])

    // Load edit data after suppliers are loaded
    useEffect(() => {
        let cancelled = false

        const loadEditState = async () => {
            if (!(editMode && editingPO && suppliers.length > 0)) {
                return
            }

            const loadedItems = (editingPO.items || []).map(item => ({
                ...item,
                gst_percent: String(item.gst_percent || '18'),
                ui_error: '',
                max_allowed_qty: item.source_type === 'BOM' ? Number(item.quantity || 0) : null,
                suggested_qty: item.source_type === 'BOM' ? Number(item.quantity || 0) : null,
                required_qty: item.source_type === 'BOM' ? Number(item.quantity || 0) : null,
                allocated_stock_qty: null,
                already_ordered_qty: null,
                restrict_to_pending_qty: false
            }))

            if (cancelled) return

            setFormData({
                supplier_id: String(editingPO.supplier_id),
                po_date: toDateInputValue(editingPO.po_date),
                tax_treatment: normalizeTaxTreatment(editingPO.tax_treatment),
                inspection_required: editingPO.inspection_required === true,
                expected_delivery_date: toDateInputValue(editingPO.expected_delivery_date),
                payment_terms: editingPO.payment_terms || '',
                terms_conditions: editingPO.terms_conditions || '',
                notes: editingPO.notes || ''
            })
            setItems(loadedItems.length > 0 ? loadedItems : [createGeneralItem()])
            setSelectedWorkOrders((editingPO.linked_work_orders || []).slice(0, 1))

            const firstBomId = loadedItems.find((item) => Number(item.bom_id) > 0)?.bom_id
            if (!firstBomId) {
                setSelectedBOMs([])
                return
            }

            try {
                const res = await fetch(`/api/boms/${firstBomId}/items-for-po`)
                const data = await res.json()
                if (!cancelled && data.success && data.data?.bom) {
                    setSelectedBOMs([data.data.bom])
                }
            } catch (error) {
                console.error('Error loading linked BOM details:', error)
                if (!cancelled) {
                    setSelectedBOMs([{ id: Number(firstBomId), bom_number: `BOM-${firstBomId}` }])
                }
            }
        }

        loadEditState()

        return () => {
            cancelled = true
        }
    }, [editMode, editingPO, suppliers])

    const selectWorkOrder = (wo) => {
        const selectedBom = selectedBOMs[0]
        setSelectedWorkOrders(wo ? [wo] : [])
        setWoInput('')
        if (selectedBom && Number(selectedBom.work_order_id) !== Number(wo?.id)) {
            setSelectedBOMs([])
            setBomSearch('')
            setBomResults([])
            setItems(prev => removeBomImportedItems(prev))
        }
    }

    const removeWorkOrder = (woId) => {
        setSelectedWorkOrders(selectedWorkOrders.filter(wo => wo.id !== woId))
        if (selectedBOMs.length > 0) {
            setSelectedBOMs([])
            setBomSearch('')
            setBomResults([])
            setItems(prev => removeBomImportedItems(prev))
        }
    }

    // Filter work orders based on input
    const filteredWorkOrders = allWorkOrders.filter(wo =>
        wo.wo_status !== 'Cancelled' &&
        wo.wo_number.toLowerCase().includes(woInput.toLowerCase()) &&
        !selectedWorkOrders.find(s => s.id === wo.id)
    )

    // BOM Search
    const searchBOMs = async (query) => {
        setBomSearch(query)
        if (!query || query.length < 2) {
            setBomResults([])
            return
        }
        setBomLoading(true)
        try {
            const res = await fetch(`/api/boms/search-for-po?q=${encodeURIComponent(query)}`)
            const data = await res.json()
            if (data.success) {
                setBomResults(data.data.filter(b => !selectedBOMs.find(s => s.id === b.id)))
            }
        } catch (error) {
            console.error('Error searching BOMs:', error)
        }
        setBomLoading(false)
    }

    const removeBOM = (bomId) => {
        setSelectedBOMs(selectedBOMs.filter(b => b.id !== bomId))
        setSelectedWorkOrders([])
        setBomSearch('')
        setBomResults([])
        setItems(prev => removeBomImportedItems(prev))
    }

    const selectBOM = async (bom) => {
        try {
            const res = await fetch(`/api/boms/${bom.id}/items-for-po`)
            const data = await res.json()
            if (data.success && data.data.items.length > 0) {
                const bomHeader = data.data.bom
                const newItems = data.data.items.map(item => ({
                    ...(() => {
                        const suggestedQty = Number(item.pending_qty || 0)
                        const maxOrderQty = Number(item.max_order_qty || item.required_qty || item.quantity || 0)
                        return {
                            quantity: formatQty(suggestedQty > 0 ? suggestedQty : maxOrderQty),
                            max_allowed_qty: maxOrderQty,
                            suggested_qty: suggestedQty,
                            required_qty: Number(item.required_qty || item.quantity || 0),
                            allocated_stock_qty: Number(item.allocated_stock_qty || 0),
                            already_ordered_qty: Number(item.already_ordered_qty || 0),
                            restrict_to_pending_qty: suggestedQty > 0
                        }
                    })(),
                    item_name: item.item_name,
                    description: '',
                    hsn_code: item.hsn_code || '',
                    unit: item.unit || 'Nos',
                    rate: item.rate || '',
                    gst_percent: item.gst_percent !== null && item.gst_percent !== undefined && item.gst_percent !== ''
                        ? String(item.gst_percent)
                        : '',
                    source_type: 'BOM',
                    source_ref_id: item.bom_item_id,
                    work_order_id: bomHeader.work_order_id,
                    bom_id: bomHeader.id,
                    bom_item_id: item.bom_item_id,
                    material_id: item.material_id,
                    material_code: item.material_code,
                    ui_error: ''
                }))
                setItems(prevItems => {
                    const manualItems = prevItems.filter(item => item.source_type !== 'BOM')
                    const shouldKeepManualItems = manualItems.some(hasMeaningfulManualContent)
                    return shouldKeepManualItems ? [...manualItems, ...newItems] : newItems
                })

                const newWO = bomHeader.work_order_id ? [{
                    id: bomHeader.work_order_id,
                    wo_number: bomHeader.wo_number,
                    customer_name: bomHeader.customer_name
                }] : []

                setSelectedBOMs([bom])
                setSelectedWorkOrders(newWO)
                setBomSearch('')
                setBomResults([])
            } else {
                toast.info(data.data?.blocked_reason || 'All BOM materials are already covered by stock allocation or supplier POs. No pending items are available to import.')
            }
        } catch (error) {
            console.error('Error importing BOM items:', error)
            toast.error(error.message || 'Error importing BOM items')
        }
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const addItem = () => {
        setItems([...items, createGeneralItem()])
    }

    const removeItem = (index) => {
        if (items.length > 1) {
            setItems(items.filter((_, i) => i !== index))
        }
    }

    const updateItem = (index, field, value) => {
        setItems((prevItems) => {
            const updated = [...prevItems]
            const existingItem = updated[index]
            if (!existingItem) {
                return prevItems
            }

            if (field === 'quantity' && existingItem.source_type === 'BOM') {
                if (value === '') {
                    updated[index] = {
                        ...existingItem,
                        quantity: '',
                        ui_error: ''
                    }
                    return updated
                }

                const parsedValue = Number(value)
                const maxAllowedQty = getBomQuantityLimit(existingItem)

                if (Number.isFinite(parsedValue) && Number.isFinite(Number(maxAllowedQty)) && parsedValue > maxAllowedQty) {
                    updated[index] = {
                        ...existingItem,
                        quantity: formatQty(maxAllowedQty),
                        ui_error: buildBomClampMessage(maxAllowedQty, existingItem)
                    }
                    return updated
                }

                updated[index] = {
                    ...existingItem,
                    quantity: value,
                    ui_error: ''
                }
                return updated
            }

            if (field === 'restrict_to_pending_qty' && existingItem.source_type === 'BOM') {
                const nextItem = {
                    ...existingItem,
                    restrict_to_pending_qty: value,
                    ui_error: ''
                }
                const maxAllowedQty = getBomQuantityLimit(nextItem)
                const parsedQty = Number(nextItem.quantity)
                if (Number.isFinite(parsedQty) && Number.isFinite(Number(maxAllowedQty)) && parsedQty > maxAllowedQty) {
                    nextItem.quantity = formatQty(maxAllowedQty)
                    nextItem.ui_error = buildBomClampMessage(maxAllowedQty, nextItem)
                }
                updated[index] = nextItem
                return updated
            }

            updated[index] = {
                ...existingItem,
                [field]: value
            }
            return updated
        })
    }

    const handleMaterialSelect = (index, material) => {
        const updated = [...items]

        if (!material) {
            updated[index] = {
                ...updated[index],
                material_id: null,
                material_code: '',
                new_material: null,
                item_name: '',
                hsn_code: '',
                unit: 'Nos',
                gst_percent: '18'
            }
            setItems(updated)
            return
        }

        updated[index] = {
            ...updated[index],
            material_id: material.material_id || material.id || null,
            material_code: material.material_code || '',
            new_material: material.new_material || null,
            item_name: material.material_name || material.name || '',
            hsn_code: material.hsn_code || '',
            unit: material.uom || 'Nos',
            gst_percent: String(material.gst_rate || material.gst_percent || updated[index].gst_percent || '18')
        }

        setItems(updated)
    }

    const calculateItemAmount = (item) => {
        const qty = parseFloat(item.quantity) || 0
        const rate = parseFloat(item.rate) || 0
        return qty * rate
    }

    const calculateItemGST = (item) => {
        const amount = calculateItemAmount(item)
        return splitGst(amount, item.gst_percent, formData.tax_treatment).total
    }

    const calculateTotals = () => {
        let subtotal = 0
        let gstTotal = 0
        let cgstTotal = 0
        let sgstTotal = 0
        let igstTotal = 0
        items.forEach(item => {
            const amount = calculateItemAmount(item)
            const split = splitGst(amount, item.gst_percent, formData.tax_treatment)
            subtotal += amount
            gstTotal += split.total
            cgstTotal += split.cgst
            sgstTotal += split.sgst
            igstTotal += split.igst
        })
        return {
            subtotal,
            gstTotal,
            cgstTotal,
            sgstTotal,
            igstTotal,
            taxBreakdownRows: buildGstBreakdownRows(items, formData.tax_treatment),
            grandTotal: subtotal + gstTotal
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

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!formData.supplier_id || !formData.po_date) {
            toast.info('Please select a supplier and PO date')
            return
        }

        const validItems = items.filter(item => item.item_name && item.quantity && item.rate)
        if (validItems.length === 0) {
            toast.info('Please add at least one item with name, quantity and rate')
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
            const url = editMode
                ? `/api/supplier-purchase-orders/${editingPO.id}`
                : '/api/supplier-purchase-orders'

            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    tax_treatment: normalizeTaxTreatment(formData.tax_treatment),
                    items: validItems.map((item) => ({
                        ...item,
                        tax_treatment: normalizeTaxTreatment(formData.tax_treatment)
                    })),
                    work_order_ids: selectedWorkOrders.map(wo => wo.id)
                })
            })
            const data = await res.json()

            if (data.success) {
                toast.success(data.message || 'PO saved successfully')
                onSave()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error saving PO:', error)
            toast.error(error.message || 'Error saving PO')
        }
        setLoading(false)
    }

    const totals = calculateTotals()

    return (
        <div className="space-y-6">
            <DocumentPageHeader
                onBack={onCancel}
                kicker="Supplier Purchase Order"
                kickerIcon={Package}
                title={editMode ? `Edit ${editingPO?.po_number}` : 'Create Supplier Purchase Order'}
                subtitle="Raise supplier-facing purchase orders with linked BOM sourcing, a cleaner work-order context, and a clearer commercial summary."
                metrics={[
                    {
                        label: 'Supplier',
                        value: selectableSuppliers.find((supplier) => String(supplier.id) === String(formData.supplier_id))?.supplier_name || 'Not selected'
                    },
                    {
                        label: 'Linked WO',
                        value: selectedWorkOrders[0]?.wo_number || 'Not linked'
                    },
                    {
                        label: 'Items',
                        value: `${items.length}`
                    },
                    {
                        label: 'Grand Total',
                        value: formatCurrency(totals.grandTotal),
                        valueClassName: 'erp-numeric text-cyan-800'
                    }
                ]}
            />

            <form onSubmit={handleSubmit}>
                <div className="space-y-6">
                    {/* PO Details */}
                    <Card className="erp-document-section p-6">
                        <h3 className="font-semibold mb-4">PO Details</h3>
                        <TooltipProvider>
                            <div className="grid grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                        Supplier <span className="text-red-500">*</span>
                                        <Tooltip>
                                            <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                            <TooltipContent>Supplier who will fulfill this purchase order</TooltipContent>
                                        </Tooltip>
                                    </label>
                                    <SearchablePicker
                                        items={selectableSuppliers}
                                        value={formData.supplier_id}
                                        placeholder="Search supplier"
                                        searchPlaceholder="Search suppliers"
                                        onSelect={(value) => setFormData({ ...formData, supplier_id: value })}
                                        getLabel={(item) => item.supplier_name}
                                        getSearchText={(item) => `${item.supplier_name || ''} ${item.supplier_code || ''}`}
                                        getSubtext={(item) => item.supplier_code || ''}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                        PO Date <span className="text-red-500">*</span>
                                        <Tooltip>
                                            <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                            <TooltipContent>Date of purchase order creation</TooltipContent>
                                        </Tooltip>
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.po_date}
                                        onChange={(e) => setFormData({ ...formData, po_date: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                        Inspection Required
                                        <Tooltip>
                                            <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                            <TooltipContent>If enabled, linked supplier GRNs will use inspection reports and only accepted quantity will count in received balances and inventory.</TooltipContent>
                                        </Tooltip>
                                    </label>
                                    <Select
                                        value={formData.inspection_required ? 'yes' : 'no'}
                                        onValueChange={(value) => {
                                            clearSoftSaveWarning('inspection_required')
                                            setFormData({ ...formData, inspection_required: value === 'yes' })
                                        }}
                                    >
                                        <SelectTrigger
                                            ref={inspectionRequiredTriggerRef}
                                            className={highlightInspectionRequiredField ? 'border-amber-400 ring-2 ring-amber-200 transition-all' : ''}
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
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                        GST Treatment
                                        <Tooltip>
                                            <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                            <TooltipContent>Choose whether this PO uses CGST+SGST, IGST, or no GST. Supplier invoices will inherit this treatment from the PO.</TooltipContent>
                                        </Tooltip>
                                    </label>
                                    <Select
                                        value={formData.tax_treatment || 'intra_state'}
                                        onValueChange={(value) => {
                                            clearSoftSaveWarning('tax_treatment')
                                            setFormData({ ...formData, tax_treatment: value })
                                        }}
                                    >
                                        <SelectTrigger
                                            ref={gstTreatmentTriggerRef}
                                            className={highlightGstTreatmentField ? 'border-amber-400 ring-2 ring-amber-200 transition-all' : ''}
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
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                        Expected Delivery Date
                                        <Tooltip>
                                            <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                            <TooltipContent>Date by which goods are expected to be delivered</TooltipContent>
                                        </Tooltip>
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.expected_delivery_date}
                                        onChange={(e) => setFormData({ ...formData, expected_delivery_date: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                        Payment Terms
                                        <Tooltip>
                                            <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                            <TooltipContent>Credit terms agreed with supplier (e.g., Net 30 days)</TooltipContent>
                                        </Tooltip>
                                    </label>
                                    <Input
                                        value={formData.payment_terms}
                                        onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                                        placeholder="e.g., Net 30 days"
                                    />
                                </div>
                            </div>
                        </TooltipProvider>
                    </Card>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        <Card className="erp-document-section p-6">
                            <h3 className="font-semibold mb-3">Linked Work Order (Optional)</h3>
                            <p className="text-sm text-slate-500 mb-4">
                                You can link one work order only. If no BOM is selected, item rows stay manual.
                            </p>

                            {selectedWorkOrders[0] && (
                                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 flex items-start justify-between gap-3">
                                    <div>
                                        <div className="font-medium text-amber-900">{selectedWorkOrders[0].wo_number}</div>
                                        <div className="text-sm text-amber-700">
                                            {selectedWorkOrders[0].customer_name} - {selectedWorkOrders[0].customer_po_number || 'No PO#'}
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-amber-700"
                                        onClick={() => removeWorkOrder(selectedWorkOrders[0].id)}
                                    >
                                        <X size={14} />
                                    </Button>
                                </div>
                            )}

                            <div className="relative">
                                <Input
                                    placeholder="Type to search Work Order (e.g., WO-2026-0001)..."
                                    value={woInput}
                                    onChange={(e) => setWoInput(e.target.value)}
                                />
                                {woInput && (
                                    <div className="absolute z-10 mt-2 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
                                        {filteredWorkOrders.length > 0 ? (
                                            filteredWorkOrders.slice(0, 10).map(wo => (
                                                <div
                                                    key={wo.id}
                                                    className="px-4 py-2 hover:bg-slate-100 cursor-pointer border-b last:border-b-0"
                                                    onClick={() => selectWorkOrder(wo)}
                                                >
                                                    <div className="font-medium">{wo.wo_number}</div>
                                                    <div className="text-sm text-slate-600">{wo.customer_name} - {wo.customer_po_number || 'No PO#'}</div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-4 py-2 text-slate-500">
                                                No matching work orders found
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </Card>

                        <Card className="erp-document-section border-blue-200 bg-blue-50/30 p-6">
                            <div className="flex items-center gap-2 mb-3">
                                <Package size={20} className="text-blue-600" />
                                <h3 className="font-semibold text-blue-800">Linked BOM (Optional)</h3>
                            </div>
                            <p className="text-sm text-slate-600 mb-4">
                                Selecting one BOM auto-fetches its pending materials and auto-links the matching work order. Manual rows stay as they are.
                            </p>

                            {selectedBOMs[0] && (
                                <div className="mb-4 rounded-lg border border-blue-200 bg-blue-100 px-4 py-3 flex items-start justify-between gap-3">
                                    <div>
                                        <div className="font-medium text-blue-800">{selectedBOMs[0].bom_number}</div>
                                        <div className="text-sm text-blue-700">
                                            {selectedBOMs[0].wo_number || selectedWorkOrders[0]?.wo_number || 'Linked Work Order'}
                                            {(selectedBOMs[0].customer_name || selectedWorkOrders[0]?.customer_name) ? ` - ${selectedBOMs[0].customer_name || selectedWorkOrders[0]?.customer_name}` : ''}
                                        </div>
                                        {selectedBOMs[0].pending_item_count || selectedBOMs[0].item_count ? (
                                            <div className="mt-1 text-xs text-blue-600">
                                                {selectedBOMs[0].pending_item_count || selectedBOMs[0].item_count} pending of {selectedBOMs[0].item_count || selectedBOMs[0].pending_item_count} items
                                            </div>
                                        ) : null}
                                    </div>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-blue-700"
                                        onClick={() => removeBOM(selectedBOMs[0].id)}
                                    >
                                        <X size={14} />
                                    </Button>
                                </div>
                            )}

                            <div className="relative">
                                <Input
                                    placeholder="Type to search BOM (e.g., BOM-202601-0001)..."
                                    value={bomSearch}
                                    onChange={(e) => searchBOMs(e.target.value)}
                                />
                                {bomLoading && (
                                    <div className="absolute right-3 top-2 text-slate-400">Searching...</div>
                                )}
                                {bomResults.length > 0 && (
                                    <div className="absolute z-10 mt-2 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
                                        {bomResults.map(bom => (
                                            <div
                                                key={bom.id}
                                                className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b last:border-b-0"
                                                onClick={() => selectBOM(bom)}
                                            >
                                                    <div className="flex items-center justify-between">
                                                        <div className="font-medium text-blue-700">{bom.bom_number}</div>
                                                    <Badge className="bg-green-100 text-green-800">{bom.orderable_item_count || bom.pending_item_count || bom.item_count} orderable</Badge>
                                                    </div>
                                                <div className="text-sm text-slate-600">
                                                    {bom.wo_number} - {bom.customer_name}
                                                </div>
                                                <div className="text-xs text-slate-500 mt-1">
                                                    Suggested pending: {formatQty(bom.pending_total_qty || 0)}
                                                    {Number(bom.max_order_total_qty || 0) > Number(bom.pending_total_qty || 0) && (
                                                        <span> | Max allowed: {formatQty(bom.max_order_total_qty || 0)}</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </Card>
                    </div>

                    {/* Items - Full Width */}
                    <Card className="erp-document-section p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold flex items-center gap-2">
                                <FileText size={16} /> Order Items
                                {items.some(i => i.source_type === 'BOM') && (
                                    <Badge className="bg-blue-100 text-blue-700 ml-2">Has BOM Items</Badge>
                                )}
                            </h3>
                            <Button type="button" variant="outline" size="sm" onClick={addItem}>
                                <Plus size={14} className="mr-1" /> Add Item
                            </Button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1280px] text-sm">
                                <thead className="bg-slate-100">
                                    <tr>
                                        <th className="p-3 text-left min-w-[380px]">Material *</th>
                                        <th className="p-3 text-left min-w-[200px]">Description</th>
                                        <th className="p-3 text-left w-28">HSN Code</th>
                                        <th className="p-3 text-right w-24">Qty *</th>
                                        <th className="p-3 text-center w-20">Restrict</th>
                                        <th className="p-3 text-left w-24">Unit</th>
                                        <th className="p-3 text-right w-28">Rate *</th>
                                        <th className="p-3 text-right w-24">GST %</th>
                                        <th className="p-3 text-right w-32">Amount</th>
                                        <th className="p-3 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, i) => (
                                        <tr key={`item-row-${i}`} className={`border-b ${item.source_type === 'BOM' ? 'bg-blue-50/50' : ''}`}>
                                                <td className="p-2 min-w-[380px]">
                                                    <div className="flex items-center gap-2">
                                                        {item.source_type === 'BOM' && (
                                                            <Badge className="bg-blue-100 text-blue-700 text-xs px-1">BOM</Badge>
                                                        )}
                                                        {item.source_type === 'BOM' ? (
                                                            <Input
                                                                value={item.item_name}
                                                                onChange={(e) => updateItem(i, 'item_name', e.target.value)}
                                                                placeholder="Enter item name"
                                                                className="h-9"
                                                                disabled
                                                            />
                                                        ) : (
                                                            <MaterialAutocomplete
                                                                key={`${item.material_id || 'new'}-${item.item_name || i}`}
                                                                value={item.material_id
                                                                    ? { id: item.material_id, name: item.item_name, material_code: item.material_code }
                                                                    : item.item_name
                                                                        ? { name: item.item_name, material_code: item.material_code, isNew: !!item.new_material }
                                                                        : null}
                                                                onSelect={(material) => handleMaterialSelect(i, material)}
                                                                placeholder="Search material or create new..."
                                                            />
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        value={item.description}
                                                        onChange={(e) => updateItem(i, 'description', e.target.value)}
                                                        placeholder="Enter description"
                                                        className="h-9"
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        value={item.hsn_code}
                                                        onChange={(e) => updateItem(i, 'hsn_code', e.target.value)}
                                                        placeholder="HSN"
                                                        className="h-9"
                                                        disabled={item.source_type !== 'BOM'}
                                                    />
                                                </td>
                                                <td className="p-2 text-right">
                                                    <div className="flex flex-col items-end">
                                                        <Input
                                                            type="number"
                                                            step="0.001"
                                                            value={item.quantity}
                                                            onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                                                            placeholder="0"
                                                            className="h-9 text-right"
                                                        />
                                                        {item.ui_error ? (
                                                            <div className="mt-1 w-40 text-[11px] font-medium leading-4 text-right text-rose-600">
                                                                {item.ui_error}
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td className="p-2 text-center">
                                                    {item.source_type === 'BOM' ? (
                                                        <label
                                                            className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600"
                                                            title={`Pending purchase qty: ${formatQty(item.suggested_qty || 0) || '0'} · Required balance: ${formatQty(item.max_allowed_qty || 0) || '0'}`}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={item.restrict_to_pending_qty !== false}
                                                                onChange={(e) => updateItem(i, 'restrict_to_pending_qty', e.target.checked)}
                                                                className="h-4 w-4 rounded border-slate-300 accent-[#8CAA83]"
                                                            />
                                                            Qty
                                                        </label>
                                                    ) : (
                                                        <span className="text-slate-300">—</span>
                                                    )}
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        value={item.unit}
                                                        onChange={(e) => updateItem(i, 'unit', e.target.value)}
                                                        className="h-9"
                                                        disabled={item.source_type !== 'BOM'}
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        type="number"
                                                        step="0.01"
                                                        value={item.rate}
                                                        onChange={(e) => updateItem(i, 'rate', e.target.value)}
                                                        placeholder="0.00"
                                                        className="h-9 text-right"
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        max="100"
                                                        value={item.gst_percent}
                                                        onChange={(e) => updateItem(i, 'gst_percent', e.target.value)}
                                                        placeholder="18"
                                                        className="h-9 text-right"
                                                        disabled={item.source_type !== 'BOM'}
                                                    />
                                                </td>
                                                <td className="p-2 text-right font-semibold">
                                                    {formatCurrency(calculateItemAmount(item) + calculateItemGST(item))}
                                                </td>
                                                <td className="p-2 text-center">
                                                    {items.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => removeItem(i)}
                                                            className="text-red-500 hover:text-red-700 p-1"
                                                        >
                                                            <Trash2 size={18} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    {/* Terms & Notes */}
                    <Card className="erp-document-section p-6">
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                            <div>
                                <h3 className="font-semibold mb-4">{DOCUMENT_TERM_LABELS.supplier_po}</h3>
                                <textarea
                                    className="w-full border border-slate-300 rounded-md p-3 min-h-[140px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={formData.terms_conditions}
                                    onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })}
                                    placeholder="Standard commercial and delivery terms for this supplier PO..."
                                />
                            </div>
                            <div>
                                <h3 className="font-semibold mb-4">Internal Notes</h3>
                                <textarea
                                    className="w-full border border-slate-300 rounded-md p-3 min-h-[140px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    placeholder="Additional notes..."
                                />
                            </div>
                        </div>
                    </Card>

                    {/* Order Summary & Actions - Bottom */}
                    <Card className="erp-document-section bg-slate-50 p-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-8">
                                <div>
                                    <span className="text-sm text-slate-600">Subtotal:</span>
                                    <p className="text-lg font-semibold">{formatCurrency(totals.subtotal)}</p>
                                </div>
                                <div>
                                    <span className="text-sm text-slate-600">GST:</span>
                                    <p className="text-lg font-semibold">{formatCurrency(totals.gstTotal)}</p>
                                    <div className="mt-1 space-y-0.5 text-xs text-slate-500">
                                        {totals.taxBreakdownRows.length > 0 ? (
                                            totals.taxBreakdownRows.map((row) => (
                                                <p key={row.label}>{row.label}: {formatCurrency(row.amount)}</p>
                                            ))
                                        ) : (
                                            <p>No GST</p>
                                        )}
                                    </div>
                                </div>
                                <div className="pl-6 border-l-2 border-slate-300">
                                    <span className="text-sm text-slate-600">Grand Total:</span>
                                    <p className="text-2xl font-bold text-blue-600">{formatCurrency(totals.grandTotal)}</p>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                                    Back
                                </Button>
                                <Button type="submit" disabled={loading} className="bg-slate-900 px-8 text-white transition-all hover:bg-slate-800">
                                    <Save size={16} className="mr-2" />
                                    {loading ? 'Saving...' : (editMode ? 'Update PO' : 'Create PO')}
                                </Button>
                            </div>
                        </div>
                    </Card>
                </div>
            </form>
        </div>
    )
}

