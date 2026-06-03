'use client'
import { useState, useEffect, useRef } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Save, FileText, Upload, X, Plus, Download, HelpCircle, Truck } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import { formatSmartCurrency, formatSmartQuantity } from '@/lib/format-number'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import DocumentPageHeader from '@/components/ui/document-page-header'

const formatCurrency = (value) => formatSmartCurrency(value)

export default function SupplierInvoiceCreate({ onSave, onCancel, editMode = false, editingInvoice = null }) {
    const [loading, setLoading] = useState(false)
    const [poSearch, setPoSearch] = useState('')
    const [poResults, setPoResults] = useState([])
    const [selectedPOs, setSelectedPOs] = useState([])
    const [items, setItems] = useState([])
    const [supplier, setSupplier] = useState(null)

    const [formData, setFormData] = useState({
        invoice_date: todayDateInput(),
        supplier_invoice_no: '',
        supplier_invoice_date: '',
        due_date: '',
        linked_grn_numbers: '',
        terms_conditions: '',
        notes: ''
    })

    const [invoiceFile, setInvoiceFile] = useState(null)
    const invoiceInputRef = useRef(null)

    useEffect(() => {
        if (editMode && editingInvoice) {
            const nextItems = editingInvoice.items?.map(item => ({
                ...item,
                balance_to_bill: parseFloat(item.ordered_qty) - parseFloat(item.already_billed) + parseFloat(item.qty_billed)
            })) || []

            queueMicrotask(() => {
                setFormData({
                    invoice_date: toDateInputValue(editingInvoice.invoice_date),
                    supplier_invoice_no: editingInvoice.supplier_invoice_no || '',
                    supplier_invoice_date: toDateInputValue(editingInvoice.supplier_invoice_date),
                    due_date: toDateInputValue(editingInvoice.due_date),
                    linked_grn_numbers: editingInvoice.linked_grn_numbers || '',
                    terms_conditions: editingInvoice.terms_conditions || '',
                    notes: editingInvoice.notes || ''
                })
                setSupplier({
                    id: editingInvoice.supplier_id,
                    supplier_name: editingInvoice.supplier_name,
                    gstin: editingInvoice.supplier_gstin
                })
                setSelectedPOs(
                    Array.from(
                        new Map(
                            nextItems
                                .filter(item => item.po_id)
                                .map(item => [item.po_id, {
                                    id: item.po_id,
                                    po_number: item.po_number,
                                    supplier_name: editingInvoice.supplier_name
                                }])
                        ).values()
                    )
                )
                setItems(nextItems)
            })
        }
    }, [editMode, editingInvoice])

    useEffect(() => {
        if (!editMode) {
            fetchDefaultTerms('supplier_invoice').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching supplier invoice default terms:', error))
        }
    }, [editMode])

    const searchPOs = async (q) => {
        setPoSearch(q)
        if (q.length < 2) {
            setPoResults([])
            return
        }
        try {
            let url = `/api/supplier-pos-for-invoice?q=${encodeURIComponent(q)}`
            if (supplier) url += `&supplier_id=${supplier.id}`

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) {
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

        // Set supplier from first PO
        if (!supplier) {
            setSupplier({
                id: po.supplier_id,
                supplier_name: po.supplier_name,
                gstin: po.supplier_gstin
            })
        }

        // Fetch PO items with balance to bill
        try {
            const res = await fetch(`/api/supplier-purchase-orders/${po.id}/items-for-invoice`)
            const data = await res.json()
            if (data.success) {
                const loadedItems = data.data.items.map(item => ({
                    ...item,
                    po_id: po.id,
                    po_number: po.po_number,
                    qty_billed: item.balance_to_bill, // Default to full balance
                    amount: parseFloat(item.balance_to_bill) * parseFloat(item.rate || 0),
                    gst_amount: (parseFloat(item.balance_to_bill) * parseFloat(item.rate || 0) * parseFloat(item.gst_percent || 0)) / 100,
                    total_amount: (parseFloat(item.balance_to_bill) * parseFloat(item.rate || 0)) * (1 + parseFloat(item.gst_percent || 0) / 100)
                }))

                setSelectedPOs(prev => [...prev, po])
                setItems(prev => [...prev, ...loadedItems])
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error fetching PO items:', error)
        }
    }

    const removePO = (poId) => {
        setSelectedPOs(prev => prev.filter(p => p.id !== poId))
        setItems(prev => prev.filter(item => item.po_id !== poId))

        // Clear supplier if no POs left
        if (selectedPOs.length === 1) {
            setSupplier(null)
        }
    }

    const updateItemQty = (index, qty) => {
        const item = items[index]
        const maxQty = parseFloat(item.balance_to_bill) || 0
        const newQty = Math.min(parseFloat(qty) || 0, maxQty)

        const rate = parseFloat(item.rate) || 0
        const gstPercent = parseFloat(item.gst_percent) || 0
        const amount = newQty * rate
        const gstAmount = (amount * gstPercent) / 100

        const updated = [...items]
        updated[index] = {
            ...item,
            qty_billed: newQty,
            amount: amount,
            gst_amount: gstAmount,
            total_amount: amount + gstAmount
        }
        setItems(updated)
    }

    const billAll = () => {
        const updated = items.map(item => {
            const qty = parseFloat(item.balance_to_bill) || 0
            const rate = parseFloat(item.rate) || 0
            const gstPercent = parseFloat(item.gst_percent) || 0
            const amount = qty * rate
            const gstAmount = (amount * gstPercent) / 100

            return {
                ...item,
                qty_billed: qty,
                amount: amount,
                gst_amount: gstAmount,
                total_amount: amount + gstAmount
            }
        })
        setItems(updated)
    }

    const calculateTotals = () => {
        const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0)
        const totalGst = items.reduce((sum, item) => sum + (parseFloat(item.gst_amount) || 0), 0)
        const grandTotal = subtotal + totalGst

        return { subtotal, cgst: totalGst / 2, sgst: totalGst / 2, igst: 0, totalGst, grandTotal }
    }

    const handleFileUpload = async (file) => {
        if (!file) return null

        const formDataUpload = new FormData()
        formDataUpload.append('file', file)
        formDataUpload.append('folder', 'supplier-invoices')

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

        if (!supplier) {
            toast.info('Please select at least one Supplier PO')
            return
        }

        const validItems = items.filter(item => parseFloat(item.qty_billed) > 0)
        if (validItems.length === 0) {
            toast.info('Please enter quantity for at least one item')
            return
        }

        setLoading(true)
        try {
            let attachmentUrl = editingInvoice?.invoice_attachment_url || null
            if (invoiceFile) {
                attachmentUrl = await handleFileUpload(invoiceFile)
            }

            const totals = calculateTotals()

            const payload = {
                supplier_id: supplier.id,
                supplier_name: supplier.supplier_name,
                supplier_gstin: supplier.gstin,
                ...formData,
                subtotal: totals.subtotal,
                cgst_amount: totals.cgst,
                sgst_amount: totals.sgst,
                igst_amount: totals.igst,
                total_gst: totals.totalGst,
                grand_total: totals.grandTotal,
                invoice_attachment_url: attachmentUrl,
                terms_conditions: formData.terms_conditions,
                items: validItems
            }

            const url = editMode
                ? `/api/supplier-invoices/${editingInvoice.id}`
                : '/api/supplier-invoices'

            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()

            if (data.success) {
                toast.success(data.message || 'Invoice saved successfully')
                onSave()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error saving invoice:', error)
            toast.error(error.message || 'Error saving invoice')
        }
        setLoading(false)
    }

    const totals = calculateTotals()

    return (
        <div className="space-y-6">
            <DocumentPageHeader
                onBack={onCancel}
                kicker="Supplier Invoice"
                kickerIcon={FileText}
                title={editMode ? `Edit Invoice ${editingInvoice?.invoice_number}` : 'Create Supplier Invoice'}
                subtitle="Record supplier billing against selected purchase orders with GRN linkage and a cleaner commercial review before posting."
                metrics={[
                    { label: 'Supplier', value: supplier?.supplier_name || 'Not selected' },
                    { label: 'Linked POs', value: selectedPOs.length ? `${selectedPOs.length} selected` : 'Not selected' },
                    { label: 'Line Items', value: `${items.length}` },
                    { label: 'Grand Total', value: formatCurrency(totals.grandTotal), valueClassName: 'erp-numeric text-cyan-800' }
                ]}
            />

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* PO Selection */}
                <Card className="erp-document-section p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <FileText size={20} className="text-blue-600" />
                        <h3 className="font-semibold text-blue-800">Select Supplier PO(s) *</h3>
                        <span className="text-sm text-blue-600">(You can select multiple POs from same supplier)</span>
                    </div>

                    {/* Supplier Info */}
                    {supplier && (
                        <div className="mb-4 p-3 bg-white rounded-lg border">
                            <div className="font-semibold">{supplier.supplier_name}</div>
                            <div className="text-sm text-slate-500">GSTIN: {supplier.gstin || 'N/A'}</div>
                        </div>
                    )}

                    {/* Selected POs */}
                    {selectedPOs.length > 0 && (
                        <div className="mb-4 flex flex-wrap gap-2">
                            {selectedPOs.map(po => (
                                <div key={po.id} className="bg-blue-100 px-3 py-2 rounded-lg flex items-center gap-2">
                                    <div>
                                        <div className="font-semibold text-blue-800 text-sm">{po.po_number}</div>
                                    </div>
                                    {!editMode && (
                                        <X size={14} className="cursor-pointer hover:text-red-600" onClick={() => removePO(po.id)} />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Search for POs */}
                    {!editMode && (
                        <div className="relative">
                            <Input
                                placeholder={supplier ? "Search more POs from this supplier..." : "Search PO number or supplier name..."}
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
                                                    <Badge className="bg-green-100 text-green-800">{po.status}</Badge>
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

                {/* Invoice Details */}
                <Card className="erp-document-section p-6">
                    <h3 className="font-semibold mb-4">Invoice Details</h3>
                    <TooltipProvider>
                        <div className="grid grid-cols-4 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Invoice Date *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Date when this invoice is being recorded in your system</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    type="date"
                                    value={formData.invoice_date}
                                    onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Supplier Invoice No *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Invoice number printed on supplier&apos;s invoice document</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    value={formData.supplier_invoice_no}
                                    onChange={(e) => setFormData({ ...formData, supplier_invoice_no: e.target.value })}
                                    placeholder="Supplier&apos;s invoice number"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Supplier Invoice Date
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Date printed on supplier&apos;s invoice</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    type="date"
                                    value={formData.supplier_invoice_date}
                                    onChange={(e) => setFormData({ ...formData, supplier_invoice_date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    Due Date
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Payment due date as per supplier&apos;s credit terms</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    type="date"
                                    value={formData.due_date}
                                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* GRN Reference */}
                        <div className="mt-4 grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                                    <Truck size={14} className="text-blue-600" />
                                    Linked GRN Number(s)
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Enter GRN numbers that this invoice corresponds to. Separate multiple GRNs with commas.</TooltipContent>
                                    </Tooltip>
                                </label>
                                <Input
                                    value={formData.linked_grn_numbers}
                                    onChange={(e) => setFormData({ ...formData, linked_grn_numbers: e.target.value })}
                                    placeholder="e.g., SUP-GRN-2026-0001, SUP-GRN-2026-0002"
                                />
                            </div>
                        </div>
                    </TooltipProvider>

                    {/* File Upload */}
                    <div className="mt-4">
                        <label className="block text-sm font-medium text-slate-700 mb-2">Upload Invoice Copy (PDF/Image)</label>
                        <input
                            type="file"
                            ref={invoiceInputRef}
                            className="hidden"
                            accept="image/*,.pdf"
                            onChange={(e) => setInvoiceFile(e.target.files[0])}
                        />
                        <Button type="button" variant="outline" onClick={() => invoiceInputRef.current?.click()}>
                            <Upload size={14} className="mr-2" />
                            {invoiceFile ? invoiceFile.name : 'Choose File'}
                        </Button>
                        {editingInvoice?.invoice_attachment_url && !invoiceFile && (
                            <span className="ml-4 text-sm text-green-600">File attached</span>
                        )}
                    </div>
                </Card>

                {/* Items */}
                {items.length > 0 && (
                    <Card className="erp-document-section p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold">Invoice Items ({items.length} items from {selectedPOs.length} PO(s))</h3>
                            <Button type="button" variant="outline" size="sm" onClick={billAll}>
                                <Download size={14} className="mr-1" /> Bill All
                            </Button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-100">
                                    <tr>
                                        <th className="p-3 text-left">PO Number</th>
                                        <th className="p-3 text-left">Item Name</th>
                                        <th className="p-3 text-right">Ordered</th>
                                        <th className="p-3 text-right">Already Billed</th>
                                        <th className="p-3 text-right">Balance</th>
                                        <th className="p-3 text-right">Qty to Bill *</th>
                                        <th className="p-3 text-right">Rate</th>
                                        <th className="p-3 text-right">GST %</th>
                                        <th className="p-3 text-right">Amount</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, i) => {
                                        const isPartial = parseFloat(item.qty_billed) < parseFloat(item.balance_to_bill)
                                        return (
                                            <tr key={i} className={`border-b ${isPartial ? 'bg-amber-50' : ''}`}>
                                                <td className="p-3">
                                                    <Badge className="bg-blue-100 text-blue-700 text-xs">{item.po_number}</Badge>
                                                </td>
                                                <td className="p-3">{item.item_name}</td>
                                                <td className="p-3 text-right">{formatSmartQuantity(item.ordered_qty)}</td>
                                                <td className="p-3 text-right text-slate-500">{formatSmartQuantity(item.already_billed)}</td>
                                                <td className="p-3 text-right font-medium text-blue-600">{formatSmartQuantity(item.balance_to_bill)}</td>
                                                <td className="p-3 text-right">
                                                    <Input
                                                        type="number"
                                                        step="0.001"
                                                        min="0"
                                                        max={item.balance_to_bill}
                                                        value={item.qty_billed}
                                                        onChange={(e) => updateItemQty(i, e.target.value)}
                                                        className="w-24 h-8 text-right"
                                                    />
                                                </td>
                                                <td className="p-3 text-right">{formatSmartCurrency(item.rate)}</td>
                                                <td className="p-3 text-right">{item.gst_percent}%</td>
                                                <td className="p-3 text-right font-medium">{formatSmartCurrency(item.total_amount)}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}

                {/* Totals */}
                {items.length > 0 && (
                    <Card className="erp-document-section p-6">
                        <div className="flex justify-end">
                            <div className="w-80 space-y-2">
                                <div className="flex justify-between">
                                    <span>Subtotal:</span>
                                    <span className="font-medium">{formatSmartCurrency(totals.subtotal)}</span>
                                </div>
                                <div className="flex justify-between text-sm text-slate-600">
                                    <span>CGST:</span>
                                    <span>{formatSmartCurrency(totals.cgst)}</span>
                                </div>
                                <div className="flex justify-between text-sm text-slate-600">
                                    <span>SGST:</span>
                                    <span>{formatSmartCurrency(totals.sgst)}</span>
                                </div>
                                <div className="flex justify-between border-t pt-2 text-lg font-bold">
                                    <span>Grand Total:</span>
                                    <span className="text-green-600">{formatSmartCurrency(totals.grandTotal)}</span>
                                </div>
                            </div>
                        </div>
                    </Card>
                )}

                {/* Terms & Notes */}
                <Card className="erp-document-section p-6">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">{DOCUMENT_TERM_LABELS.supplier_invoice}</label>
                            <textarea
                                value={formData.terms_conditions}
                                onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })}
                                className="w-full p-3 border rounded-md min-h-[150px]"
                                placeholder="Standard supplier invoice verification and payment terms..."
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
                <div className="flex justify-end gap-4">
                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                    <Button type="submit" disabled={loading || !supplier} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Save size={16} className="mr-2" />
                        {loading ? 'Saving...' : (editMode ? 'Update Invoice' : 'Save as Draft')}
                    </Button>
                </div>
            </form>
        </div>
    )
}

