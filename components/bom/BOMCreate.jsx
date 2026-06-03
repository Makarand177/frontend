'use client'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
    ArrowLeft, Save, CheckCircle, Plus, Trash2, Search, Package,
    FileText, History, XCircle, Loader2, CopyPlus
} from 'lucide-react'
import MaterialAutocomplete from './MaterialAutocomplete'
import SearchablePicker from '@/components/ui/SearchablePicker'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

export default function BOMCreate({ editingBom, viewMode, onBack, preselectedWO }) {
    const [customers, setCustomers] = useState([])
    const [workOrders, setWorkOrders] = useState([])
    const [selectedCustomer, setSelectedCustomer] = useState(null)
    const [selectedWO, setSelectedWO] = useState(null)
    const [woSearchInput, setWoSearchInput] = useState('')
    const [showWoDropdown, setShowWoDropdown] = useState(false)
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)

    const [formData, setFormData] = useState({
        customer_id: '',
        work_order_id: '',
        wo_number: '',
        customer_name: '',
        remarks: '',
        status: 'Draft',
        doc_status: 0
    })

    const [lineItems, setLineItems] = useState([])
    const [bomTemplates, setBomTemplates] = useState([])
    const [selectedTemplateId, setSelectedTemplateId] = useState('')
    const [templateLoading, setTemplateLoading] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)

    const isReadOnly = viewMode || (editingBom && editingBom.doc_status !== 0)

    const parseQty = (value) => {
        const numericValue = Number(value)
        return Number.isFinite(numericValue) ? numericValue : 0
    }

    const formatQty = (value) => {
        const numericValue = Number(value)
        if (!Number.isFinite(numericValue)) return ''
        return numericValue.toFixed(3).replace(/\.?0+$/, '')
    }

    const getInventoryQty = (item) => parseQty(item?.current_stock)

    const getMaxStockAllocation = (item) => {
        if (!item?.material_id || item.is_stockable === false) return 0
        return Math.max(0, Math.min(parseQty(item.required_qty), getInventoryQty(item)))
    }

    const clampStockAllocation = (item, value) => {
        if (value === '') return ''
        const requestedQty = Math.max(0, parseQty(value))
        return formatQty(Math.min(requestedQty, getMaxStockAllocation(item)))
    }

    const getPlannedPurchaseQty = (item) => {
        const requiredQty = parseQty(item.required_qty)
        const stockQty = parseQty(clampStockAllocation(item, item.allocated_stock_qty))
        return Math.max(0, requiredQty - stockQty)
    }

    // Fetch customers on mount
    useEffect(() => {
        fetchCustomers()
        fetchBomTemplates()
    }, [])

    // Handle preselected WO (from Work Order page)
    useEffect(() => {
        if (preselectedWO) {
            loadPreselectedWO()
        }
    }, [preselectedWO])

    // Load editing BOM data
    useEffect(() => {
        if (editingBom) {
            loadBomData()
        }
    }, [editingBom])

    // Fetch WOs when customer changes
    useEffect(() => {
        if (formData.customer_id) {
            fetchWorkOrders()
        }
    }, [formData.customer_id])

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (error) {
            console.error('Error fetching customers:', error)
        }
    }

    const fetchWorkOrders = async () => {
        try {
            const res = await fetch(`/api/workorders-for-bom?customer_id=${formData.customer_id}`)
            const data = await res.json()
            if (data.success) setWorkOrders(data.data || [])
        } catch (error) {
            console.error('Error fetching work orders:', error)
        }
    }

    const loadPreselectedWO = async () => {
        try {
            const res = await fetch(`/api/workorders/${preselectedWO.id}`)
            const data = await res.json()
            if (data.success) {
                const wo = data.data
                setFormData(prev => ({
                    ...prev,
                    customer_id: wo.customer_id.toString(),
                    work_order_id: wo.id,
                    wo_number: wo.wo_number,
                    customer_name: wo.customer_name
                }))
                setSelectedCustomer({ id: wo.customer_id, customer_name: wo.customer_name })
                setSelectedWO(wo)
            }
        } catch (error) {
            console.error('Error loading preselected WO:', error)
        }
    }

    const loadBomData = async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/boms/${editingBom.id}`)
            const data = await res.json()
            if (data.success) {
                const bom = data.data
                setFormData({
                    customer_id: bom.customer_id.toString(),
                    work_order_id: bom.work_order_id,
                    wo_number: bom.wo_number,
                    customer_name: bom.customer_name,
                    remarks: bom.remarks || '',
                    status: bom.status,
                    doc_status: bom.doc_status
                })
                setSelectedCustomer({ id: bom.customer_id, customer_name: bom.customer_name })
                setSelectedWO({ id: bom.work_order_id, wo_number: bom.wo_number })
                setLineItems(bom.items.map(item => ({
                    id: item.id,
                    material_id: item.material_id,
                    material_code: item.material_code,
                    material_name: item.material_name,
                    hsn_code: item.hsn_code,
                    uom: item.uom,
                    // Format to strip trailing zeros: 200.000 -> 200, 200.20 -> 200.2
                    required_qty: parseFloat(item.required_qty).toString(),
                    estimated_rate: item.estimated_rate ? parseFloat(item.estimated_rate).toString() : '',
                    estimated_amount: item.estimated_amount || '',
                    gst_rate: item.gst_rate !== null && item.gst_rate !== undefined && item.gst_rate !== ''
                        ? parseFloat(item.gst_rate).toString()
                        : '',
                    allocated_stock_qty: item.allocated_stock_qty ? parseFloat(item.allocated_stock_qty).toString() : '',
                    current_stock: item.current_stock ?? 0,
                    is_stockable: item.is_stockable !== false
                })))
            }
        } catch (error) {
            console.error('Error loading BOM:', error)
        }
        setLoading(false)
    }

    const handleCustomerChange = (customerId) => {
        const customer = customers.find(c => c.id.toString() === customerId)
        setSelectedCustomer(customer)
        setFormData(prev => ({
            ...prev,
            customer_id: customerId,
            customer_name: customer?.customer_name || '',
            work_order_id: '',
            wo_number: ''
        }))
        setSelectedWO(null)
        setWoSearchInput('')
    }

    const handleWOSelect = (wo) => {
        setSelectedWO(wo)
        setFormData(prev => ({
            ...prev,
            work_order_id: wo.id,
            wo_number: wo.wo_number
        }))
        setWoSearchInput(wo.wo_number)
        setShowWoDropdown(false)
    }

    const addLineItem = () => {
        setLineItems(prev => [...prev, {
            id: null,
            material_id: null,
            material_code: '',
            material_name: '',
            hsn_code: '',
            uom: '',
            required_qty: '',
            allocated_stock_qty: '',
            current_stock: 0,
            is_stockable: true,
            estimated_rate: '',
            estimated_amount: '',
            gst_rate: '',
            new_material: null
        }])
    }

    const fetchBomTemplates = async () => {
        try {
            const res = await fetch('/api/bom-templates')
            const data = await res.json()
            if (data.success) setBomTemplates(data.data || [])
        } catch (error) {
            console.error('Error fetching BOM templates:', error)
        }
    }

    const applyBomTemplate = async () => {
        if (!selectedTemplateId) {
            toast.info('Please select a BOM template')
            return
        }
        setTemplateLoading(true)
        try {
            const res = await fetch(`/api/bom-templates/${selectedTemplateId}`)
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to load template')
                return
            }
            const templateItems = (data.data.items || []).map((item) => ({
                id: null,
                material_id: item.material_id,
                material_code: item.material_code || '',
                material_name: item.material_name || '',
                hsn_code: item.hsn_code || '',
                uom: item.uom || '',
                required_qty: item.required_qty ? parseFloat(item.required_qty).toString() : '',
                allocated_stock_qty: '',
                current_stock: item.current_stock ?? 0,
                is_stockable: item.is_stockable !== false,
                estimated_rate: item.estimated_rate ? parseFloat(item.estimated_rate).toString() : '',
                estimated_amount: item.required_qty && item.estimated_rate
                    ? (parseQty(item.required_qty) * parseQty(item.estimated_rate)).toFixed(2)
                    : '',
                gst_rate: item.gst_rate !== null && item.gst_rate !== undefined && item.gst_rate !== ''
                    ? parseFloat(item.gst_rate).toString()
                    : '',
                new_material: null
            }))
            if (!templateItems.length) {
                toast.info('This template has no materials')
                return
            }
            setLineItems(templateItems)
            toast.success(`Loaded ${data.data.template_name}`)
        } catch (error) {
            console.error('Error applying BOM template:', error)
            toast.error(error.message || 'Unable to load template')
        } finally {
            setTemplateLoading(false)
        }
    }

    const removeLineItem = (index) => {
        setLineItems(prev => prev.filter((_, i) => i !== index))
    }

    const updateLineItem = (index, field, value) => {
        setLineItems(prev => {
            const updated = [...prev]
            const nextItem = { ...updated[index], [field]: value }

            if (field === 'allocated_stock_qty') {
                nextItem.allocated_stock_qty = clampStockAllocation(nextItem, value)
            }

            // Auto-calculate estimated amount
            if (field === 'required_qty' || field === 'estimated_rate') {
                const qty = parseQty(nextItem.required_qty)
                const rate = parseQty(nextItem.estimated_rate)
                nextItem.estimated_amount = (qty * rate).toFixed(2)
            }

            if (field === 'required_qty') {
                nextItem.allocated_stock_qty = clampStockAllocation(nextItem, nextItem.allocated_stock_qty)
            }

            updated[index] = nextItem
            return updated
        })
    }

    const handleMaterialSelect = (index, material) => {
        if (material) {
            setLineItems(prev => {
                const updated = [...prev]
                const nextItem = {
                    ...updated[index],
                    material_id: material.material_id,
                    material_code: material.material_code || '',
                    material_name: material.material_name,
                    hsn_code: material.hsn_code,
                    uom: material.uom,
                    gst_rate: material.gst_rate !== null && material.gst_rate !== undefined && material.gst_rate !== ''
                        ? String(material.gst_rate)
                        : '',
                    current_stock: material.current_stock ?? 0,
                    is_stockable: material.is_stockable !== false,
                    new_material: material.new_material || null
                }
                nextItem.allocated_stock_qty = clampStockAllocation(nextItem, nextItem.allocated_stock_qty)
                updated[index] = nextItem
                return updated
            })
        } else {
            setLineItems(prev => {
                const updated = [...prev]
                updated[index] = {
                    ...updated[index],
                    material_id: null,
                    material_code: '',
                    material_name: '',
                    hsn_code: '',
                    uom: '',
                    gst_rate: '',
                    allocated_stock_qty: '',
                    current_stock: 0,
                    is_stockable: true,
                    new_material: null
                }
                return updated
            })
        }
    }

    const calculateBaseTotal = () => {
        return lineItems.reduce((sum, item) => {
            return sum + (parseFloat(item.estimated_amount) || 0)
        }, 0)
    }

    const calculateGstTotal = () => {
        return lineItems.reduce((sum, item) => {
            const amount = parseFloat(item.estimated_amount) || 0
            const gstRate = parseFloat(item.gst_rate) || 0
            return sum + (amount * gstRate / 100)
        }, 0)
    }

    const calculateGrandTotal = () => {
        return calculateBaseTotal() + calculateGstTotal()
    }

    const handleSave = async () => {
        // Validations
        if (!formData.customer_id) {
            toast.info('Please select a customer')
            return
        }
        if (!formData.work_order_id) {
            toast.info('Please select a Work Order')
            return
        }
        if (lineItems.length === 0) {
            toast.info('Please add at least one material item')
            return
        }

        // Check all items have material selected
        const invalidItems = lineItems.filter(item => !item.material_id && !item.new_material)
        if (invalidItems.length > 0) {
            toast.info('All line items must have a material selected')
            return
        }

        // Check all items have quantity
        const noQtyItems = lineItems.filter(item => !item.required_qty || parseFloat(item.required_qty) <= 0)
        if (noQtyItems.length > 0) {
            toast.info('All line items must have a valid quantity')
            return
        }

        setSaving(true)
        try {
            const payload = {
                work_order_id: formData.work_order_id,
                wo_number: formData.wo_number,
                customer_id: parseInt(formData.customer_id),
                customer_name: formData.customer_name,
                remarks: formData.remarks,
                items: lineItems.map(item => {
                    const gstRate = item.gst_rate !== '' && item.gst_rate !== null && item.gst_rate !== undefined
                        ? parseFloat(item.gst_rate)
                        : null

                    return {
                        material_id: item.material_id,
                        material_code: item.material_code,
                        material_name: item.material_name,
                        hsn_code: item.hsn_code,
                        uom: item.uom,
                        required_qty: parseFloat(item.required_qty),
                        allocated_stock_qty: parseQty(clampStockAllocation(item, item.allocated_stock_qty)),
                        estimated_rate: item.estimated_rate ? parseFloat(item.estimated_rate) : null,
                        gst_rate: gstRate,
                        new_material: item.new_material
                            ? { ...item.new_material, gst_rate: gstRate }
                            : null
                    }
                }),
                
            }

            const url = editingBom
                ? `/api/boms/${editingBom.id}`
                : '/api/boms'
            const method = editingBom ? 'PUT' : 'POST'

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })

            const data = await res.json()
            if (data.success) {
                toast.success(editingBom ? 'BOM updated successfully!' : 'BOM created successfully!')
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to save BOM')
            }
        } catch (error) {
            console.error('Error saving BOM:', error)
            toast.error(error.message || 'Error saving BOM')
        }
        setSaving(false)
    }

    const handleFinalize = async () => {
        // Check all items have rates
        const noRateItems = lineItems.filter(item => !item.estimated_rate || parseFloat(item.estimated_rate) <= 0)
        if (noRateItems.length > 0) {
            toast.warning(`All items must have rates before finalization. ${noRateItems.length} item(s) missing rate.`)
            return
        }

        if (!(await confirm({
            title: 'Finalize BOM?',
            message: 'Finalize this BOM? After finalization: BOM becomes read-only, total cost will be calculated, and you cannot edit the BOM.',
            confirmText: 'Yes, finalize'
        }))) {
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/boms/${editingBom.id}/finalize`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({  })
            })

            const data = await res.json()
            if (data.success) {
                toast.success(`BOM finalized successfully! Total Estimated Cost: Rs. ${parseFloat(data.data.total_estimated_cost).toLocaleString()}`)
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to finalize BOM')
            }
        } catch (error) {
            console.error('Error finalizing BOM:', error)
            toast.error(error.message || 'Error finalizing BOM')
        }
        setSaving(false)
    }

    const handleCancel = async () => {
        const reason = prompt('Please enter the reason for cancellation:')
        if (!reason || reason.trim() === '') {
            toast.info('Cancel reason is required')
            return
        }

        setSaving(true)
        try {
            const res = await fetch(`/api/boms/${editingBom.id}/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: reason,  })
            })

            const data = await res.json()
            if (data.success) {
                toast.success('BOM cancelled successfully!')
                if (onBack) onBack()
            } else {
                toast.error(data.error || 'Failed to cancel BOM')
            }
        } catch (error) {
            console.error('Error cancelling BOM:', error)
            toast.error(error.message || 'Error cancelling BOM')
        }
        setSaving(false)
    }

    const fetchAuditTrail = async () => {
        if (!editingBom) return
        try {
            const res = await fetch(`/api/boms/${editingBom.id}/audit`)
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditModal(true)
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
    }

    const filteredWOs = workOrders.filter(wo =>
        wo.wo_number.toLowerCase().includes(woSearchInput.toLowerCase()) ||
        (wo.customer_po_number && wo.customer_po_number.toLowerCase().includes(woSearchInput.toLowerCase()))
    )

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="animate-spin" size={32} />
            </div>
        )
    }

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button type="button" onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">
                            {viewMode ? 'View BOM' : editingBom ? 'Edit BOM' : 'Create BOM'}
                        </h1>
                        {editingBom && (
                            <p className="text-sm text-slate-500">{editingBom.bom_number}</p>
                        )}
                    </div>
                    {editingBom && (
                        <Badge className={
                            formData.status === 'Draft' ? 'bg-yellow-100 text-yellow-800' :
                                formData.status === 'Posted' ? 'bg-green-100 text-green-800' :
                                    'bg-red-100 text-red-800'
                        }>
                            {formData.status}
                        </Badge>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {editingBom && (
                        <Button
                            variant="outline"
                            onClick={fetchAuditTrail}
                            className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                        >
                            <History size={16} className="mr-1" /> Audit Trail
                        </Button>
                    )}

                    {!isReadOnly && (
                        <>
                            <Button onClick={handleSave} disabled={saving}>
                                {saving ? <Loader2 size={16} className="animate-spin mr-1" /> : <Save size={16} className="mr-1" />}
                                Save Draft
                            </Button>

                            {editingBom && formData.doc_status === 0 && (
                                <Button onClick={handleFinalize} disabled={saving} className="bg-green-600 hover:bg-green-700">
                                    <CheckCircle size={16} className="mr-1" /> Finalize
                                </Button>
                            )}
                        </>
                    )}

                    {editingBom && formData.doc_status !== 2 && (
                        <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                            <XCircle size={16} className="mr-1" /> Cancel BOM
                        </Button>
                    )}
                </div>
            </div>

            {/* Customer & WO Selection */}
            <Card>
                <CardHeader>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <FileText size={20} /> BOM Details
                        </CardTitle>
                        {!isReadOnly && (
                            <div className="flex items-center gap-2 sm:w-[480px]">
                                <div className="flex-1">
                                    <SearchablePicker
                                        items={bomTemplates}
                                        value={selectedTemplateId}
                                        placeholder="Load BOM Template..."
                                        searchPlaceholder="Search templates"
                                        onSelect={(value) => setSelectedTemplateId(value)}
                                        getLabel={(item) => item.template_name}
                                        getSearchText={(item) => item.template_name || ''}
                                        getSubtext={(item) => `${item.item_count || 0} items`}
                                        allowClear
                                        clearLabel="Clear template"
                                    />
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={applyBomTemplate}
                                    disabled={templateLoading || !selectedTemplateId}
                                    className="h-9 border-[#CFE2C8] bg-[#F7FBF4] text-slate-700 hover:bg-[#EAF2E2]"
                                    title="Loading a template replaces the current material rows. Stock use remains editable after loading."
                                >
                                    {templateLoading ? (
                                        <Loader2 size={14} className="mr-1 animate-spin" />
                                    ) : (
                                        <CopyPlus size={14} className="mr-1" />
                                    )}
                                    Load Template
                                </Button>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-6">
                        {/* Customer Selection */}
                        <div>
                            <Label className="mb-2 block">Customer *</Label>
                            <SearchablePicker
                                items={customers}
                                value={formData.customer_id}
                                placeholder="Search customer"
                                searchPlaceholder="Search customers"
                                onSelect={(value) => handleCustomerChange(value)}
                                getLabel={(item) => item.customer_name}
                                getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                                getSubtext={(item) => item.customer_code || ''}
                                disabled={isReadOnly || !!preselectedWO}
                            />
                        </div>

                        {/* Work Order Selection */}
                        <div className="relative">
                            <Label className="mb-2 block">Work Order *</Label>
                            <div className="relative">
                                <Input
                                    value={woSearchInput}
                                    onChange={(e) => {
                                        setWoSearchInput(e.target.value)
                                        setShowWoDropdown(true)
                                    }}
                                    onFocus={() => setShowWoDropdown(true)}
                                    placeholder={formData.customer_id ? "Search Work Order..." : "Select customer first"}
                                    disabled={!formData.customer_id || isReadOnly || !!preselectedWO}
                                />
                                <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            </div>

                            {showWoDropdown && filteredWOs.length > 0 && !isReadOnly && (
                                <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-48 overflow-y-auto">
                                    {filteredWOs.map(wo => (
                                        <button
                                            key={wo.id}
                                            type="button"
                                            onClick={() => handleWOSelect(wo)}
                                            className="w-full px-4 py-2 text-left hover:bg-slate-50 border-b last:border-0"
                                        >
                                            <div className="font-medium">{wo.wo_number}</div>
                                            <div className="text-xs text-slate-500">
                                                PO: {wo.customer_po_number || 'N/A'} | Status: {wo.wo_status}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {selectedWO && (
                                <Badge variant="secondary" className="mt-1">
                                    {selectedWO.wo_number} - {selectedWO.wo_status}
                                </Badge>
                            )}
                        </div>

                        {/* Remarks */}
                        <div className="col-span-2">
                            <Label className="mb-2 block">Remarks</Label>
                            <Textarea
                                value={formData.remarks}
                                onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                                placeholder="Any notes for this BOM..."
                                disabled={isReadOnly}
                                rows={2}
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Line Items */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Package size={20} /> Materials
                        </CardTitle>
                        {!isReadOnly && (
                            <Button onClick={addLineItem} size="sm">
                                <Plus size={16} className="mr-1" /> Add Material
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    {lineItems.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">
                            No materials added yet. Click &ldquo;Add Material&rdquo; to start.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1460px] text-sm">
                                <thead>
                                    <tr className="border-b bg-slate-50">
                                        <th className="text-left p-2 w-8">#</th>
                                        <th className="text-left p-2 min-w-[250px]">Material</th>
                                        <th className="text-left p-2 w-24">HSN</th>
                                        <th className="text-left p-2 w-20">Units</th>
                                        <th className="text-right p-2 w-28">Inventory Qty</th>
                                        <th className="text-right p-2 w-24">Qty *</th>
                                        <th className="text-right p-2 w-32">Use Stock Qty</th>
                                        <th className="text-right p-2 w-28">To Purchase</th>
                                        <th className="text-right p-2 w-24">Rate</th>
                                        <th className="text-right p-2 w-24">GST %</th>
                                        <th className="text-right p-2 w-28">Amount</th>
                                        <th className="text-right p-2 w-32">Total</th>
                                        {!isReadOnly && <th className="p-2 w-12"></th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {lineItems.map((item, index) => (
                                        <tr key={index} className="border-b hover:bg-slate-50">
                                            <td className="p-2 text-slate-500">{index + 1}</td>
                                            <td className="p-2">
                                                {isReadOnly ? (
                                                    <div>
                                                        <div className="font-medium">{item.material_name}</div>
                                                        <div className="text-xs text-slate-500">{item.material_code}</div>
                                                    </div>
                                                ) : (
                                                    <MaterialAutocomplete
                                                        value={item.material_id ? {
                                                            id: item.material_id,
                                                            name: item.material_name,
                                                            material_code: item.material_code,
                                                            hsn_code: item.hsn_code,
                                                            uom: item.uom,
                                                            current_stock: item.current_stock,
                                                            is_stockable: item.is_stockable
                                                        } : null}
                                                        onSelect={(material) => handleMaterialSelect(index, material)}
                                                        placeholder="Search material..."
                                                        showStockInfo
                                                    />
                                                )}
                                            </td>
                                            <td className="p-2 text-slate-600">{item.hsn_code}</td>
                                            <td className="p-2 text-slate-600">{item.uom}</td>
                                            <td className="p-2 text-right">
                                                <div className={getInventoryQty(item) > 0 ? 'font-semibold text-[#3F5A3A]' : getInventoryQty(item) < 0 ? 'font-semibold text-red-600' : 'text-slate-500'}>
                                                    {item.is_stockable === false ? 'Not tracked' : (formatQty(getInventoryQty(item) || 0) || '0')}
                                                </div>
                                                {item.is_stockable !== false && (
                                                    <div className="text-[0.68rem] text-slate-400">{item.uom || ''}</div>
                                                )}
                                            </td>
                                            <td className="p-2">
                                                <Input
                                                    type="number"
                                                    value={item.required_qty}
                                                    onChange={(e) => updateLineItem(index, 'required_qty', e.target.value)}
                                                    className="text-right w-full"
                                                    disabled={isReadOnly}
                                                    min="0"
                                                    step="0.001"
                                                />
                                            </td>
                                            <td className="p-2">
                                                <Input
                                                    type="number"
                                                    value={item.allocated_stock_qty}
                                                    onChange={(e) => updateLineItem(index, 'allocated_stock_qty', e.target.value)}
                                                    className="text-right w-full"
                                                    disabled={isReadOnly || !item.material_id || item.is_stockable === false || getMaxStockAllocation(item) <= 0}
                                                    min="0"
                                                    max={getMaxStockAllocation(item)}
                                                    step="0.001"
                                                    placeholder="0"
                                                />
                                                {!isReadOnly && item.material_id && (
                                                    <div className="mt-1 text-right text-[0.68rem] text-slate-400">
                                                        Max {formatQty(getMaxStockAllocation(item)) || '0'}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-2 text-right">
                                                <div className="font-semibold text-slate-800">
                                                    {formatQty(getPlannedPurchaseQty(item)) || '0'}
                                                </div>
                                                <div className="text-[0.68rem] text-slate-400">{item.uom || ''}</div>
                                            </td>
                                            <td className="p-2">
                                                <Input
                                                    type="number"
                                                    value={item.estimated_rate}
                                                    onChange={(e) => updateLineItem(index, 'estimated_rate', e.target.value)}
                                                    className="text-right w-full"
                                                    disabled={isReadOnly}
                                                    min="0"
                                                    step="0.01"
                                                    placeholder="Optional"
                                                />
                                            </td>
                                            <td className="p-2">
                                                <Input
                                                    type="number"
                                                    value={item.gst_rate}
                                                    onChange={(e) => updateLineItem(index, 'gst_rate', e.target.value)}
                                                    className="text-right w-full"
                                                    disabled={isReadOnly}
                                                    min="0"
                                                    step="0.01"
                                                    placeholder="GST"
                                                />
                                            </td>
                                            <td className="p-2 text-right font-medium">
                                                {item.estimated_amount ? `Rs. ${parseFloat(item.estimated_amount).toLocaleString()}` : '-'}
                                            </td>
                                            <td className="p-2 text-right font-semibold text-green-700">
                                                {item.estimated_amount ? `Rs. ${(parseFloat(item.estimated_amount || 0) * (1 + ((parseFloat(item.gst_rate) || 0) / 100))).toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '-'}
                                            </td>
                                            {!isReadOnly && (
                                                <td className="p-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => removeLineItem(index)}
                                                        className="text-red-500 hover:text-red-700"
                                                    >
                                                        <Trash2 size={16} />
                                                    </Button>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-100 font-semibold">
                                        <td colSpan={10} className="p-2 text-right">Base Cost:</td>
                                        <td className="p-2 text-right">Rs. {calculateBaseTotal().toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                                        <td className="p-2 text-right"></td>
                                        {!isReadOnly && <td></td>}
                                    </tr>
                                    <tr className="bg-slate-100 font-semibold">
                                        <td colSpan={10} className="p-2 text-right">Total GST:</td>
                                        <td className="p-2 text-right text-green-700">Rs. {calculateGstTotal().toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                                        <td className="p-2 text-right"></td>
                                        {!isReadOnly && <td></td>}
                                    </tr>
                                    <tr className="bg-green-50 font-semibold">
                                        <td colSpan={10} className="p-2 text-right text-green-800">Grand Total (with GST):</td>
                                        <td className="p-2 text-right text-lg text-green-700">Rs. {calculateGrandTotal().toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                                        <td className="p-2 text-right"></td>
                                        {!isReadOnly && <td></td>}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}

                    {/* Rate Warning */}
                    {!isReadOnly && lineItems.some(item => !item.estimated_rate) && lineItems.length > 0 && (
                        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md text-sm text-yellow-800">
                            <strong>Note:</strong> Rate is optional while saving as Draft. However, all items must have rates before finalizing the BOM.
                        </div>
                    )}
                </CardContent>
            </Card>

            <div className="flex justify-start">
                <Button type="button" onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
            </div>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={editingBom?.bom_number ? `Audit Trail - ${editingBom.bom_number}` : 'Audit Trail'}
                auditTrail={auditTrail}
            />
        </div>
    )
}

