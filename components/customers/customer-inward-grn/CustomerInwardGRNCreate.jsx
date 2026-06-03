'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ArrowLeft, Truck, FileText, X, Search, Plus, Upload, Loader2, Trash2 } from 'lucide-react'
import HsnInlineAutocomplete from '@/components/ui/HsnInlineAutocomplete'
import { normalizeVehicleNumber } from '@/lib/vehicle-number'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { formatDecimalInputValue } from '@/lib/format-number'
import { toast, confirm } from '@/lib/feedback'

// Default empty line item - matches WO line_items structure exactly
const EMPTY_ITEM = {
    wo_item_id: null,
    item_id: null,
    item_code: '',        // item code / description (same as WO item_code)
    operation: '',        // operation (optional for inward GRN)
    hsn_sac: '',          // HSN/SAC code
    qty: '',
    unit: 'Nos',
    rate_inr: '',
    amount_inr: 0,
    schedule_date: '',
    gst_rate: '',
    gst_amount: 0,
    sgst_amount: 0,
    cgst_amount: 0,
    quantity_ordered: 0,
    quantity_received_history: 0,
    quantity_pending: 0
}

const roundTo2 = (n) => Math.round((n || 0) * 100) / 100

const calcItem = (item) => {
    const qty = parseFloat(item.qty) || 0
    const rate = parseFloat(item.rate_inr) || 0
    const gstRate = parseFloat(item.gst_rate) || 0
    const amount_inr = roundTo2(qty * rate)
    const gst_amount = roundTo2(amount_inr * gstRate / 100)
    return {
        ...item,
        amount_inr,
        gst_amount,
        sgst_amount: roundTo2(gst_amount / 2),
        cgst_amount: roundTo2(gst_amount / 2)
    }
}

const fmt = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(n || 0)
const fmtQty = (n) => {
    const num = parseFloat(n || 0)
    return Number.isFinite(num) ? num.toString() : '0'
}

