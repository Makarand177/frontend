'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ArrowLeft } from 'lucide-react'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

const toAmount = (value) => {
    const parsed = parseFloat(value)
    return Number.isFinite(parsed) ? Math.max(parsed, 0) : 0
}

const targetKey = (type, id) => `${type}:${id}`

export default function CustomerPaymentCreate({ onSave, onCancel, editMode = false, editingPayment = null }) {
    const [customers, setCustomers] = useState([])
    const [targets, setTargets] = useState([])
    const [loading, setLoading] = useState(false)
    const [allocations, setAllocations] = useState({})
    const [adjustments, setAdjustments] = useState({})

    const [formData, setFormData] = useState(() => {
        if (editMode && editingPayment) {
            return {
                customer_id: String(editingPayment.customer_id),
                payment_date: toDateInputValue(editingPayment.payment_date) || todayDateInput(),
                new_payment_amount: String(editingPayment.new_payment_amount || ''),
                payment_mode: editingPayment.payment_mode || '',
                payment_reference: editingPayment.payment_reference || '',
                bank_name: editingPayment.bank_name || '',
                notes: editingPayment.notes || ''
            }
        }
        return {
            customer_id: '',
            payment_date: todayDateInput(),
            new_payment_amount: '',
            payment_mode: '',
            payment_reference: '',
            bank_name: '',
            notes: ''
        }
    })

    useEffect(() => {
        fetchCustomers()
    }, [])

    useEffect(() => {
        if (editMode && editingPayment) loadEditData()
    }, [editMode, editingPayment])

    useEffect(() => {
        if (formData.customer_id) {
            fetchOutstandingTargets()
        } else {
            setTargets([])
            if (!editMode) {
                setAllocations({})
                setAdjustments({})
            }
        }
    }, [formData.customer_id])

    const loadEditData = () => {
        setFormData({
            customer_id: String(editingPayment.customer_id),
            payment_date: toDateInputValue(editingPayment.payment_date) || todayDateInput(),
            new_payment_amount: String(editingPayment.new_payment_amount || ''),
            payment_mode: editingPayment.payment_mode || '',
            payment_reference: editingPayment.payment_reference || '',
            bank_name: editingPayment.bank_name || '',
            notes: editingPayment.notes || ''
        })

        if (editingPayment.allocations) {
            const allocMap = {}
            const adjustmentMap = {}
            editingPayment.allocations.forEach((allocation) => {
                const type = allocation.allocation_target_type === 'proforma' || allocation.proforma_invoice_id ? 'proforma' : 'invoice'
                const id = type === 'proforma' ? allocation.proforma_invoice_id : allocation.invoice_id
                const key = targetKey(type, id)
                allocMap[key] = toAmount(allocation.cash_amount ?? allocation.allocated_amount)
                adjustmentMap[key] = {
                    tds_amount: toAmount(allocation.tds_amount),
                    discount_amount: toAmount(allocation.discount_amount)
                }
            })
            setAllocations(allocMap)
            setAdjustments(adjustmentMap)
        }

    }

    const fetchCustomers = async () => {
        const res = await fetch('/api/customers')
        const data = await res.json()
        if (data.success) setCustomers(data.data || [])
    }

    const fetchOutstandingTargets = async () => {
        const [invoiceRes, proformaRes] = await Promise.all([
            fetch(`/api/customers/${formData.customer_id}/outstanding-invoices`),
            fetch(`/api/proforma-invoices/outstanding/${formData.customer_id}?pi_type=customer`)
        ])
        const invoiceData = await invoiceRes.json()
        const proformaData = await proformaRes.json()

        const invoiceTargets = (invoiceData.success ? invoiceData.data : []).map((invoice) => ({
            key: targetKey('invoice', invoice.invoice_id),
            type: 'invoice',
            id: invoice.invoice_id,
            date: invoice.invoice_date,
            dueDate: invoice.due_date,
            refNo: invoice.invoice_number,
            amount: toAmount(invoice.invoice_amount),
            pending: toAmount(invoice.amount_pending),
            raw: invoice
        }))

        const proformaTargets = (proformaData.success ? proformaData.data : []).map((pi) => ({
            key: targetKey('proforma', pi.id),
            type: 'proforma',
            id: pi.id,
            date: pi.pi_date,
            dueDate: '',
            refNo: pi.pi_number,
            amount: toAmount(pi.total_amount),
            pending: toAmount(pi.balance),
            raw: pi
        }))

        setTargets([...proformaTargets, ...invoiceTargets])
    }

    const formatCurrency = (amount) => new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2
    }).format(amount || 0)

    const getRowAdjustments = (key) => adjustments[key] || {}
    const getRowAdjustmentTotal = (key) => toAmount(getRowAdjustments(key).tds_amount) + toAmount(getRowAdjustments(key).discount_amount)

    const newPayment = toAmount(formData.new_payment_amount)
    const totalAvailable = newPayment
    const totalAllocationAmount = Object.values(allocations).reduce((sum, amount) => sum + toAmount(amount), 0)
    const totalAdjustments = Object.entries(adjustments).reduce((sum, [key, row]) => {
        const target = targets.find((item) => item.key === key)
        if (target?.type === 'proforma') return sum
        return sum + toAmount(row?.tds_amount) + toAmount(row?.discount_amount)
    }, 0)
    const totalSettled = totalAllocationAmount + totalAdjustments
    const remaining = totalAvailable - totalAllocationAmount
    const hasAllocationMismatch = Math.abs(remaining) > 0.01

    const handleTargetCheck = (target, checked) => {
        if (checked) {
            const autoAmount = Math.min(Math.max(remaining, 0), target.pending)
            setAllocations((prev) => ({ ...prev, [target.key]: autoAmount }))
            setAdjustments((prev) => ({ ...prev, [target.key]: prev[target.key] || {} }))
            return
        }

        setAllocations((prev) => {
            const next = { ...prev }
            delete next[target.key]
            return next
        })
        setAdjustments((prev) => {
            const next = { ...prev }
            delete next[target.key]
            return next
        })
    }

    const handleAllocationChange = (target, value) => {
        const adjustmentTotal = target.type === 'proforma' ? 0 : getRowAdjustmentTotal(target.key)
        const maxAmount = Math.max(0, target.pending - adjustmentTotal)
        const limitedAmount = Math.min(toAmount(value), maxAmount)
        setAllocations((prev) => ({ ...prev, [target.key]: limitedAmount }))
    }

    const handleAdjustmentChange = (target, field, value) => {
        if (target.type === 'proforma') return
        const row = getRowAdjustments(target.key)
        const allocationAmount = toAmount(allocations[target.key])
        const otherAdjustment = field === 'tds_amount' ? toAmount(row.discount_amount) : toAmount(row.tds_amount)
        const maxAmount = Math.max(0, target.pending - allocationAmount - otherAdjustment)
        const limitedAmount = Math.min(toAmount(value), maxAmount)

        setAdjustments((prev) => ({
            ...prev,
            [target.key]: {
                ...(prev[target.key] || {}),
                [field]: limitedAmount
            }
        }))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (!formData.customer_id) { toast.info('Please select a customer'); return }
        if (!formData.payment_mode) { toast.info('Please select payment mode'); return }
        if (newPayment <= 0 && !editMode) { toast.info('Enter payment amount'); return }
        if (hasAllocationMismatch) { toast.warning('Allocate the full payment amount before saving'); return }

        setLoading(true)

        try {
            const allocationsArray = targets
                .filter((target) => allocations[target.key] !== undefined)
                .map((target) => {
                    const row = target.type === 'proforma' ? {} : getRowAdjustments(target.key)
                    const allocationAmount = toAmount(allocations[target.key])
                    const adjustmentTotal = target.type === 'proforma' ? 0 : getRowAdjustmentTotal(target.key)
                    if (allocationAmount + adjustmentTotal <= 0) return null
                    return {
                        target_type: target.type,
                        allocation_target_type: target.type,
                        invoice_id: target.type === 'invoice' ? target.id : undefined,
                        proforma_invoice_id: target.type === 'proforma' ? target.id : undefined,
                        amount: allocationAmount,
                        tds_amount: target.type === 'invoice' ? toAmount(row.tds_amount) : 0,
                        discount_amount: target.type === 'invoice' ? toAmount(row.discount_amount) : 0
                    }
                })
                .filter(Boolean)

            const payload = {
                customer_id: parseInt(formData.customer_id),
                payment_date: formData.payment_date,
                new_payment_amount: newPayment,
                payment_mode: formData.payment_mode,
                payment_reference: formData.payment_reference,
                bank_name: formData.bank_name,
                notes: formData.notes,
                allocations: allocationsArray
            }

            const res = await fetch(editMode ? `/api/customer-payments/${editingPayment.id}` : '/api/customer-payments', {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()

            if (data.success) {
                toast.success(data.message)
                onSave?.()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error saving payment:', error)
            toast.error(error.message || 'Error saving payment')
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex items-center gap-4">
                <Button type="button" variant="ghost" onClick={onCancel}>
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
                <h1 className="text-2xl font-bold">
                    {editMode ? `Edit Payment ${editingPayment?.payment_number}` : 'Record Customer Payment'}
                </h1>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Payment Details</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div>
                        <Label className="mb-2 block">Customer *</Label>
                        <SearchablePicker
                            items={customers}
                            value={formData.customer_id}
                            placeholder="Search customer"
                            searchPlaceholder="Search customers"
                            onSelect={(value) => setFormData({ ...formData, customer_id: value })}
                            getLabel={(item) => item.customer_name}
                            getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                            getSubtext={(item) => item.customer_code || ''}
                            disabled={editMode}
                            className={editMode ? 'bg-slate-100' : ''}
                        />
                    </div>
                    <div>
                        <Label className="mb-2 block">Payment Date *</Label>
                        <Input type="date" value={formData.payment_date} onChange={(event) => setFormData({ ...formData, payment_date: event.target.value })} />
                    </div>
                    <div>
                        <Label className="mb-2 block">Payment Mode *</Label>
                        <Select value={formData.payment_mode} onValueChange={(value) => setFormData({ ...formData, payment_mode: value })}>
                            <SelectTrigger><SelectValue placeholder="Select Mode" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Cash">Cash</SelectItem>
                                <SelectItem value="UPI">UPI</SelectItem>
                                <SelectItem value="NEFT">NEFT</SelectItem>
                                <SelectItem value="RTGS">RTGS</SelectItem>
                                <SelectItem value="Cheque">Cheque</SelectItem>
                                <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="mb-2 block">New Payment Amount</Label>
                        <Input type="number" step="0.01" placeholder="0.00" value={formData.new_payment_amount} onChange={(event) => setFormData({ ...formData, new_payment_amount: event.target.value })} />
                    </div>
                    <div>
                        <Label className="mb-2 block">Total Available to Allocate</Label>
                        <Input type="text" value={formatCurrency(totalAvailable)} disabled className="bg-green-50 font-semibold text-green-700" />
                    </div>
                    <div>
                        <Label className="mb-2 block">Payment Reference (UTR/Cheque No.)</Label>
                        <Input value={formData.payment_reference} onChange={(event) => setFormData({ ...formData, payment_reference: event.target.value })} placeholder="Transaction ID" />
                    </div>
                    <div>
                        <Label className="mb-2 block">Bank Name</Label>
                        <Input value={formData.bank_name} onChange={(event) => setFormData({ ...formData, bank_name: event.target.value })} placeholder="Bank name" />
                    </div>
                    <div className="md:col-span-3">
                        <Label className="mb-2 block">Notes</Label>
                        <Textarea value={formData.notes} onChange={(event) => setFormData({ ...formData, notes: event.target.value })} placeholder="Payment notes..." rows={2} />
                    </div>
                </CardContent>
            </Card>

            {formData.customer_id && (
                <Card>
                    <CardHeader className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <CardTitle>Allocate to Outstanding Documents</CardTitle>
                        <div className="flex flex-wrap gap-4 text-sm">
                            <span>Allocation Amount: <strong className="text-green-600">{formatCurrency(totalAllocationAmount)}</strong></span>
                            <span>Adjustments: <strong className="text-blue-600">{formatCurrency(totalAdjustments)}</strong></span>
                            <span>Settled: <strong className="text-emerald-700">{formatCurrency(totalSettled)}</strong></span>
                            <span>Remaining: <strong className={remaining < -0.01 ? 'text-red-600' : 'text-orange-600'}>{formatCurrency(remaining)}</strong></span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {targets.length === 0 ? (
                            <p className="py-8 text-center text-slate-500">No outstanding invoices or proforma invoices for this customer.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[980px]">
                                    <thead className="bg-slate-100">
                                        <tr>
                                            <th className="w-12 p-3 text-left"></th>
                                            <th className="p-3 text-left">Type</th>
                                            <th className="p-3 text-left">Date</th>
                                            <th className="p-3 text-left">Due Date</th>
                                            <th className="p-3 text-left">Reference</th>
                                            <th className="p-3 text-right">Amount</th>
                                            <th className="p-3 text-right">Pending</th>
                                            <th className="p-3 text-right">Allocation Amount</th>
                                            <th className="p-3 text-right">TDS</th>
                                            <th className="p-3 text-right">Discount</th>
                                            <th className="p-3 text-right">Settled</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {targets.map((target) => {
                                            const isChecked = allocations[target.key] !== undefined
                                            const allocationAmount = toAmount(allocations[target.key])
                                            const rowAdjustments = getRowAdjustments(target.key)
                                            const rowAdjustmentTotal = target.type === 'proforma' ? 0 : getRowAdjustmentTotal(target.key)
                                            const settled = allocationAmount + rowAdjustmentTotal
                                            const isProforma = target.type === 'proforma'

                                            return (
                                                <tr key={target.key} className="border-b hover:bg-slate-50">
                                                    <td className="p-3">
                                                        <Checkbox checked={isChecked} onCheckedChange={(checked) => handleTargetCheck(target, checked)} />
                                                    </td>
                                                    <td className="p-3 text-sm font-semibold text-slate-700">{isProforma ? 'PI / Advance' : 'Invoice'}</td>
                                                    <td className="p-3 text-sm">{formatDateDisplay(target.date)}</td>
                                                    <td className="p-3 text-sm">{target.dueDate ? formatDateDisplay(target.dueDate) : '-'}</td>
                                                    <td className="p-3 font-mono text-blue-600">{target.refNo}</td>
                                                    <td className="p-3 text-right">{formatCurrency(target.amount)}</td>
                                                    <td className="p-3 text-right font-semibold text-orange-600">{formatCurrency(target.pending)}</td>
                                                    <td className="p-3 text-right">
                                                        {isChecked ? (
                                                            <Input type="number" step="0.01" value={allocationAmount} onChange={(event) => handleAllocationChange(target, event.target.value)} className="ml-auto w-36 text-right" max={target.pending} />
                                                        ) : <span className="text-slate-400">-</span>}
                                                    </td>
                                                    {['tds_amount', 'discount_amount'].map((field) => (
                                                        <td key={field} className="p-3 text-right">
                                                            {isChecked && !isProforma ? (
                                                                <Input type="number" step="0.01" value={rowAdjustments[field] || ''} onChange={(event) => handleAdjustmentChange(target, field, event.target.value)} className="ml-auto w-28 text-right" />
                                                            ) : <span className="text-slate-400">-</span>}
                                                        </td>
                                                    ))}
                                                    <td className="p-3 text-right font-semibold text-emerald-700">{isChecked ? formatCurrency(settled) : '-'}</td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {hasAllocationMismatch && (
                            <div className="mt-4 rounded border border-red-200 bg-red-50 p-3">
                                <p className="text-red-700">
                                    <strong>{formatCurrency(Math.abs(remaining))}</strong>{' '}
                                    {remaining > 0 ? 'is still unallocated. Allocate the full amount before saving.' : 'is over-allocated. Reduce allocation before saving.'}
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            <div className="flex justify-end gap-4">
                <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
                <Button type="submit" disabled={loading || hasAllocationMismatch}>
                    {loading ? 'Saving...' : hasAllocationMismatch ? (remaining > 0 ? `Allocate ${formatCurrency(remaining)} first` : `Over-allocated by ${formatCurrency(-remaining)}`) : (editMode ? 'Update Payment' : 'Save Payment')}
                </Button>
            </div>
        </form>
    )
}
