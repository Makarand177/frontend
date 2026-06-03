'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ArrowLeft, Save, Upload, FileText, X, Download } from 'lucide-react'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'

export default function CustomerDebitNoteCreate({ onSave, onCancel, editMode = false, editingNote = null }) {
    const [customers, setCustomers] = useState([])
    const [invoices, setInvoices] = useState([])
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        customer_id: '',
        invoice_id: '',
        customer_dn_reference: '',
        debit_note_date: todayDateInput(),
        amount: '',
        reason: '',
        notes: ''
    })
    const [selectedInvoice, setSelectedInvoice] = useState(null)
    const [attachmentFile, setAttachmentFile] = useState(null)
    const [existingAttachment, setExistingAttachment] = useState(null)

    useEffect(() => {
        fetchCustomers()
        if (editMode && editingNote) {
            const invoiceAmount = Number(editingNote.invoice_amount || 0)
            const existingDebitNotes = Number(editingNote.total_debit_note_amount || 0)
            const amountPaid = Number(editingNote.amount_paid || 0)
            setFormData({
                customer_id: String(editingNote.customer_id),
                invoice_id: String(editingNote.invoice_id),
                customer_dn_reference: editingNote.customer_dn_reference || '',
                debit_note_date: toDateInputValue(editingNote.debit_note_date),
                amount: String(editingNote.amount),
                reason: editingNote.reason || '',
                notes: editingNote.notes || ''
            })
            // Set existing attachment if any
            if (editingNote.attachment_path) {
                setExistingAttachment(editingNote.attachment_path)
            }
            setSelectedInvoice({
                invoice_id: editingNote.invoice_id,
                invoice_number: editingNote.invoice_number,
                grand_total: invoiceAmount,
                total_debit_note_amount: existingDebitNotes,
                amount_paid: amountPaid,
                max_debit_note_amount: Math.max(0, invoiceAmount - existingDebitNotes - amountPaid)
            })
            // Fetch invoices for this customer
            fetchInvoicesForCustomer(editingNote.customer_id)
        }
    }, [editMode, editingNote])

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (error) {
            console.error('Error fetching customers:', error)
        }
    }

    const fetchInvoicesForCustomer = async (customerId) => {
        if (!customerId) {
            setInvoices([])
            return
        }
        try {
            const res = await fetch(`/api/customers/${customerId}/invoices-for-debit-note`)
            const data = await res.json()
            if (data.success) {
                setInvoices(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching invoices:', error)
        }
    }

    const handleCustomerChange = (customerId) => {
        setFormData({ ...formData, customer_id: customerId, invoice_id: '' })
        setSelectedInvoice(null)
        fetchInvoicesForCustomer(customerId)
    }

    const handleInvoiceChange = (invoiceId) => {
        setFormData({ ...formData, invoice_id: invoiceId })
        const inv = invoices.find(i => String(i.invoice_id) === invoiceId)
        setSelectedInvoice(inv || null)
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const getMaxDebitNoteAmount = () => {
        if (!selectedInvoice) return null
        const max = Number(selectedInvoice.max_debit_note_amount)
        return Number.isFinite(max) ? Math.max(0, max) : null
    }

    const handleAmountChange = (value) => {
        if (value === '') {
            setFormData({ ...formData, amount: '' })
            return
        }

        const numericValue = Number(value)
        if (!Number.isFinite(numericValue)) return

        const maxAllowed = getMaxDebitNoteAmount()
        if (maxAllowed !== null && numericValue > maxAllowed) {
            setFormData({ ...formData, amount: maxAllowed.toFixed(2) })
            return
        }

        setFormData({ ...formData, amount: value })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!formData.customer_id || !formData.invoice_id || !formData.debit_note_date || !formData.amount) {
            toast.info('Please fill all required fields')
            return
        }

        const amount = parseFloat(formData.amount)
        if (amount <= 0) {
            toast.info('Amount must be greater than zero')
            return
        }

        if (selectedInvoice) {
            const maxAllowed = getMaxDebitNoteAmount()
            if (maxAllowed !== null && amount > maxAllowed) {
                toast.warning(`Maximum allowed amount is ${formatCurrency(maxAllowed)}`)
                return
            }
        }

        setLoading(true)
        try {
            const url = editMode
                ? `/api/customer-debit-notes/${editingNote.id}`
                : '/api/customer-debit-notes'

            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    amount: parseFloat(formData.amount)
                })
            })
            const data = await res.json()

            if (data.success) {
                // Upload file if selected
                const noteId = editMode ? editingNote.id : data.data.id
                if (attachmentFile && noteId) {
                    const fileFormData = new FormData()
                    fileFormData.append('attachment', attachmentFile)
                    await fetch(`/api/customer-debit-notes/${noteId}/upload`, {
                        method: 'POST',
                        body: fileFormData
                    })
                }
                toast.success(data.message || 'Debit note saved successfully')
                onSave()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error saving debit note:', error)
            toast.error(error.message || 'Error saving debit note')
        }
        setLoading(false)
    }

    const handleFileChange = (e) => {
        const file = e.target.files[0]
        if (file) {
            setAttachmentFile(file)
        }
    }

    const removeAttachment = async () => {
        if (existingAttachment && editMode) {
            if (await confirm({
                title: 'Remove Attachment?',
                message: 'Remove existing attachment?',
                danger: true,
                confirmText: 'Yes, remove'
            })) {
                try {
                    await fetch(`/api/customer-debit-notes/${editingNote.id}/attachment`, {
                        method: 'DELETE'
                    })
                    setExistingAttachment(null)
                } catch (error) {
                    console.error('Error removing attachment:', error)
                }
            }
        } else {
            setAttachmentFile(null)
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" onClick={onCancel}>
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
                <h1 className="text-2xl font-bold">
                    {editMode ? `Edit Debit Note ${editingNote?.debit_note_number}` : 'Create Customer Debit Note'}
                </h1>
            </div>

            <form onSubmit={handleSubmit}>
                <Card className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Customer */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Customer <span className="text-red-500">*</span>
                            </label>
                            <SearchablePicker
                                items={customers}
                                value={formData.customer_id}
                                placeholder="Search customer"
                                searchPlaceholder="Search customers"
                                onSelect={(value) => handleCustomerChange(value)}
                                getLabel={(item) => item.customer_name}
                                getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                                getSubtext={(item) => item.customer_code || ''}
                                disabled={editMode}
                            />
                        </div>

                        {/* Invoice */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Invoice <span className="text-red-500">*</span>
                            </label>
                            <SearchablePicker
                                items={invoices}
                                value={formData.invoice_id}
                                placeholder={formData.customer_id ? 'Search invoice' : 'Select customer first'}
                                searchPlaceholder="Search invoices"
                                onSelect={(value) => handleInvoiceChange(value)}
                                getValue={(item) => String(item.invoice_id)}
                                getLabel={(item) => item.invoice_number}
                                getSearchText={(item) => `${item.invoice_number || ''} ${item.grand_total || ''}`}
                                getSubtext={(item) => `${formatCurrency(item.grand_total)} | Max DN: ${formatCurrency(item.max_debit_note_amount)}`}
                                disabled={editMode || !formData.customer_id}
                            />
                        </div>

                        {/* Selected Invoice Details */}
                        {selectedInvoice && (
                            <div className="col-span-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
                                <h3 className="font-semibold text-blue-800 mb-2">Selected Invoice Details</h3>
                                <div className="grid grid-cols-4 gap-4 text-sm">
                                    <div>
                                        <span className="text-slate-600">Invoice Amount:</span>
                                        <p className="font-semibold">{formatCurrency(selectedInvoice.grand_total)}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-600">Existing Debit Notes:</span>
                                        <p className="font-semibold text-red-600">{formatCurrency(selectedInvoice.total_debit_note_amount)}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-600">Amount Paid:</span>
                                        <p className="font-semibold text-green-600">{formatCurrency(selectedInvoice.amount_paid)}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-600">Max Debit Note Allowed:</span>
                                        <p className="font-semibold text-orange-600">{formatCurrency(selectedInvoice.max_debit_note_amount)}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Customer DN Reference */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Customer's Debit Note Reference
                            </label>
                            <Input
                                value={formData.customer_dn_reference}
                                onChange={(e) => setFormData({ ...formData, customer_dn_reference: e.target.value })}
                                placeholder="e.g. CN0011FFF01"
                            />
                        </div>

                        {/* Date */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Debit Note Date <span className="text-red-500">*</span>
                            </label>
                            <Input
                                type="date"
                                value={formData.debit_note_date}
                                onChange={(e) => setFormData({ ...formData, debit_note_date: e.target.value })}
                            />
                        </div>

                        {/* Amount */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Amount (Rs.) <span className="text-red-500">*</span>
                            </label>
                            <Input
                                type="number"
                                step="0.01"
                                min="0.01"
                                max={getMaxDebitNoteAmount() ?? undefined}
                                value={formData.amount}
                                onChange={(e) => handleAmountChange(e.target.value)}
                                onBlur={() => handleAmountChange(formData.amount)}
                                placeholder="Enter debit note amount"
                            />
                            {selectedInvoice && (
                                <p className="text-xs text-slate-500 mt-1">
                                    Maximum allowed: {formatCurrency(getMaxDebitNoteAmount())}
                                </p>
                            )}
                        </div>

                        {/* Reason */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Reason
                            </label>
                            <Select value={formData.reason} onValueChange={(v) => setFormData({ ...formData, reason: v })}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select reason" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Goods Returned">Goods Returned</SelectItem>
                                    <SelectItem value="Quality Issue">Quality Issue</SelectItem>
                                    <SelectItem value="Short Delivery">Short Delivery</SelectItem>
                                    <SelectItem value="Price Correction">Price Correction</SelectItem>
                                    <SelectItem value="Discount">Discount</SelectItem>
                                    <SelectItem value="Other">Other</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Notes */}
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Notes
                            </label>
                            <textarea
                                className="w-full border border-slate-300 rounded-md p-3 min-h-[80px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                placeholder="Additional notes..."
                            />
                        </div>

                        {/* Attachment */}
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                <Upload size={14} className="inline mr-1" />
                                Attach Debit Note Document
                            </label>

                            {/* Existing Attachment */}
                            {existingAttachment && (
                                <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <FileText size={20} className="text-green-600" />
                                        <span className="text-sm text-green-800">Existing attachment</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <a
                                            href="#"
                                            onClick={(event) => {
                                                event.preventDefault()
                                                openProtectedFile('customer-debit-notes', editingNote.id, 'attachment').catch((error) => {
                                                    toast.error(`Unable to open attachment: ${error.message}`)
                                                })
                                            }}
                                            className="inline-flex items-center px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                                        >
                                            <Download size={14} className="mr-1" /> Download
                                        </a>
                                        <button
                                            type="button"
                                            onClick={removeAttachment}
                                            className="inline-flex items-center px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                                        >
                                            <X size={14} className="mr-1" /> Remove
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* New File Input */}
                            {!existingAttachment && (
                                <div className="flex items-center gap-3">
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                                        onChange={handleFileChange}
                                        className="flex-1 border border-slate-300 rounded-md p-2 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                    />
                                    {attachmentFile && (
                                        <button
                                            type="button"
                                            onClick={() => setAttachmentFile(null)}
                                            className="p-2 text-red-600 hover:bg-red-50 rounded"
                                        >
                                            <X size={16} />
                                        </button>
                                    )}
                                </div>
                            )}
                            {attachmentFile && (
                                <p className="text-sm text-green-600 mt-2 flex items-center gap-1">
                                    <FileText size={14} /> {attachmentFile.name} selected
                                </p>
                            )}
                            <p className="text-xs text-slate-500 mt-1">Accepted formats: PDF, JPG, PNG, DOC (Max 10MB)</p>
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 mt-6 pt-6 border-t">
                        <Button type="button" variant="outline" onClick={onCancel}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            <Save size={16} className="mr-2" />
                            {loading ? 'Saving...' : (editMode ? 'Update Debit Note' : 'Create Debit Note')}
                        </Button>
                    </div>
                </Card>
            </form>
        </div>
    )
}

