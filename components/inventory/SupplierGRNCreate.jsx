'use client'
import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Save, Search, FileText, Truck, Upload, X, Download, Plus, HelpCircle } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import { normalizeVehicleNumber } from '@/lib/vehicle-number'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

export default function SupplierGRNCreate({ onSave, onCancel, editMode = false, editingGRN = null }) {
    const [loading, setLoading] = useState(false)
    const [warehouses, setWarehouses] = useState([])
    const [poSearch, setPoSearch] = useState('')
    const [poResults, setPoResults] = useState([])
    const [selectedPOs, setSelectedPOs] = useState([]) // Multiple POs
    const [items, setItems] = useState([])

    const [formData, setFormData] = useState({
        grn_date: todayDateInput(),
        received_date: todayDateInput(),
        received_by: '',
        supplier_challan_no: '',
        supplier_challan_date: '',
        eway_bill_number: '',
        vehicle_number: '',
        terms_conditions: '',
        notes: ''
    })

    const [challanFile, setChallanFile] = useState(null)
    const [ewayFile, setEwayFile] = useState(null)
    const challanInputRef = useRef(null)
    const ewayInputRef = useRef(null)

    useEffect(() => {
        const loadInitialData = async () => {
            try {
                const res = await fetch('/api/warehouses')
                const data = await res.json()
                if (data.success) setWarehouses(data.data || [])
            } catch (error) {
                console.error('Error fetching warehouses:', error)
            }
        }

        loadInitialData()
        if (!editMode) {
            fetchDefaultTerms('supplier_grn').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching supplier GRN default terms:', error))
        }
        if (editMode && editingGRN) {
            const cleanItems = (editingGRN.items || []).map(item => ({
                ...item,
                qty_received: parseFloat(item.qty_received || 0).toString(),
                ordered_qty: parseFloat(item.ordered_qty || 0).toString(),
                already_received: parseFloat(item.already_received || 0).toString(),
                already_short_closed: parseFloat(item.already_short_closed || 0).toString(),
                balance_to_receive: parseFloat(
                    item.balance_to_receive ??
                    (parseFloat(item.pending_quantity || 0) + parseFloat(item.qty_received || 0) + parseFloat(item.quantity_short_closed || 0))
                ).toString(),
                quantity_short_closed: parseFloat(item.quantity_short_closed || 0).toString(),
                shortfall_reason: item.shortfall_reason || '',
                restrict_to_ordered_qty: item.restrict_to_ordered_qty !== false,
                ui_error: ''
            }))

            queueMicrotask(() => {
                setFormData({
                    grn_date: toDateInputValue(editingGRN.grn_date),
                    received_date: toDateInputValue(editingGRN.received_date),
                    received_by: editingGRN.received_by || '',
                    supplier_challan_no: editingGRN.supplier_challan_no || '',
                    supplier_challan_date: toDateInputValue(editingGRN.supplier_challan_date),
                    eway_bill_number: editingGRN.eway_bill_number || '',
                    vehicle_number: normalizeVehicleNumber(editingGRN.vehicle_number || ''),
                    terms_conditions: editingGRN.terms_conditions || '',
                    notes: editingGRN.notes || ''
                })
                if (editingGRN.po_id) {
                    setSelectedPOs([{
                        id: editingGRN.po_id,
                        po_number: editingGRN.po_number,
                        supplier_name: editingGRN.supplier_name
                    }])
                }
                setItems(cleanItems)
            })
        }
    }, [editMode, editingGRN])

    const searchPOs = async (q) => {
        setPoSearch(q)
        if (q.length < 2) {
            setPoResults([])
            return
        }
        try {
            const res = await fetch(`/api/supplier-pos-for-grn?q=${encodeURIComponent(q)}`)
            const data = await res.json()
            if (data.success) {
                // Filter out already selected POs
                const filtered = data.data.filter(po => !selectedPOs.find(s => s.id === po.id))
                setPoResults(filtered || [])
            }
        } catch (error) {
            console.error('Error searching POs:', error)
        }
    }

    const selectPO = async (po) => {
        setPoSearch('')
        setPoResults([])

        // Fetch PO items
        try {
            const res = await fetch(`/api/supplier-purchase-orders/${po.id}/items-for-grn`)
            const data = await res.json()
            if (data.success) {
                const loadedItems = data.data.items.map(item => ({
                    ...item,
                    po_id: po.id,
                    po_number: po.po_number,
                    qty_received: parseFloat(item.balance_to_receive || 0).toString(), // Default to full balance (clean)
                    quantity_short_closed: '0',
                    shortfall_reason: '',
                    restrict_to_ordered_qty: true,
                    warehouse_id: warehouses.find(w => w.is_default)?.id || null,
                    ui_error: ''
                }))
                // Add PO to selected list
                setSelectedPOs(prev => [...prev, po])
                // Add items to the list
                setItems(prev => [...prev, ...loadedItems])
            } else {
                toast.error(data.error)
            }
        } catch (error) {
            console.error('Error fetching PO items:', error)
        }
    }

    const removePO = (poId) => {
        setSelectedPOs(prev => prev.filter(p => p.id !== poId))
        setItems(prev => prev.filter(item => item.po_id !== poId))
    }

    const getShortCloseLimit = (item, qtyValue = item.qty_received) => {
        const balance = Number(item.balance_to_receive) || 0
        const qty = Number(qtyValue) || 0
        return Math.max(0, balance - Math.min(qty, balance))
    }

    const updateItemQty = (index, qty) => {
        setItems((prevItems) => {
            const updated = [...prevItems]
            const item = updated[index]
            if (!item) {
                return prevItems
            }

            if (qty === '') {
                updated[index] = {
                    ...item,
                    qty_received: '',
                    ui_error: ''
                }
                return updated
            }

            const parsedQty = Number(qty)
            const maxQty = Number(item.balance_to_receive) || 0
            if (item.restrict_to_ordered_qty !== false && Number.isFinite(parsedQty) && parsedQty > maxQty) {
                updated[index] = {
                    ...item,
                    qty_received: String(maxQty),
                    quantity_short_closed: '0',
                    ui_error: `Max quantity allowed is ${maxQty} because only ${maxQty} qty is left to receive against this PO balance.`
                }
                return updated
            }

            const shortCloseLimit = getShortCloseLimit(item, qty)
            const currentShortClose = Number(item.quantity_short_closed) || 0
            updated[index] = {
                ...item,
                qty_received: qty,
                quantity_short_closed: String(Math.min(currentShortClose, shortCloseLimit)),
                ui_error: ''
            }
            return updated
        })
    }

    const toggleQtyRestriction = (index, checked) => {
        setItems(prevItems => {
            const updated = [...prevItems]
            const item = updated[index]
            if (!item) return prevItems

            const balance = Number(item.balance_to_receive) || 0
            const qty = Number(item.qty_received) || 0
            updated[index] = {
                ...item,
                restrict_to_ordered_qty: checked,
                qty_received: checked && qty > balance ? String(balance) : item.qty_received,
                quantity_short_closed: checked && qty > balance ? '0' : item.quantity_short_closed,
                ui_error: ''
            }
            return updated
        })
    }

    const updateShortCloseQty = (index, qty) => {
        setItems(prevItems => {
            const updated = [...prevItems]
            const item = updated[index]
            if (!item) return prevItems

            if (qty === '') {
                updated[index] = { ...item, quantity_short_closed: '', ui_error: '' }
                return updated
            }

            const limit = getShortCloseLimit(item)
            const parsedQty = Math.max(0, Number(qty) || 0)
            updated[index] = {
                ...item,
                quantity_short_closed: String(Math.min(parsedQty, limit)),
                ui_error: parsedQty > limit ? `Short-close max is ${limit}` : ''
            }
            return updated
        })
    }

    const updateShortfallReason = (index, reason) => {
        setItems(prevItems => {
            const updated = [...prevItems]
            if (!updated[index]) return prevItems
            updated[index] = { ...updated[index], shortfall_reason: reason }
            return updated
        })
    }

    const receiveAll = () => {
        const updated = items.map(item => ({
            ...item,
            qty_received: parseFloat(item.balance_to_receive).toString(),
            quantity_short_closed: '0',
            shortfall_reason: '',
            restrict_to_ordered_qty: true,
            ui_error: ''
        }))
        setItems(updated)
    }

    const handleFileUpload = async (file, type) => {
        if (!file) return null

        const formDataUpload = new FormData()
        formDataUpload.append('file', file)
        formDataUpload.append('folder', 'grn-attachments')

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: formDataUpload
            })
            const data = await res.json()
            if (data.success) return data.filePath
        } catch (error) {
            console.error('Error uploading file:', error)
        }
        return null
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (selectedPOs.length === 0) {
            toast.warning('Please select at least one Supplier PO')
            return
        }

        const validItems = items.filter(item => parseFloat(item.qty_received) > 0)
        if (validItems.length === 0) {
            toast.warning('Please enter quantity for at least one item')
            return
        }

        setLoading(true)
        try {
            // Upload files if any
            let challanUrl = editingGRN?.challan_attachment_url || null
            let ewayUrl = editingGRN?.eway_attachment_url || null

            if (challanFile) {
                challanUrl = await handleFileUpload(challanFile, 'challan')
            }
            if (ewayFile) {
                ewayUrl = await handleFileUpload(ewayFile, 'eway')
            }

            const payload = {
                po_ids: selectedPOs.map(p => p.id), // Multiple PO IDs
                po_id: selectedPOs[0]?.id, // Primary PO (for backward compat)
                ...formData,
                challan_attachment_url: challanUrl,
                eway_attachment_url: ewayUrl,
                items: validItems
            }

            const url = editMode
                ? `/api/supplier-grns/${editingGRN.id}`
                : '/api/supplier-grns'

            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()

            if (data.success) {
                toast.success(data.message || 'GRN saved successfully')
                onSave()
            } else {
                toast.error(data.error)
            }
        } catch (error) {
            console.error('Error saving GRN:', error)
            toast.error('Error saving GRN')
        }
        setLoading(false)
    }

    // Group items by PO for display
    const itemsByPO = {}
    items.forEach(item => {
        const poNum = item.po_number || 'Unknown'
        if (!itemsByPO[poNum]) itemsByPO[poNum] = []
        itemsByPO[poNum].push(item)
    })

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
                <h1 className="text-2xl font-semibold">
                    {editMode ? `Edit GRN ${editingGRN?.grn_number}` : 'Create Supplier GRN'}
                </h1>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* PO Selection - Multiple */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                        <FileText size={20} className="text-blue-600" />
                        <h3 className="font-semibold text-blue-800">Select Supplier PO(s) *</h3>
                        <span className="text-sm text-blue-600">(You can select multiple POs)</span>
                    </div>

                    {/* Selected POs */}
                    {selectedPOs.length > 0 && (
                        <div className="mb-4 flex flex-wrap gap-2">
                            {selectedPOs.map(po => (
                                <div key={po.id} className="bg-blue-100 px-3 py-2 rounded-lg flex items-center gap-2">
                                    <div>
                                        <div className="font-semibold text-blue-800 text-sm">{po.po_number}</div>
                                        <div className="text-xs text-blue-600">{po.supplier_name}</div>
                                    </div>
                                    {!editMode && (
                                        <X size={14} className="cursor-pointer hover:text-red-600" onClick={() => removePO(po.id)} />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Search for more POs */}
                    {!editMode && (
                        <div className="relative">
                            <Input
                                placeholder="Search PO number or supplier name to add..."
                                value={poSearch}
                                onChange={(e) => searchPOs(e.target.value)}
                            />
                            {poResults.length > 0 && (
                                <div className="absolute z-10 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
                                    {poResults.map(po => (
                                        <div
                                            key={po.id}
                                            className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b"
                                            onClick={() => selectPO(po)}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="font-medium text-blue-700">{po.po_number}</div>
                                                <div className="flex items-center gap-2">
                                                    <Badge className="bg-amber-100 text-amber-800">{po.status}</Badge>
                                                    <Plus size={14} className="text-green-600" />
                                                </div>
                                            </div>
                                            <div className="text-sm text-slate-600">{po.supplier_name}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </Card>

                {/* GRN Details */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <h3 className="font-semibold mb-4">GRN Details</h3>
                    <TooltipProvider>
                        <div className="grid grid-cols-4 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    GRN Date *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Date when this GRN is being created in your system</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    type="date"
                                    value={formData.grn_date}
                                    onChange={(e) => setFormData({ ...formData, grn_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Received Date *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Actual date when goods were physically received</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    type="date"
                                    value={formData.received_date}
                                    onChange={(e) => setFormData({ ...formData, received_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Received By
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Name of person who received the goods</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    value={formData.received_by}
                                    onChange={(e) => setFormData({ ...formData, received_by: e.target.value })}
                                    placeholder="Name of receiver"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Vehicle Number
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Registration number of delivery vehicle</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    value={formData.vehicle_number}
                                    onChange={(e) => setFormData({ ...formData, vehicle_number: normalizeVehicleNumber(e.target.value) })}
                                    placeholder="e.g., MH12AB1234"
                                />
                            </div>
                        </div>
                    </TooltipProvider>
                </Card>

                {/* Supplier Challan & E-Way Bill */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Truck size={16} /> Supplier Challan & E-Way Bill
                    </h3>
                    <div className="grid grid-cols-4 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Challan Number</label>
                            <Input
                                value={formData.supplier_challan_no}
                                onChange={(e) => setFormData({ ...formData, supplier_challan_no: e.target.value })}
                                placeholder="Supplier's challan #"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Challan Date</label>
                            <Input
                                type="date"
                                value={formData.supplier_challan_date}
                                onChange={(e) => setFormData({ ...formData, supplier_challan_date: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">E-Way Bill Number</label>
                            <Input
                                value={formData.eway_bill_number}
                                onChange={(e) => setFormData({ ...formData, eway_bill_number: e.target.value })}
                                placeholder="E-Way Bill #"
                            />
                        </div>
                        <div></div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Upload Challan Copy</label>
                            <input
                                type="file"
                                ref={challanInputRef}
                                className="hidden"
                                accept="image/*,.pdf"
                                onChange={(e) => setChallanFile(e.target.files[0])}
                            />
                            <Button type="button" variant="outline" onClick={() => challanInputRef.current?.click()}>
                                <Upload size={14} className="mr-2" />
                                {challanFile ? challanFile.name : 'Choose File'}
                            </Button>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Upload E-Way Bill</label>
                            <input
                                type="file"
                                ref={ewayInputRef}
                                className="hidden"
                                accept="image/*,.pdf"
                                onChange={(e) => setEwayFile(e.target.files[0])}
                            />
                            <Button type="button" variant="outline" onClick={() => ewayInputRef.current?.click()}>
                                <Upload size={14} className="mr-2" />
                                {ewayFile ? ewayFile.name : 'Choose File'}
                            </Button>
                        </div>
                    </div>
                </Card>

                {/* Items - Grouped by PO */}
                {items.length > 0 && (
                    <Card className="rounded-xl bg-white p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold">Received Items ({items.length} items from {selectedPOs.length} PO(s))</h3>
                            <Button type="button" variant="outline" size="sm" onClick={receiveAll}>
                                <Download size={14} className="mr-1" /> Receive All
                            </Button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-3 text-left">PO Number</th>
                                        <th className="p-3 text-left">Item Name</th>
                                        <th className="p-3 text-right">Ordered</th>
                                        <th className="p-3 text-right">Already Rcvd</th>
                                        <th className="p-3 text-right">Balance</th>
                                        <th className="p-3 text-right">Qty Received *</th>
                                        <th className="p-3 text-center">Restrict</th>
                                        <th className="p-3 text-right">Short Close</th>
                                        <th className="p-3 text-left">Shortfall Reason</th>
                                        <th className="p-3 text-left">Unit</th>
                                        <th className="p-3 text-right">Rate</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, i) => {
                                        const balanceQty = parseFloat(item.balance_to_receive) || 0
                                        const receivedQty = parseFloat(item.qty_received) || 0
                                        const shortClosedQty = parseFloat(item.quantity_short_closed) || 0
                                        const isShort = receivedQty + shortClosedQty < balanceQty
                                        const isOverReceived = receivedQty > balanceQty
                                        const shortCloseLimit = getShortCloseLimit(item)
                                        return (
                                            <tr key={i} className={`border-b ${isShort ? 'bg-amber-50' : isOverReceived ? 'bg-cyan-50' : ''}`}>
                                                <td className="p-3">
                                                    <Badge className="bg-blue-100 text-blue-700 text-xs">{item.po_number}</Badge>
                                                </td>
                                                <td className="p-3">{item.item_name}</td>
                                                <td className="p-3 text-right">{parseFloat(item.ordered_qty).toString()}</td>
                                                <td className="p-3 text-right text-slate-500">{parseFloat(item.already_received).toString()}</td>
                                                <td className="p-3 text-right font-medium text-blue-600">{parseFloat(item.balance_to_receive).toString()}</td>
                                                <td className="p-3 text-right">
                                                    <div className="flex flex-col items-end">
                                                        <Input
                                                            type="number"
                                                            step="0.001"
                                                            min="0"
                                                            max={item.restrict_to_ordered_qty !== false ? item.balance_to_receive : undefined}
                                                            value={item.qty_received}
                                                            onChange={(e) => updateItemQty(i, e.target.value)}
                                                            className="w-24 h-8 text-right"
                                                        />
                                                        {item.ui_error ? (
                                                            <div className="mt-1 w-40 text-[11px] font-medium leading-4 text-right text-rose-600">
                                                                {item.ui_error}
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                                                        <input
                                                            type="checkbox"
                                                            checked={item.restrict_to_ordered_qty !== false}
                                                            onChange={(e) => toggleQtyRestriction(i, e.target.checked)}
                                                            className="h-4 w-4 rounded border-slate-300"
                                                        />
                                                        Qty
                                                    </label>
                                                </td>
                                                <td className="p-3 text-right">
                                                    <Input
                                                        type="number"
                                                        step="0.001"
                                                        min="0"
                                                        max={shortCloseLimit}
                                                        value={item.quantity_short_closed || ''}
                                                        disabled={shortCloseLimit <= 0}
                                                        onChange={(e) => updateShortCloseQty(i, e.target.value)}
                                                        className="w-24 h-8 text-right"
                                                    />
                                                </td>
                                                <td className="p-3">
                                                    <Input
                                                        value={item.shortfall_reason || ''}
                                                        disabled={shortClosedQty <= 0}
                                                        onChange={(e) => updateShortfallReason(i, e.target.value)}
                                                        placeholder={shortClosedQty > 0 ? 'Accepted shortage reason' : '-'}
                                                        className="min-w-48 h-8"
                                                    />
                                                </td>
                                                <td className="p-3">{item.unit}</td>
                                                <td className="p-3 text-right">Rs. {parseFloat(item.unit_rate || 0).toString()}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">
                            * Amber means shortage remains. Cyan means over-receipt allowed because Restrict Qty is unchecked. Use Short Close when the shortage is accepted and should not remain pending.
                        </p>
                    </Card>
                )}

                {/* Terms & Notes */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">{DOCUMENT_TERM_LABELS.supplier_grn}</label>
                            <textarea
                                value={formData.terms_conditions}
                                onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })}
                                className="w-full p-3 border rounded-md min-h-[150px]"
                                placeholder="Standard receiving and acceptance terms for supplier GRNs..."
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Internal Notes</label>
                            <textarea
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                className="w-full p-3 border rounded-md min-h-[150px]"
                                placeholder="Any additional notes..."
                            />
                        </div>
                    </div>
                </Card>

                {/* Actions */}
                <div className="flex justify-start gap-4 rounded-xl bg-white p-6 shadow-sm">
                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                    <Button type="submit" disabled={loading || selectedPOs.length === 0} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Save size={16} className="mr-2" />
                        {loading ? 'Saving...' : (editMode ? 'Update GRN' : 'Save as Draft')}
                    </Button>
                </div>
            </form>
        </div>
    )
}