export default function CustomerInwardGRNCreate({ onSave, onCancel, editMode = false, editingGRN = null }) {
    const [loading, setLoading] = useState(false)
    const [fetchingWO, setFetchingWO] = useState(false)
    const [customers, setCustomers] = useState([])
    const [file, setFile] = useState(null)
    const [existingFile, setExistingFile] = useState(null)
    const [woInput, setWoInput] = useState('')
    const [woSearch, setWoSearch] = useState('')
    const [woResults, setWoResults] = useState([])
    const [searchingWOs, setSearchingWOs] = useState(false)
    const [selectedWO, setSelectedWO] = useState(null)

    const [formData, setFormData] = useState({
        customer_id: '',
        grn_date: todayDateInput(),
        work_order_id: '',
        driver_name: '',
        vehicle_number: '',
        remarks: ''
    })
    const linkedWOActive = Boolean(selectedWO)

    const [items, setItems] = useState([{ ...EMPTY_ITEM }])

    async function fetchCustomers() {
        try {
            const res = await fetch('/api/customers?is_active=true')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (err) { console.error(err) }
    }

    function loadEditData() {
        const g = editingGRN
        setFormData({
            customer_id: String(g.customer_id),
            grn_date: toDateInputValue(g.grn_date),
            work_order_id: g.work_order_id || '',
            driver_name: g.driver_name || '',
            vehicle_number: normalizeVehicleNumber(g.vehicle_number || ''),
            remarks: g.remarks || ''
        })
        setSelectedWO(g.work_order_id ? {
            id: g.work_order_id,
            wo_number: g.linked_wo_number || String(g.work_order_id),
            customer_po_number: g.customer_po_number || ''
        } : null)
        setWoSearch('')
        setWoResults([])
        setExistingFile(g.grn_copy_file || null)

        if (g.items && g.items.length > 0) {
            setItems(g.items.map(i => ({
                wo_item_id: i.wo_item_id || i.item_id || null,
                item_id: i.item_id || i.wo_item_id || null,
                item_code: i.item_code || '',
                operation: i.operation || '',
                hsn_sac: i.hsn_sac || '',
                qty: formatDecimalInputValue(i.qty, ''),
                unit: i.unit || 'Nos',
                rate_inr: i.rate_inr || '',
                amount_inr: i.amount_inr || 0,
                schedule_date: toDateInputValue(i.schedule_date),
                gst_rate: i.gst_rate || '',
                gst_amount: i.gst_amount || 0,
                sgst_amount: i.sgst_amount || 0,
                cgst_amount: i.cgst_amount || 0,
                quantity_ordered: i.quantity_ordered || 0,
                quantity_received_history: i.quantity_received_history || 0,
                quantity_pending: i.quantity_pending || 0
            })))
        }
    }

    useEffect(() => {
        fetchCustomers()
        if (editMode && editingGRN) loadEditData()
    }, [editMode, editingGRN])

    useEffect(() => {
        if (!formData.customer_id || linkedWOActive) {
            setWoResults([])
            setSearchingWOs(false)
            return
        }

        const query = woSearch.trim()
        if (!query) {
            setWoResults([])
            setSearchingWOs(false)
            return
        }

        const timer = setTimeout(async () => {
            setSearchingWOs(true)
            try {
                const res = await fetch(
                    `/api/customer-inward-grn/search-work-orders?customer_id=${formData.customer_id}&q=${encodeURIComponent(query)}`
                )
                const data = await res.json()
                setWoResults(data.success ? (data.data || []) : [])
            } catch (err) {
                console.error('Error searching work orders for Customer Inward GRN:', err)
                setWoResults([])
            } finally {
                setSearchingWOs(false)
            }
        }, 250)

        return () => clearTimeout(timer)
    }, [formData.customer_id, woSearch, linkedWOActive])

    const handleSelectWO = async (wo) => {
        if (!wo?.id) return
        if (!formData.customer_id) { toast.info('Please select a customer first before linking a Work Order'); return }

        setFetchingWO(true)
        try {
            const res = await fetch(`/api/customer-inward-grn/fetch-wo/${wo.id}`)
            const data = await res.json()
            if (!data.success) { toast.error(data.error || 'Work Order not found'); setFetchingWO(false); return }

            const fetchedWO = data.data

            if (String(fetchedWO.customer_id) !== String(formData.customer_id)) {
                toast.error(`Customer mismatch! This Work Order belongs to "${fetchedWO.customer_name}", but you selected a different customer. Please select the correct customer first.`)
                setFetchingWO(false)
                return
            }

            setSelectedWO({
                id: fetchedWO.id,
                wo_number: fetchedWO.wo_number || wo.wo_number || '',
                customer_po_number: fetchedWO.customer_po_number || wo.customer_po_number || ''
            })
            setWoSearch('')
            setWoResults([])
            setFormData(prev => ({ ...prev, work_order_id: String(fetchedWO.id) }))

            if (fetchedWO.line_items && fetchedWO.line_items.length > 0) {
                setItems(fetchedWO.line_items.map(li => calcItem({
                    wo_item_id: li.wo_item_id || li.id || null,
                    item_id: li.wo_item_id || li.id || null,
                    item_code: li.item_code || '',
                    operation: li.operation || '',
                    hsn_sac: li.hsn_sac || '',
                    qty: li.qty || '',
                    unit: li.unit || 'Nos',
                    rate_inr: li.rate_inr || '',
                    amount_inr: li.amount_inr || 0,
                    schedule_date: toDateInputValue(li.schedule_date),
                    gst_rate: li.gst_rate || '',
                    gst_amount: li.gst_amount || 0,
                    sgst_amount: li.sgst_amount || 0,
                    cgst_amount: li.cgst_amount || 0,
                    quantity_ordered: li.ordered_quantity || li.qty || 0,
                    quantity_received_history: li.qty_received_from_customer || li.quantity_received_history || 0,
                    quantity_pending: li.qty_pending_from_customer || li.quantity_pending || li.qty || 0
                })))
            }
        } catch (err) { toast.error(err.message || 'Error fetching WO') }
        setFetchingWO(false)
    }

    const clearLinkedWO = () => {
        setSelectedWO(null)
        setWoSearch('')
        setWoResults([])
        setFormData(prev => ({ ...prev, work_order_id: '' }))
        setItems([{ ...EMPTY_ITEM }])
    }

    // â”€â”€ Fetch WO â†’ populate GRN fields â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const handleFetchWO = async () => {
        const id = formData.work_order_id?.toString().trim()
        if (!id) { toast.info('Enter a Work Order ID first'); return }

        // Customer must match
        if (!formData.customer_id) { toast.info('Please select a customer first before fetching WO'); return }

        setFetchingWO(true)
        try {
            const res = await fetch(
                `/api/customer-inward-grn/fetch-wo/${id}`
            )
            const data = await res.json()
            if (!data.success) { toast.error(data.error || 'Work Order not found'); setFetchingWO(false); return }

            const wo = data.data

            // Customer-match validation
            if (String(wo.customer_id) !== String(formData.customer_id)) {
                toast.error(`Customer mismatch! This Work Order belongs to "${wo.customer_name}", but you selected a different customer. Please select the correct customer first.`)
                setFetchingWO(false)
                return
            }

            setWoInput(wo.wo_number || '')

            // Map WO line items â†’ GRN items (same structure)
            if (wo.line_items && wo.line_items.length > 0) {
                setItems(wo.line_items.map(li => calcItem({
                    wo_item_id: li.wo_item_id || li.id || null,
                    item_id: li.wo_item_id || li.id || null,
                    item_code: li.item_code || '',
                    operation: li.operation || '',
                    hsn_sac: li.hsn_sac || '',
                    qty: li.qty || '',
                    unit: li.unit || 'Nos',
                    rate_inr: li.rate_inr || '',
                    amount_inr: li.amount_inr || 0,
                    schedule_date: toDateInputValue(li.schedule_date),
                    gst_rate: li.gst_rate || '',
                    gst_amount: li.gst_amount || 0,
                    sgst_amount: li.sgst_amount || 0,
                    cgst_amount: li.cgst_amount || 0,
                    quantity_ordered: li.ordered_quantity || li.qty || 0,
                    quantity_received_history: li.qty_received_from_customer || li.quantity_received_history || 0,
                    quantity_pending: li.qty_pending_from_customer || li.quantity_pending || li.qty || 0
                })))
            }
        } catch (err) { toast.error(err.message || 'Error fetching WO') }
        setFetchingWO(false)
    }

    // â”€â”€ Line item helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const addItem = () => setItems(prev => [...prev, { ...EMPTY_ITEM }])
    const removeItem = idx => setItems(prev => prev.filter((_, i) => i !== idx))
    const updateItem = (idx, field, value) => {
        setItems(prev => {
            const next = [...prev]
            let nextValue = value

            if (field === 'qty') {
                const requestedQty = parseFloat(value || 0)
                const maxQty = parseFloat(next[idx].quantity_pending || 0)
                if (Number.isFinite(requestedQty) && next[idx].wo_item_id && requestedQty > maxQty) {
                    nextValue = String(maxQty)
                }
            }

            next[idx] = calcItem({ ...next[idx], [field]: nextValue })
            return next
        })
    }

    const totals = items.reduce((acc, i) => ({
        amount: acc.amount + (parseFloat(i.amount_inr) || 0),
        gst: acc.gst + (parseFloat(i.gst_amount) || 0)
    }), { amount: 0, gst: 0 })

    // â”€â”€ Submit â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!formData.customer_id) { toast.info('Please select a customer'); return }
        const validItems = items.filter(i => i.item_code?.trim())
        if (validItems.length === 0) { toast.info('Add at least one item with an Item Code / Description'); return }

        setLoading(true)
        try {
            const fd = new FormData()
            Object.entries({ ...formData,  }).forEach(([k, v]) => {
                if (v !== null && v !== undefined && v !== '') fd.append(k, v)
            })
            // Store items using WO-identical field names stored in grn_items table
            const mappedItems = validItems.map((i, idx) => ({
                wo_item_id: i.wo_item_id || null,
                item_id: i.item_id || i.wo_item_id || null,
                item_code: i.item_code,
                operation: i.operation,
                hsn_sac_code: i.hsn_sac,   // DB col is hsn_sac_code
                item_description: i.item_code, // keep description = item_code for display
                quantity: i.qty,
                unit: i.unit,
                rate_inr: i.rate_inr,
                amount_inr: i.amount_inr,
                schedule_date: i.schedule_date || null,
                gst_rate: i.gst_rate,
                gst_amount: i.gst_amount,
                sgst_amount: i.sgst_amount,
                cgst_amount: i.cgst_amount,
                sr_no: idx + 1
            }))
            fd.append('items', JSON.stringify(mappedItems))
            if (file) fd.append('grn_copy_file', file)

            const url = editMode
                ? `/api/customer-inward-grn/${editingGRN.id}`
                : '/api/customer-inward-grn'
            const method = editMode ? 'PUT' : 'POST'

            const res = await fetch(url, { method, body: fd })
            const data = await res.json()
            if (data.success) {
                toast.success(editMode ? 'GRN Updated (Draft)' : 'GRN Created (Draft)')
                onSave()
            } else {
                toast.error(data.error || 'Error saving GRN')
            }
        } catch (err) { toast.error(err.message || 'Something went wrong') }
        setLoading(false)
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Header */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <h1 className="text-2xl font-semibold">
                    {editMode ? `Edit GRN ${editingGRN?.grn_number}` : 'Create Customer Inward GRN'}
                </h1>
                <div className="flex gap-3">
                    <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        {loading ? 'Saving...' : editMode ? 'Update Draft' : 'Save as Draft'}
                    </Button>
                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                </div>
            </div>
            </div>

            {/* GRN Details */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Truck size={20} /> GRN Details
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                            <Label>Customer *</Label>
                            <SearchablePicker
                                items={customers}
                                value={formData.customer_id}
                                placeholder="Search customer"
                                searchPlaceholder="Search customers"
                                onSelect={(v) => {
                                    if (!editMode) {
                                        setSelectedWO(null)
                                        setWoSearch('')
                                        setWoResults([])
                                        setItems([{ ...EMPTY_ITEM }])
                                    }
                                    setFormData(prev => ({ ...prev, customer_id: v, work_order_id: '' }))
                                }}
                                getLabel={(item) => item.customer_name}
                                getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                                getSubtext={(item) => item.customer_code || ''}
                                disabled={editMode}
                            />
                        </div>

                        <div>
                            <Label>GRN Date *</Label>
                            <Input
                                type="date" value={formData.grn_date}
                                onChange={e => setFormData({ ...formData, grn_date: e.target.value })}
                                className="mt-1"
                            />
                        </div>

                        <div>
                            <Label>Driver Name</Label>
                            <Input value={formData.driver_name} onChange={e => setFormData({ ...formData, driver_name: e.target.value })} className="mt-1" placeholder="Ramesh Kumar" />
                        </div>

                        <div>
                            <Label>Vehicle Number</Label>
                            <Input value={formData.vehicle_number} onChange={e => setFormData({ ...formData, vehicle_number: normalizeVehicleNumber(e.target.value) })} className="mt-1" placeholder="MH12AB1234" />
                        </div>

                        <div>
                            <Label>GRN Copy (PDF/Image)</Label>
                            <Input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={e => setFile(e.target.files[0] || null)} className="mt-1" />
                            {existingFile && !file && (
                                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                                    <Upload size={12} /> {existingFile.split('/').pop()}
                                </p>
                            )}
                        </div>

                        <div className="md:col-span-3">
                            <Label>Remarks</Label>
                            <Textarea value={formData.remarks} onChange={e => setFormData({ ...formData, remarks: e.target.value })} className="mt-1" placeholder="Any additional notes..." />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Optional WO Link */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-purple-800">
                        <Search size={18} /> Link to Work Order <span className="text-sm font-normal text-purple-500">(Optional)</span>
                    </CardTitle>
                    <p className="text-xs text-purple-600 mt-1">
                        Search eligible posted labour-only work orders for this customer. Selecting one loads its line items immediately.
                    </p>
                </CardHeader>
                <CardContent>
                    <div className="max-w-2xl space-y-3">
                        <div className="relative">
                            <Label>Link Work Order</Label>
                            <Input
                                type="text"
                                value={woSearch}
                                onChange={e => setWoSearch(e.target.value)}
                                className="mt-1"
                                disabled={!formData.customer_id || linkedWOActive}
                                placeholder={
                                    linkedWOActive
                                        ? 'Remove the selected work order to choose another'
                                        : formData.customer_id
                                            ? 'Type to search Work Order (e.g. WO-2026-0027)...'
                                            : 'Please select a customer first'
                                }
                            />
                            {woSearch && !linkedWOActive && (
                                <div className="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-md border bg-white shadow-lg">
                                    {searchingWOs ? (
                                        <div className="px-4 py-3 text-sm text-slate-500">Searching work orders...</div>
                                    ) : woResults.length > 0 ? (
                                        woResults.map((wo) => (
                                            <button
                                                key={wo.id}
                                                type="button"
                                                className="w-full px-4 py-3 text-left hover:bg-slate-50"
                                                onClick={() => handleSelectWO(wo)}
                                            >
                                                <div className="font-medium text-slate-900">{wo.wo_number}</div>
                                                <div className="text-xs text-slate-500">
                                                    {wo.customer_po_number ? `Customer PO: ${wo.customer_po_number}` : 'No customer PO'}{wo.total_pending_qty ? ` | Pending: ${fmtQty(wo.total_pending_qty)}` : ''}
                                                </div>
                                            </button>
                                        ))
                                    ) : (
                                        <div className="px-4 py-3 text-sm text-slate-500">No eligible work orders found for this customer</div>
                                    )}
                                </div>
                            )}
                        </div>
                        {selectedWO && (
                            <div className="flex flex-wrap gap-2">
                                <div className="flex items-center gap-2 rounded-md bg-purple-100 px-3 py-2 text-sm font-medium text-purple-800">
                                    <span>{selectedWO.wo_number}</span>
                                    <X size={14} className="cursor-pointer" onClick={clearLinkedWO} />
                                </div>
                            </div>
                        )}
                        {fetchingWO && (
                            <p className="text-xs text-purple-600 flex items-center gap-2">
                                <Loader2 size={14} className="animate-spin" /> Loading linked work order details...
                            </p>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Line Items - identical columns to Work Order */}
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                        <FileText size={18} /> Line Items
                    </CardTitle>
                    <Button type="button" variant="outline" size="sm" onClick={addItem} disabled={linkedWOActive}>
                        <Plus size={14} className="mr-1" /> Add Item
                    </Button>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="p-2 text-left">Sr</th>
                                    <th className="p-2 text-left">Item Code</th>
                                    <th className="p-2 text-left">Description</th>
                                    <th className="p-2 text-left">HSN/SAC</th>
                                    <th className="p-2 text-right">Ordered</th>
                                    <th className="p-2 text-right">Prev. Received</th>
                                    <th className="p-2 text-right">Pending</th>
                                    <th className="p-2 text-left">Qty</th>
                                    <th className="p-2 text-left">Unit</th>
                                    <th className="p-2 text-right">Rate (Rs.)</th>
                                    <th className="p-2 text-right">Amount (Rs.)</th>
                                    <th className="p-2 text-left">Schedule Date</th>
                                    <th className="p-2 text-right">GST %</th>
                                    <th className="p-2 text-right">GST Amt</th>
                                    <th className="p-2 text-right">SGST</th>
                                    <th className="p-2 text-right">CGST</th>
                                    <th className="p-2"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {items.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50">
                                        <td className="p-2 font-mono text-slate-600">{idx + 1}</td>
                                        <td className="p-2">
                                            <textarea
                                                className="w-48 min-h-[60px] p-2 text-sm border border-slate-300 rounded-md resize-y"
                                                value={item.item_code}
                                                onChange={e => updateItem(idx, 'item_code', e.target.value)}
                                                placeholder="Item code/description"
                                                rows={2}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <textarea
                                                className="w-36 min-h-[60px] p-2 text-sm border border-slate-300 rounded-md resize-y"
                                                value={item.operation}
                                                onChange={e => updateItem(idx, 'operation', e.target.value)}
                                                placeholder="Description"
                                                rows={2}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <HsnInlineAutocomplete
                                                value={item.hsn_sac}
                                                onSelect={(hsn) => {
                                                    if (hsn) {
                                                        updateItem(idx, 'hsn_sac', hsn.hsn_code)
                                                        updateItem(idx, 'gst_rate', hsn.gst_rate)
                                                    }
                                                }}
                                                className="w-28"
                                            />
                                        </td>
                                        <td className="p-2 text-right font-medium text-slate-700">{item.wo_item_id ? fmtQty(item.quantity_ordered) : '-'}</td>
                                        <td className="p-2 text-right font-medium text-orange-600">{item.wo_item_id ? fmtQty(item.quantity_received_history) : '-'}</td>
                                        <td className="p-2 text-right font-semibold text-green-600">{item.wo_item_id ? fmtQty(item.quantity_pending) : '-'}</td>
                                        <td className="p-2">
                                            <Input className="w-20" type="number" step="0.001" value={item.qty}
                                                max={item.wo_item_id ? item.quantity_pending : undefined}
                                                onChange={e => updateItem(idx, 'qty', e.target.value)} placeholder="0" />
                                            {item.wo_item_id && (
                                                <p className="text-[11px] text-slate-500 mt-1">max {fmtQty(item.quantity_pending)}</p>
                                            )}
                                        </td>
                                        <td className="p-2">
                                            <Input className="w-20" value={item.unit}
                                                onChange={e => updateItem(idx, 'unit', e.target.value)} placeholder="Nos" />
                                        </td>
                                        <td className="p-2">
                                            <Input className="w-24 text-right" type="number" step="0.01" value={item.rate_inr}
                                                onChange={e => updateItem(idx, 'rate_inr', e.target.value)} placeholder="0" />
                                        </td>
                                        <td className="p-2 text-right font-mono font-semibold text-sm">{fmt(item.amount_inr)}</td>
                                        <td className="p-2">
                                            <Input className="w-36" type="date" value={item.schedule_date}
                                                onChange={e => updateItem(idx, 'schedule_date', e.target.value)} />
                                        </td>
                                        <td className="p-2">
                                            <Input className="w-20 text-right" type="number" step="1" value={item.gst_rate}
                                                onChange={e => updateItem(idx, 'gst_rate', e.target.value)} placeholder="18" />
                                        </td>
                                        <td className="p-2 text-right font-mono text-xs">{fmt(item.gst_amount)}</td>
                                        <td className="p-2 text-right font-mono text-xs">{fmt(item.sgst_amount)}</td>
                                        <td className="p-2 text-right font-mono text-xs">{fmt(item.cgst_amount)}</td>
                                        <td className="p-2">
                                            {items.length > 1 && (
                                                <Button type="button" size="sm" variant="ghost" onClick={() => removeItem(idx)}>
                                                    <Trash2 size={14} className="text-red-500" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="bg-slate-50 border-t">
                                <tr>
                                    <td colSpan={10} className="p-2 text-right font-semibold text-sm">Totals:</td>
                                    <td className="p-2 text-right font-mono font-bold">{fmt(totals.amount)}</td>
                                    <td colSpan={2} className="p-2 text-right font-semibold text-sm">Total GST:</td>
                                    <td className="p-2 text-right font-mono font-bold" colSpan={3}>{fmt(totals.gst)}</td>
                                    <td />
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex justify-start gap-4 rounded-xl bg-white p-6 shadow-sm">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    {loading ? 'Saving...' : editMode ? 'Update Draft' : 'Save as Draft'}
                </Button>
            </div>
        </form>
    )
}


