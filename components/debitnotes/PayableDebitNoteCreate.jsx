'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ArrowLeft, Download, FileText, Save, Upload, X } from 'lucide-react'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'

async function readApiJson(response, fallbackMessage = 'Request failed') {
    const text = await response.text()
    let payload = null

    try {
        payload = text ? JSON.parse(text) : {}
    } catch (_error) {
        const trimmed = text.trim()
        const isHtml = trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')
        throw new Error(isHtml ? 'API returned an HTML page instead of JSON. Restart the backend/dev server and try again.' : fallbackMessage)
    }

    if (!response.ok || payload?.success === false) {
        throw new Error(payload?.error || fallbackMessage)
    }

    return payload
}

export default function PayableDebitNoteCreate({ config, onSave, onCancel, editMode = false, editingNote = null }) {
    const [entities, setEntities] = useState([])
    const [invoices, setInvoices] = useState([])
    const [loading, setLoading] = useState(false)
    const [selectedInvoice, setSelectedInvoice] = useState(null)
    const [attachmentFile, setAttachmentFile] = useState(null)
    const [existingAttachment, setExistingAttachment] = useState(null)
    const [formData, setFormData] = useState({
        entity_id: '',
        invoice_id: '',
        debit_note_date: todayDateInput(),
        amount: '',
        reason: '',
        notes: ''
    })

    useEffect(() => {
        fetchEntities()
        if (editMode && editingNote) {
            const entityId = String(editingNote[config.entityIdField] || '')
            setFormData({
                entity_id: entityId,
                invoice_id: String(editingNote.invoice_id || ''),
                debit_note_date: toDateInputValue(editingNote.debit_note_date),
                amount: String(editingNote.amount || ''),
                reason: editingNote.reason || '',
                notes: editingNote.notes || ''
            })
            setSelectedInvoice({
                id: editingNote.invoice_id,
                invoice_number: editingNote.invoice_number,
                [config.externalInvoiceField]: editingNote[config.externalInvoiceField],
                grand_total: editingNote.invoice_amount,
                total_debit_note_amount: editingNote.total_debit_note_amount,
                amount_paid: editingNote.amount_paid,
                max_debit_note_amount: Math.max(
                    0,
                    Number(editingNote.invoice_amount || 0) -
                    Number(editingNote.total_debit_note_amount || 0) -
                    Number(editingNote.amount_paid || 0)
                )
            })
            if (editingNote.attachment_path) setExistingAttachment(editingNote.attachment_path)
            fetchInvoicesForEntity(entityId)
        }
    }, [editMode, editingNote])

    const fetchEntities = async () => {
        try {
            const res = await fetch(config.entityApi)
            const data = await readApiJson(res, `Error fetching ${config.entityLabelPlural}`)
            setEntities(data.data || [])
        } catch (error) {
            console.error(`Error fetching ${config.entityLabelPlural}:`, error)
            alert(error.message || `Error fetching ${config.entityLabelPlural}`)
        }
    }

    const fetchInvoicesForEntity = async (entityId) => {
        if (!entityId) {
            setInvoices([])
            return
        }
        try {
            const res = await fetch(config.invoicesForDebitNoteApi(entityId))
            const data = await readApiJson(res, `Error fetching ${config.entityLabel} invoices`)
            setInvoices(data.data || [])
        } catch (error) {
            console.error(`Error fetching ${config.entityLabel} invoices:`, error)
            alert(error.message || `Error fetching ${config.entityLabel} invoices`)
        }
    }

    const handleEntityChange = (entityId) => {
        setFormData({ ...formData, entity_id: entityId, invoice_id: '' })
        setSelectedInvoice(null)
        fetchInvoicesForEntity(entityId)
    }

    const handleInvoiceChange = (invoiceId) => {
        setFormData({ ...formData, invoice_id: invoiceId })
        setSelectedInvoice(invoices.find(invoice => String(invoice.id) === String(invoiceId)) || null)
    }

    const formatCurrency = (amount) => new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2
    }).format(amount || 0)

    const getInvoiceLabel = (invoice) => {
        const externalNo = invoice?.[config.externalInvoiceField]
        return externalNo ? `${invoice.invoice_number} / ${externalNo}` : invoice?.invoice_number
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

    const handleSubmit = async (event) => {
        event.preventDefault()
        if (!formData.entity_id || !formData.invoice_id || !formData.debit_note_date || !formData.amount) {
            alert('Please fill all required fields')
            return
        }

        const amount = parseFloat(formData.amount)
        if (amount <= 0) {
            alert('Amount must be greater than zero')
            return
        }

        if (selectedInvoice) {
            const maxAllowed = getMaxDebitNoteAmount()
            if (maxAllowed !== null && amount > maxAllowed) {
                alert(`Maximum allowed amount is ${formatCurrency(maxAllowed)}`)
                return
            }
        }

        setLoading(true)
        try {
            const url = editMode ? `${config.endpointBase}/${editingNote.id}` : config.endpointBase
            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    [config.entityIdField]: formData.entity_id,
                    invoice_id: formData.invoice_id,
                    debit_note_date: formData.debit_note_date,
                    amount,
                    reason: formData.reason,
                    notes: formData.notes
                })
            })
            const data = await readApiJson(res, 'Error saving debit note')

            const noteId = editMode ? editingNote.id : data.data.id
            if (attachmentFile && noteId) {
                const fileFormData = new FormData()
                fileFormData.append('attachment', attachmentFile)
                const uploadResponse = await fetch(`${config.endpointBase}/${noteId}/upload`, { method: 'POST', body: fileFormData })
                await readApiJson(uploadResponse, 'Debit note saved, but attachment upload failed')
            }

            alert(data.message || 'Debit note saved successfully')
            onSave()
        } catch (error) {
            console.error('Error saving debit note:', error)
            alert(error.message || 'Error saving debit note')
        } finally {
            setLoading(false)
        }
    }

    const removeAttachment = async () => {
        if (existingAttachment && editMode) {
            if (!confirm('Remove existing attachment?')) return
            try {
                const response = await fetch(`${config.endpointBase}/${editingNote.id}/attachment`, { method: 'DELETE' })
                await readApiJson(response, 'Error removing attachment')
                setExistingAttachment(null)
            } catch (error) {
                console.error('Error removing attachment:', error)
                alert(error.message || 'Error removing attachment')
            }
            return
        }
        setAttachmentFile(null)
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" onClick={onCancel}>
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
                <h1 className="text-2xl font-bold">
                    {editMode ? `Edit Debit Note ${editingNote?.debit_note_number}` : `Create ${config.title}`}
                </h1>
            </div>

            <form onSubmit={handleSubmit}>
                <Card className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                {config.entityLabel} <span className="text-red-500">*</span>
                            </label>
                            <SearchablePicker
                                items={entities}
                                value={formData.entity_id}
                                placeholder={`Search ${config.entityLabel.toLowerCase()}`}
                                searchPlaceholder={`Search ${config.entityLabelPlural.toLowerCase()}`}
                                onSelect={(value) => handleEntityChange(value)}
                                getLabel={(item) => item[config.entityNameField]}
                                getSearchText={(item) => `${item[config.entityNameField] || ''} ${item[config.entityCodeField] || ''}`}
                                getSubtext={(item) => item[config.entityCodeField] || ''}
                                disabled={editMode}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Invoice <span className="text-red-500">*</span>
                            </label>
                            <SearchablePicker
                                items={invoices}
                                value={formData.invoice_id}
                                placeholder={formData.entity_id ? 'Search invoice' : `Select ${config.entityLabel.toLowerCase()} first`}
                                searchPlaceholder="Search invoices"
                                onSelect={(value) => handleInvoiceChange(value)}
                                getValue={(item) => String(item.id)}
                                getLabel={(item) => getInvoiceLabel(item)}
                                getSearchText={(item) => `${item.invoice_number || ''} ${item[config.externalInvoiceField] || ''} ${item.grand_total || ''}`}
                                getSubtext={(item) => `${formatCurrency(item.grand_total)} | Max DN: ${formatCurrency(item.max_debit_note_amount)}`}
                                disabled={editMode || !formData.entity_id}
                            />
                        </div>

                        {selectedInvoice && (
                            <div className="md:col-span-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
                                <h3 className="font-semibold text-blue-800 mb-2">Selected Invoice Details</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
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

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Debit Note Date <span className="text-red-500">*</span>
                            </label>
                            <Input
                                type="date"
                                value={formData.debit_note_date}
                                onChange={(event) => setFormData({ ...formData, debit_note_date: event.target.value })}
                            />
                        </div>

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
                                onChange={(event) => handleAmountChange(event.target.value)}
                                onBlur={() => handleAmountChange(formData.amount)}
                                placeholder="Enter debit note amount"
                            />
                            {selectedInvoice && (
                                <p className="text-xs text-slate-500 mt-1">
                                    Maximum allowed: {formatCurrency(getMaxDebitNoteAmount())}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Reason</label>
                            <Select value={formData.reason} onValueChange={(value) => setFormData({ ...formData, reason: value })}>
                                <SelectTrigger><SelectValue placeholder="Select reason" /></SelectTrigger>
                                <SelectContent>
                                    {config.reasons.map(reason => (
                                        <SelectItem key={reason} value={reason}>{reason}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-2">Notes</label>
                            <textarea
                                className="w-full border border-slate-300 rounded-md p-3 min-h-[80px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                                value={formData.notes}
                                onChange={(event) => setFormData({ ...formData, notes: event.target.value })}
                                placeholder="Additional notes..."
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                <Upload size={14} className="inline mr-1" />
                                Attach Debit Note Document
                            </label>
                            {existingAttachment ? (
                                <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <FileText size={20} className="text-green-600" />
                                        <span className="text-sm text-green-800">Existing attachment</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openProtectedFile(config.fileResource, editingNote.id, 'attachment').catch(error => alert(`Unable to open attachment: ${error.message}`))}
                                            className="inline-flex items-center px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                                        >
                                            <Download size={14} className="mr-1" /> Download
                                        </button>
                                        <button
                                            type="button"
                                            onClick={removeAttachment}
                                            className="inline-flex items-center px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                                        >
                                            <X size={14} className="mr-1" /> Remove
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3">
                                    <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                                        onChange={(event) => setAttachmentFile(event.target.files?.[0] || null)}
                                        className="flex-1 border border-slate-300 rounded-md p-2 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                    />
                                    {attachmentFile && (
                                        <button type="button" onClick={() => setAttachmentFile(null)} className="p-2 text-red-600 hover:bg-red-50 rounded">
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
                        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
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
