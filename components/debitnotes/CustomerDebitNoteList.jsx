'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, RefreshCw, Eye, ArrowLeft, Edit, XCircle, Download, FileText } from 'lucide-react'
import CustomerDebitNoteCreate from './CustomerDebitNoteCreate'
import { formatDateDisplay } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'

async function readApiJson(response, fallbackMessage = 'Request failed') {
    const text = await response.text()
    let payload = null

    try {
        payload = text ? JSON.parse(text) : {}
    } catch (_error) {
        throw new Error(fallbackMessage)
    }

    if (!response.ok || payload?.success === false) {
        throw new Error(payload?.error || fallbackMessage)
    }

    return payload
}

export default function CustomerDebitNoteList() {
    const [debitNotes, setDebitNotes] = useState([])
    const [customers, setCustomers] = useState([])
    const [showCreate, setShowCreate] = useState(false)
    const [viewingNote, setViewingNote] = useState(null)
    const [editingNote, setEditingNote] = useState(null)
    const [loading, setLoading] = useState(false)
    const [showCancelModal, setShowCancelModal] = useState(false)
    const [cancellingNote, setCancellingNote] = useState(null)
    const [cancelReason, setCancelReason] = useState('')
    const [filters, setFilters] = useState({
        search: '',
        customer_id: 'all',
        status: 'all',
        from_date: '',
        to_date: ''
    })

    useEffect(() => {
        fetchDebitNotes()
        fetchCustomers()
        checkUrlParams()
    }, [])

    useEffect(() => {
        fetchDebitNotes()
    }, [filters])

    // Check URL for view parameter
    const checkUrlParams = async () => {
        const hash = window.location.hash
        if (hash.includes('?view=')) {
            const viewId = hash.split('?view=')[1]
            if (viewId) {
                try {
                    const res = await fetch(`/api/customer-debit-notes/${viewId}`)
                    const data = await readApiJson(res, 'Error loading debit note')
                    setViewingNote(data.data)
                } catch (error) {
                    console.error('Error fetching debit note from URL:', error)
                    toast.error(error.message || 'Error loading debit note')
                }
            }
        }
    }

    const fetchDebitNotes = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.customer_id !== 'all') params.set('customer_id', filters.customer_id)
            if (filters.status !== 'all') params.set('status', filters.status)
            if (filters.from_date) params.set('from_date', filters.from_date)
            if (filters.to_date) params.set('to_date', filters.to_date)
            const url = params.toString() ? `/api/customer-debit-notes?${params.toString()}` : '/api/customer-debit-notes'
            const res = await fetch(url)
            const data = await readApiJson(res, 'Error fetching debit notes')
            setDebitNotes(data.data || [])
        } catch (error) {
            console.error('Error fetching debit notes:', error)
            toast.error(error.message || 'Error fetching debit notes')
        }
        setLoading(false)
    }

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await readApiJson(res, 'Error fetching customers')
            setCustomers(data.data || [])
        } catch (error) {
            console.error('Error fetching customers:', error)
            toast.error(error.message || 'Error fetching customers')
        }
    }

    const handleSave = () => {
        setShowCreate(false)
        setViewingNote(null)
        setEditingNote(null)
        fetchDebitNotes()
    }

    const handleEdit = async (note) => {
        try {
            const res = await fetch(`/api/customer-debit-notes/${note.id}`)
            const data = await readApiJson(res, 'Error loading debit note for edit')
            setEditingNote(data.data)
        } catch (error) {
            console.error('Error fetching debit note:', error)
            toast.error(error.message || 'Error loading debit note for edit')
        }
    }

    const isDraft = (note) => Number(note?.doc_status) === 0 || note?.status === 'Draft'
    const isCancelled = (note) => Number(note?.doc_status) === 2 || note?.status === 'Cancelled'

    const handlePost = async (note) => {
        if (!(await confirm({
            title: 'Post Debit Note?',
            message: `Post debit note ${note.debit_note_number}? This will reduce the linked invoice balance and lock the debit note.`,
            confirmText: 'Yes, post'
        }))) return

        try {
            const res = await fetch(`/api/customer-debit-notes/${note.id}/post`, { method: 'PUT' })
            const data = await readApiJson(res, 'Error posting debit note')
            toast.success(data.message || 'Debit note posted successfully')
            const refreshed = await fetch(`/api/customer-debit-notes/${note.id}`)
            const refreshedData = await readApiJson(refreshed, 'Error refreshing debit note')
            setViewingNote(refreshedData.data)
            fetchDebitNotes()
        } catch (error) {
            console.error('Error posting debit note:', error)
            toast.error(error.message || 'Error posting debit note')
        }
    }

    const openCancelModal = (note) => {
        setCancellingNote(note)
        setCancelReason('')
        setShowCancelModal(true)
    }

    const closeCancelModal = () => {
        setShowCancelModal(false)
        setCancellingNote(null)
        setCancelReason('')
    }

    const handleCancelConfirm = async () => {
        if (!cancelReason.trim()) {
            toast.info('Please enter a cancel reason')
            return
        }

        if (!(await confirm({
            title: 'Cancel Debit Note?',
            message: `Are you sure you want to cancel debit note ${cancellingNote.debit_note_number}? This will restore the invoice amount.`,
            danger: true,
            confirmText: 'Yes, cancel'
        }))) {
            return
        }

        try {
            const res = await fetch(`/api/customer-debit-notes/${cancellingNote.id}/cancel`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cancel_reason: cancelReason.trim() })
            })
            const data = await readApiJson(res, 'Error cancelling debit note')
            toast.success(data.message)
            closeCancelModal()
            setViewingNote(null)
            fetchDebitNotes()
        } catch (error) {
            console.error('Error cancelling debit note:', error)
            toast.error(error.message || 'Error cancelling debit note')
        }
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    const getStatusColor = (status) => {
        if (status === 'Draft') return 'bg-yellow-100 text-yellow-800'
        if (status === 'Posted' || status === 'active') return 'bg-green-100 text-green-800'
        return 'bg-red-100 text-red-800'
    }

    if (showCreate || editingNote) {
        return (
            <CustomerDebitNoteCreate
                onSave={handleSave}
                onCancel={() => {
                    setShowCreate(false)
                    setEditingNote(null)
                }}
                editMode={!!editingNote}
                editingNote={editingNote}
            />
        )
    }

    if (viewingNote) {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" onClick={() => setViewingNote(null)}>
                            <ArrowLeft size={16} className="mr-2" /> Back
                        </Button>
                        <h1 className="text-2xl font-bold">Debit Note {viewingNote.debit_note_number}</h1>
                        <Badge className={getStatusColor(viewingNote.status)}>
                            {viewingNote.status === 'active' ? 'Posted' : viewingNote.status}
                        </Badge>
                    </div>
                    {!isCancelled(viewingNote) && (
                        <div className="flex gap-2">
                            {isDraft(viewingNote) && (
                                <>
                                    <Button onClick={() => { setViewingNote(null); handleEdit(viewingNote); }}>
                                        <Edit size={16} className="mr-2" /> Edit
                                    </Button>
                                    <Button onClick={() => handlePost(viewingNote)} className="bg-green-600 hover:bg-green-700">
                                        Finalize
                                    </Button>
                                </>
                            )}
                            <Button variant="destructive" onClick={() => openCancelModal(viewingNote)}>
                                <XCircle size={16} className="mr-2" /> Cancel Debit Note
                            </Button>
                        </div>
                    )}
                </div>

                <Card className="p-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                            <label className="text-sm text-slate-500">Customer</label>
                            <p className="font-semibold">{viewingNote.customer_name}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Invoice</label>
                            <p className="font-semibold font-mono text-blue-600">{viewingNote.invoice_number}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Date</label>
                            <p className="font-semibold">{formatDateDisplay(viewingNote.debit_note_date)}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Customer Reference</label>
                            <p className="font-semibold">{viewingNote.customer_dn_reference || '-'}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Invoice Amount</label>
                            <p className="font-semibold">{formatCurrency(viewingNote.invoice_amount)}</p>
                        </div>
                        <div>
                            <label className="text-sm text-slate-500">Debit Note Amount</label>
                            <p className="font-semibold text-red-600">{formatCurrency(viewingNote.amount)}</p>
                        </div>
                        <div className="col-span-2">
                            <label className="text-sm text-slate-500">Reason</label>
                            <p className="font-semibold">{viewingNote.reason || '-'}</p>
                        </div>
                    </div>
                    {viewingNote.notes && (
                        <div className="mt-4 p-3 bg-slate-50 rounded">
                            <label className="text-sm text-slate-500">Notes</label>
                            <p>{viewingNote.notes}</p>
                        </div>
                    )}
                    {isCancelled(viewingNote) && viewingNote.cancel_reason && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded">
                            <label className="text-sm font-medium text-red-700">Cancel Reason</label>
                            <p className="text-red-800 mt-1">{viewingNote.cancel_reason}</p>
                            {viewingNote.cancelled_at && (
                                <p className="text-xs text-red-500 mt-2">
                                    Cancelled on: {new Date(viewingNote.cancelled_at).toLocaleString()}
                                </p>
                            )}
                        </div>
                    )}
                    {/* Attachment Section */}
                    {viewingNote.attachment_path && (
                        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <label className="text-sm font-medium text-blue-700 flex items-center gap-2">
                                <FileText size={16} />
                                Attached Document
                            </label>
                            <div className="mt-2">
                                <a
                                    href="#"
                                    onClick={(event) => {
                                        event.preventDefault()
                                        openProtectedFile('customer-debit-notes', viewingNote.id, 'attachment').catch((error) => {
                                            toast.error(`Unable to open attachment: ${error.message}`)
                                        })
                                    }}
                                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                    <Download size={16} className="mr-2" />
                                    Download Debit Note Document
                                </a>
                            </div>
                        </div>
                    )}
                </Card>

                {/* Cancel Reason Modal */}
                {showCancelModal && cancellingNote && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4 shadow-xl">
                            <h3 className="text-lg font-semibold mb-4">Cancel Debit Note {cancellingNote.debit_note_number}</h3>
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    Cancel Reason <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    className="w-full border border-slate-300 rounded-md p-3 min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="Please enter the reason for cancelling this debit note..."
                                    value={cancelReason}
                                    onChange={(e) => setCancelReason(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            <div className="flex gap-3 justify-end">
                                <Button variant="outline" onClick={closeCancelModal}>
                                    Back
                                </Button>
                                <Button
                                    variant="destructive"
                                    onClick={handleCancelConfirm}
                                    disabled={!cancelReason.trim()}
                                >
                                    Proceed to Cancel
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Customer Debit Notes</h1>
                    <p className="text-slate-500 mt-1">Track debit notes raised by customers against invoices</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchDebitNotes} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={() => setShowCreate(true)}>
                        <Plus size={16} className="mr-2" />
                        Create Debit Note
                    </Button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-lg border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-700">Filters</span>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFilters({ search: '', customer_id: 'all', status: 'all', from_date: '', to_date: '' })}
                    >
                        Clear All
                    </Button>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <div className="w-64">
                        <SearchablePicker
                            items={customers}
                            value={filters.customer_id === 'all' ? '' : filters.customer_id}
                            placeholder="All Customers"
                            searchPlaceholder="Search customers"
                            onSelect={(value) => setFilters({ ...filters, customer_id: value || 'all' })}
                            getLabel={(item) => item.customer_name}
                            getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                            getSubtext={(item) => item.customer_code || ''}
                            allowClear
                            clearLabel="Show all customers"
                        />
                    </div>
                    <div className="w-40">
                        <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                            <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Draft">Draft</SelectItem>
                                <SelectItem value="Posted">Posted</SelectItem>
                                <SelectItem value="Cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="w-40">
                        <Input
                            type="date"
                            value={filters.from_date}
                            onChange={(e) => setFilters({ ...filters, from_date: e.target.value })}
                            placeholder="From Date"
                        />
                    </div>
                    <div className="w-40">
                        <Input
                            type="date"
                            value={filters.to_date}
                            onChange={(e) => setFilters({ ...filters, to_date: e.target.value })}
                            placeholder="To Date"
                        />
                    </div>
                </div>
            </div>

            {/* Debit Note List */}
            {loading ? (
                <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-slate-500 mt-4">Loading debit notes...</p>
                </div>
            ) : debitNotes.length === 0 ? (
                <Card className="p-8 text-center">
                    <p className="text-slate-500 mb-4">No debit notes found.</p>
                    <Button onClick={() => setShowCreate(true)}>
                        <Plus size={16} className="mr-2" />
                        Create First Debit Note
                    </Button>
                </Card>
            ) : (
                <Card>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-100 border-b">
                                <tr>
                                    <th className="text-left p-4">Debit Note No.</th>
                                    <th className="text-left p-4">Date</th>
                                    <th className="text-left p-4">Customer</th>
                                    <th className="text-left p-4">Invoice</th>
                                    <th className="text-left p-4">Customer Ref</th>
                                    <th className="text-right p-4">Amount</th>
                                    <th className="text-center p-4">Status</th>
                                    <th className="text-center p-4">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {debitNotes.map(note => (
                                    <tr key={note.id} className="border-b hover:bg-slate-50">
                                        <td className="p-4">
                                            <span className="font-mono font-semibold text-blue-600">{note.debit_note_number}</span>
                                        </td>
                                        <td className="p-4 text-sm">{formatDateDisplay(note.debit_note_date)}</td>
                                        <td className="p-4">{note.customer_name}</td>
                                        <td className="p-4 font-mono text-sm">{note.invoice_number}</td>
                                        <td className="p-4 text-sm">{note.customer_dn_reference || '-'}</td>
                                        <td className="p-4 text-right font-semibold text-red-600">{formatCurrency(note.amount)}</td>
                                        <td className="p-4 text-center">
                                            <Badge className={getStatusColor(note.status)}>
                                                {note.status === 'active' ? 'Posted' : note.status}
                                            </Badge>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex gap-1 justify-center">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={async () => {
                                                        try {
                                                            const res = await fetch(`/api/customer-debit-notes/${note.id}`)
                                                            const data = await readApiJson(res, 'Error loading debit note')
                                                            setViewingNote(data.data)
                                                        } catch (error) {
                                                            console.error('Error fetching debit note:', error)
                                                            toast.error(error.message || 'Error loading debit note')
                                                        }
                                                    }}
                                                >
                                                    <Eye size={14} className="mr-1" /> View
                                                </Button>
                                                {isDraft(note) && (
                                                    <>
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            onClick={() => handleEdit(note)}
                                                        >
                                                            <Edit size={14} className="mr-1" /> Edit
                                                        </Button>
                                                        <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => handlePost(note)}>
                                                            Finalize
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
        </div>
    )
}
