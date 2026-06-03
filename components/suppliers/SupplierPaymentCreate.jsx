'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ArrowLeft, Save, CreditCard, HelpCircle } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'

export default function SupplierPaymentCreate({ onSave, onCancel, editMode = false, editingPayment = null }) {
    const [loading, setLoading] = useState(false)
    const [suppliers, setSuppliers] = useState([])
    const [invoices, setInvoices] = useState([])
    const [allocations, setAllocations] = useState({}) // { invoiceId: amount }
    const [adjustments, setAdjustments] = useState({})

    const [formData, setFormData] = useState({
        supplier_id: '',
        supplier_name: '',
        payment_date: todayDateInput(),
        payment_method: '',
        reference_number: '',
        total_amount: '',
        bank_name: '',
        notes: ''
    })

    useEffect(() => {
        fetchSuppliers()
        if (editMode && editingPayment) {
            loadEditData()
        }
    }, [editMode, editingPayment])

    const fetchSuppliers = async () => {
        try {
            const res = await fetch('/api/suppliers')
            const data = await res.json()
            if (data.success) setSuppliers(data.data || [])
        } catch (error) {
            console.error('Error fetching suppliers:', error)
        }
    }

    const loadEditData = () => {
        setFormData({
            supplier_id: String(editingPayment.supplier_id),
            supplier_name: editingPayment.supplier_name,
            payment_date: toDateInputValue(editingPayment.payment_date),
            payment_method: editingPayment.payment_method || '',
            reference_number: editingPayment.reference_number || '',
            total_amount: editingPayment.total_amount || '',
            bank_name: editingPayment.bank_name || '',
            notes: editingPayment.notes || ''
        })
        // Load existing allocations
        if (editingPayment.allocations) {
            const allocMap = {}
            const adjustmentMap = {}
            editingPayment.allocations.forEach(a => {
                allocMap[a.invoice_id] = parseFloat(a.cash_amount ?? a.amount_allocated ?? 0)
                adjustmentMap[a.invoice_id] = {
                    tds_amount: parseFloat(a.tds_amount || 0),
                    discount_amount: parseFloat(a.discount_amount || 0),
                }
            })
            setAllocations(allocMap)
            setAdjustments(adjustmentMap)
        }
        // Fetch invoices for the supplier
        fetchInvoices(editingPayment.supplier_id)
    }

    const fetchInvoices = async (supplierId) => {
        if (!supplierId) return
        try {
            const res = await fetch(`/api/supplier-invoices-for-payment?supplier_id=${supplierId}`)
            const data = await res.json()
            if (data.success) {
                setInvoices(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching invoices:', error)
        }
    }

    const handleSupplierChange = (supplierId) => {
        const supplier = suppliers.find(s => String(s.id) === supplierId)
        setFormData({
            ...formData,
            supplier_id: supplierId,
            supplier_name: supplier?.supplier_name || ''
        })
        setAllocations({})
        setAdjustments({})
        fetchInvoices(supplierId)
    }

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0)
    }

    // Calculate totals
    const totalPayment = parseFloat(formData.total_amount) || 0
    const totalCashAllocated = Object.values(allocations).reduce((sum, amt) => sum + (parseFloat(amt) || 0), 0)
    const totalAdjustments = Object.values(adjustments).reduce((sum, row) => (
        sum + (parseFloat(row?.tds_amount) || 0) + (parseFloat(row?.discount_amount) || 0)
    ), 0)
    const totalAllocated = totalCashAllocated + totalAdjustments
    const remaining = totalPayment - totalCashAllocated

    const handleInvoiceCheck = (invoice, checked) => {
        if (checked) {
            // Auto-fill with min(remaining, balance due)
            const balanceDue = parseFloat(invoice.balance_due)
            const autoAmount = Math.min(remaining > 0 ? remaining : balanceDue, balanceDue)
            setAllocations(prev => ({ ...prev, [invoice.id]: autoAmount }))
            setAdjustments(prev => ({ ...prev, [invoice.id]: prev[invoice.id] || {} }))
        } else {
            // Remove allocation
            setAllocations(prev => {
                const newAlloc = { ...prev }
                delete newAlloc[invoice.id]
                return newAlloc
            })
            setAdjustments(prev => {
                const next = { ...prev }
                delete next[invoice.id]
                return next
            })
        }
    }

    const handleAllocationChange = (invoiceId, amount, maxAmount) => {
        const numAmount = parseFloat(amount) || 0
        const rowAdjustmentTotal = (parseFloat(adjustments[invoiceId]?.tds_amount) || 0) + (parseFloat(adjustments[invoiceId]?.discount_amount) || 0)
        const limitedAmount = Math.min(numAmount, Math.max(0, parseFloat(maxAmount) - rowAdjustmentTotal))
        setAllocations(prev => ({ ...prev, [invoiceId]: limitedAmount > 0 ? limitedAmount : 0 }))
    }

    const handleAdjustmentChange = (invoiceId, field, value) => {
        const invoice = invoices.find(inv => Number(inv.id) === Number(invoiceId))
        const pendingAmount = parseFloat(invoice?.balance_due || 0)
        const allocationAmount = parseFloat(allocations[invoiceId] || 0)
        const currentRow = adjustments[invoiceId] || {}
        const otherAdjustment = field === 'tds_amount'
            ? (parseFloat(currentRow.discount_amount) || 0)
            : (parseFloat(currentRow.tds_amount) || 0)
        const maxAmount = Math.max(0, pendingAmount - allocationAmount - otherAdjustment)
        setAdjustments(prev => ({
            ...prev,
            [invoiceId]: {
                ...(prev[invoiceId] || {}),
                [field]: Math.min(Math.max(parseFloat(value) || 0, 0), maxAmount)
            }
        }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!formData.supplier_id) {
            toast.info('Please select a supplier')
            return
        }
        if (!formData.payment_method) {
            toast.info('Please select payment method')
            return
        }
        if (!formData.total_amount || parseFloat(formData.total_amount) <= 0) {
            toast.warning('Please enter a valid payment amount')
            return
        }

        const allocationsArray = Object.entries(allocations)
            .filter(([invoiceId, amount]) => {
                const row = adjustments[invoiceId] || {}
                const rowAdjustmentTotal = (parseFloat(row.tds_amount) || 0) + (parseFloat(row.discount_amount) || 0)
                return (parseFloat(amount) || 0) + rowAdjustmentTotal > 0
            })
            .map(([invoiceId, amount]) => {
                const inv = invoices.find(i => i.id === parseInt(invoiceId))
                return {
                    invoice_id: parseInt(invoiceId),
                    invoice_number: inv?.invoice_number || '',
                    invoice_amount: parseFloat(inv?.grand_total || 0),
                    amount_allocated: parseFloat(amount),
                    ...(adjustments[invoiceId] || {})
                }
            })

        setLoading(true)
        try {
            const payload = {
                ...formData,
                total_amount: parseFloat(formData.total_amount),
                allocations: allocationsArray
            }

            const url = editMode
                ? `/api/supplier-payments/${editingPayment.id}`
                : '/api/supplier-payments'

            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()

            if (data.success) {
                toast.success(data.message || 'Payment saved successfully')
                onSave()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error saving payment:', error)
            toast.error(error.message || 'Error saving payment')
        }
        setLoading(false)
    }

    const formatDate = (dateStr) => formatDateDisplay(dateStr)

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
                <h1 className="text-2xl font-bold">
                    {editMode ? `Edit Payment ${editingPayment?.payment_number}` : 'Record Supplier Payment'}
                </h1>
            </div>

            {/* Payment Details Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <CreditCard size={18} className="text-blue-600" />
                        Payment Details
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <TooltipProvider>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Supplier */}
                            <div>
                                <Label className="mb-2 block flex items-center gap-1">
                                    Supplier *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Select the supplier you are paying</TooltipContent>
                                    </Tooltip>
                                </Label>
                                <SearchablePicker
                                    items={suppliers}
                                    value={formData.supplier_id}
                                    placeholder="Search supplier"
                                    searchPlaceholder="Search suppliers"
                                    onSelect={(value) => handleSupplierChange(value)}
                                    getLabel={(item) => item.supplier_name}
                                    getSearchText={(item) => `${item.supplier_name || ''} ${item.supplier_code || ''}`}
                                    getSubtext={(item) => item.supplier_code || ''}
                                    disabled={editMode}
                                    className={editMode ? 'bg-slate-100' : ''}
                                />
                            </div>

                            {/* Payment Date */}
                            <div>
                                <Label className="mb-2 block flex items-center gap-1">
                                    Payment Date *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Date when payment was made</TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Input
                                    type="date"
                                    value={formData.payment_date}
                                    onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                                />
                            </div>

                            {/* Payment Method */}
                            <div>
                                <Label className="mb-2 block flex items-center gap-1">
                                    Payment Method *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>How the payment was made</TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Select
                                    value={formData.payment_method}
                                    onValueChange={(v) => setFormData({ ...formData, payment_method: v })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Mode" />
                                    </SelectTrigger>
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

                            {/* Payment Amount */}
                            <div>
                                <Label className="mb-2 block flex items-center gap-1">
                                    Payment Amount *
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Total amount being paid to supplier</TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={formData.total_amount}
                                    onChange={(e) => setFormData({ ...formData, total_amount: e.target.value })}
                                    placeholder="0.00"
                                />
                            </div>

                            {/* Reference Number */}
                            <div>
                                <Label className="mb-2 block flex items-center gap-1">
                                    Reference # (UTR/Cheque No.)
                                    <Tooltip>
                                        <TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Cheque number, UTR, or transaction ID</TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Input
                                    value={formData.reference_number}
                                    onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })}
                                    placeholder="Transaction ID"
                                />
                            </div>

                            {/* Bank Name */}
                            <div>
                                <Label className="mb-2 block">Bank Name</Label>
                                <Input
                                    value={formData.bank_name}
                                    onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                                    placeholder="Bank name"
                                />
                            </div>

                            {/* Notes */}
                            <div className="md:col-span-3">
                                <Label className="mb-2 block">Notes</Label>
                                <Textarea
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    placeholder="Payment notes..."
                                    rows={2}
                                />
                            </div>
                        </div>
                    </TooltipProvider>
                </CardContent>
            </Card>

            {/* Invoice Allocation Card */}
            {formData.supplier_id && (
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Allocate to Outstanding Invoices</CardTitle>
                        <div className="flex gap-4 text-sm">
                            <span>Allocation Amount: <strong className="text-green-600">{formatCurrency(totalCashAllocated)}</strong></span>
                            <span>Adjustments: <strong className="text-blue-600">{formatCurrency(totalAdjustments)}</strong></span>
                            <span>Settled: <strong className="text-emerald-700">{formatCurrency(totalAllocated)}</strong></span>
                            <span>Remaining: <strong className={remaining < 0 ? 'text-red-600' : 'text-orange-600'}>{formatCurrency(remaining)}</strong></span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {invoices.length === 0 ? (
                            <p className="text-slate-500 text-center py-8">No outstanding invoices for this supplier.</p>
                        ) : (
                            <table className="w-full">
                                <thead className="bg-slate-100">
                                    <tr>
                                        <th className="text-left p-3 w-12"></th>
                                        <th className="text-left p-3">Invoice Date</th>
                                        <th className="text-left p-3">Due Date</th>
                                        <th className="text-left p-3">Invoice Number</th>
                                        <th className="text-right p-3">Invoice Amount</th>
                                        <th className="text-right p-3">Pending</th>
                                        <th className="text-right p-3">Allocation Amount</th>
                                        <th className="text-right p-3">TDS</th>
                                        <th className="text-right p-3">Discount</th>
                                        <th className="text-right p-3">Settled</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoices.map(inv => {
                                        const isChecked = allocations[inv.id] !== undefined
                                        const allocatedAmount = allocations[inv.id] || 0
                                        const maxSettleAmount = parseFloat(inv.balance_due)
                                        const rowAdjustments = adjustments[inv.id] || {}
                                        const rowAdjustmentTotal = (parseFloat(rowAdjustments.tds_amount) || 0) + (parseFloat(rowAdjustments.discount_amount) || 0)

                                        return (
                                            <tr key={inv.id} className="border-b hover:bg-slate-50">
                                                <td className="p-3">
                                                    <Checkbox
                                                        checked={isChecked}
                                                        onCheckedChange={(checked) => handleInvoiceCheck(inv, checked)}
                                                    />
                                                </td>
                                                <td className="p-3 text-sm">{formatDate(inv.invoice_date)}</td>
                                                <td className="p-3 text-sm">{inv.due_date ? formatDate(inv.due_date) : '-'}</td>
                                                <td className="p-3 font-mono text-blue-600">{inv.invoice_number}</td>
                                                <td className="p-3 text-right">{formatCurrency(inv.grand_total)}</td>
                                                <td className="p-3 text-right text-orange-600 font-semibold">{formatCurrency(inv.balance_due)}</td>
                                                <td className="p-3 text-right">
                                                    {isChecked ? (
                                                        <Input
                                                            type="number"
                                                            step="0.01"
                                                            value={allocatedAmount}
                                                            onChange={(e) => handleAllocationChange(inv.id, e.target.value, maxSettleAmount)}
                                                            className="w-32 text-right ml-auto"
                                                            max={maxSettleAmount}
                                                        />
                                                    ) : (
                                                        <span className="text-slate-400">-</span>
                                                    )}
                                                </td>
                                                {['tds_amount', 'discount_amount'].map(field => (
                                                    <td key={field} className="p-3 text-right">
                                                        {isChecked ? (
                                                            <Input
                                                                type="number"
                                                                step="0.01"
                                                                value={rowAdjustments[field] || ''}
                                                                onChange={(e) => handleAdjustmentChange(inv.id, field, e.target.value)}
                                                                className="w-24 text-right ml-auto"
                                                            />
                                                        ) : <span className="text-slate-400">-</span>}
                                                    </td>
                                                ))}
                                                <td className="p-3 text-right font-semibold text-emerald-700">
                                                    {isChecked ? formatCurrency((parseFloat(allocatedAmount) || 0) + rowAdjustmentTotal) : '-'}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        )}

                        {Math.abs(remaining) > 0.01 && (
                            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded">
                                <p className="text-red-700">
                                    <strong>{formatCurrency(Math.abs(remaining))}</strong>
                                    {remaining > 0 ? ' is unallocated - allocate all before saving.' : ' over-allocated - reduce allocation.'}
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-4">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button
                    type="submit"
                    disabled={loading || (totalPayment > 0 && Math.abs(remaining) > 0.01)}
                    title={Math.abs(remaining) > 0.01 ? (remaining > 0 ? `Allocate ${formatCurrency(remaining)} first` : `Over-allocated by ${formatCurrency(-remaining)}`) : ''}
                    className="bg-slate-900 text-white transition-all hover:bg-slate-800"
                >
                    {loading ? 'Saving...' : Math.abs(remaining) > 0.01 ? (remaining > 0 ? `Allocate ${formatCurrency(remaining)} first` : `Over-allocated by ${formatCurrency(-remaining)}`) : (editMode ? 'Update Payment' : 'Save Payment')}
                </Button>
            </div>
        </form>
    )
}

