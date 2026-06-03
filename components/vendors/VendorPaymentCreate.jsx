'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowLeft } from 'lucide-react'
import { formatDateDisplay, todayDateInput } from '@/lib/date-input'

const toAmount = (value) => {
    const parsed = parseFloat(value)
    return Number.isFinite(parsed) ? Math.max(parsed, 0) : 0
}

const targetKey = (type, id) => `${type}:${id}`

export default function VendorPaymentCreate({ onSave, onCancel }) {
    const [loading, setLoading] = useState(false)
    const [vendors, setVendors] = useState([])
    const [targets, setTargets] = useState([])
    const [allocations, setAllocations] = useState({})
    const [adjustments, setAdjustments] = useState({})
    const [formData, setFormData] = useState({ vendor_id: '', vendor_name: '', payment_date: todayDateInput(), payment_method: '', reference_number: '', total_amount: '', notes: '' })

    useEffect(() => { fetchVendors() }, [])

    const fetchVendors = async () => {
        try {
            const res = await fetch('/api/vendors')
            const data = await res.json()
            if (data.success) setVendors(data.data || [])
        } catch (error) {
            console.error('Error:', error)
        }
    }

    const fetchTargets = async (vendorId) => {
        try {
            const [invoiceRes, proformaRes] = await Promise.all([
                fetch(`/api/vendor-invoices-for-payment?vendor_id=${vendorId}`),
                fetch(`/api/proforma-invoices/outstanding/${vendorId}?pi_type=vendor`)
            ])
            const invoiceData = await invoiceRes.json()
            const proformaData = await proformaRes.json()

            const invoiceTargets = (invoiceData.success ? invoiceData.data : []).map((invoice) => ({
                key: targetKey('invoice', invoice.id),
                type: 'invoice',
                id: invoice.id,
                date: invoice.invoice_date,
                dueDate: invoice.due_date,
                refNo: invoice.invoice_number,
                vendorInvoiceNo: invoice.vendor_invoice_no,
                amount: toAmount(invoice.grand_total),
                pending: toAmount(invoice.balance_due),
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
        } catch (error) {
            console.error('Error:', error)
        }
    }

    const handleVendorChange = (vendorId) => {
        const vendor = vendors.find((item) => String(item.id) === vendorId)
        setFormData({ ...formData, vendor_id: vendorId, vendor_name: vendor?.vendor_name || '' })
        setAllocations({})
        setAdjustments({})
        fetchTargets(vendorId)
    }

    const totalPayment = toAmount(formData.total_amount)
    const totalAllocationAmount = Object.values(allocations).reduce((sum, amount) => sum + toAmount(amount), 0)
    const getRowAdjustments = (key) => adjustments[key] || {}
    const getRowAdjustmentTotal = (key) => toAmount(getRowAdjustments(key).tds_amount) + toAmount(getRowAdjustments(key).discount_amount)
    const totalAdjustments = Object.entries(adjustments).reduce((sum, [key, row]) => {
        const target = targets.find((item) => item.key === key)
        if (target?.type === 'proforma') return sum
        return sum + toAmount(row?.tds_amount) + toAmount(row?.discount_amount)
    }, 0)
    const totalAllocated = totalAllocationAmount + totalAdjustments
    const remaining = totalPayment - totalAllocationAmount
    const hasAllocationMismatch = totalPayment > 0 && Math.abs(remaining) > 0.01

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
        setAllocations((prev) => ({ ...prev, [target.key]: Math.min(toAmount(value), maxAmount) }))
    }

    const handleAdjustmentChange = (target, field, value) => {
        if (target.type === 'proforma') return
        const row = getRowAdjustments(target.key)
        const allocationAmount = toAmount(allocations[target.key])
        const otherAdjustment = field === 'tds_amount' ? toAmount(row.discount_amount) : toAmount(row.tds_amount)
        const maxAmount = Math.max(0, target.pending - allocationAmount - otherAdjustment)
        setAdjustments((prev) => ({
            ...prev,
            [target.key]: {
                ...(prev[target.key] || {}),
                [field]: Math.min(toAmount(value), maxAmount)
            }
        }))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()
        if (!formData.vendor_id || !formData.payment_method || !formData.total_amount) {
            toast.info('Fill required fields')
            return
        }
        if (hasAllocationMismatch) {
            toast.warning('Allocate the full payment amount before saving')
            return
        }

        setLoading(true)
        try {
            const allocArr = targets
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
                        invoice_number: target.refNo,
                        invoice_amount: target.amount,
                        amount_allocated: allocationAmount,
                        tds_amount: target.type === 'invoice' ? toAmount(row.tds_amount) : 0,
                        discount_amount: target.type === 'invoice' ? toAmount(row.discount_amount) : 0
                    }
                })
                .filter(Boolean)

            const res = await fetch('/api/vendor-payments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, total_amount: totalPayment, allocations: allocArr })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(data.message)
                onSave()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error:', error)
            toast.error(error.message || 'Error saving')
        } finally {
            setLoading(false)
        }
    }

    const formatCurrency = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount || 0)

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                    <h1 className="text-2xl font-semibold">Record Vendor Payment</h1>
                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                </div>
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Payment Details</CardTitle></CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div><Label>Vendor *</Label><div className="mt-1"><SearchablePicker items={vendors} value={formData.vendor_id} placeholder="Search vendor" searchPlaceholder="Search vendors" onSelect={(value) => handleVendorChange(value)} getLabel={(item) => item.vendor_name} getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''}`} getSubtext={(item) => item.vendor_code || ''} /></div></div>
                        <div><Label>Payment Date *</Label><Input type="date" value={formData.payment_date} onChange={(event) => setFormData({ ...formData, payment_date: event.target.value })} className="mt-1" /></div>
                        <div><Label>Payment Method *</Label><Select value={formData.payment_method} onValueChange={(value) => setFormData({ ...formData, payment_method: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger><SelectContent><SelectItem value="Cash">Cash</SelectItem><SelectItem value="UPI">UPI</SelectItem><SelectItem value="NEFT">NEFT</SelectItem><SelectItem value="RTGS">RTGS</SelectItem><SelectItem value="Cheque">Cheque</SelectItem><SelectItem value="Bank Transfer">Bank Transfer</SelectItem></SelectContent></Select></div>
                        <div><Label>Payment Amount *</Label><Input type="number" step="0.01" value={formData.total_amount} onChange={(event) => setFormData({ ...formData, total_amount: event.target.value })} className="mt-1" placeholder="0.00" /></div>
                        <div><Label>Reference #</Label><Input value={formData.reference_number} onChange={(event) => setFormData({ ...formData, reference_number: event.target.value })} className="mt-1" placeholder="UTR/Cheque No" /></div>
                        <div className="md:col-span-3"><Label>Notes</Label><Textarea value={formData.notes} onChange={(event) => setFormData({ ...formData, notes: event.target.value })} className="mt-1" rows={2} /></div>
                    </div>
                </CardContent>
            </Card>

            {formData.vendor_id && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <CardTitle>Allocate to Outstanding Documents</CardTitle>
                        <div className="flex flex-wrap gap-4 text-sm">
                            <span>Allocation Amount: <strong className="text-green-600">{formatCurrency(totalAllocationAmount)}</strong></span>
                            <span>Adjustments: <strong className="text-blue-600">{formatCurrency(totalAdjustments)}</strong></span>
                            <span>Settled: <strong className="text-emerald-700">{formatCurrency(totalAllocated)}</strong></span>
                            <span>Remaining: <strong className={remaining < -0.01 ? 'text-red-600' : 'text-orange-600'}>{formatCurrency(remaining)}</strong></span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {targets.length === 0 ? <p className="py-8 text-center text-slate-500">No outstanding invoices or proforma invoices</p> : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[980px]">
                                    <thead className="bg-gray-50"><tr><th className="w-12 p-3"></th><th className="p-3 text-left">Type</th><th className="p-3 text-left">Date</th><th className="p-3 text-left">Due Date</th><th className="p-3 text-left">Reference</th><th className="p-3 text-right">Amount</th><th className="p-3 text-right">Pending</th><th className="p-3 text-right">Allocation Amount</th><th className="p-3 text-right">TDS</th><th className="p-3 text-right">Discount</th><th className="p-3 text-right">Settled</th></tr></thead>
                                    <tbody className="divide-y">
                                        {targets.map((target) => {
                                            const isChecked = allocations[target.key] !== undefined
                                            const allocationAmount = toAmount(allocations[target.key])
                                            const rowAdjustments = getRowAdjustments(target.key)
                                            const isProforma = target.type === 'proforma'
                                            const rowAdjustmentTotal = isProforma ? 0 : getRowAdjustmentTotal(target.key)
                                            return (
                                                <tr key={target.key} className="hover:bg-gray-50">
                                                    <td className="p-3"><Checkbox checked={isChecked} onCheckedChange={(checked) => handleTargetCheck(target, checked)} /></td>
                                                    <td className="p-3 text-sm font-semibold text-slate-700">{isProforma ? 'PI / Advance' : 'Invoice'}</td>
                                                    <td className="p-3 text-sm">{formatDateDisplay(target.date)}</td>
                                                    <td className="p-3 text-sm">{target.dueDate ? formatDateDisplay(target.dueDate) : '-'}</td>
                                                    <td className="p-3 font-mono text-blue-600">{target.refNo}</td>
                                                    <td className="p-3 text-right">{formatCurrency(target.amount)}</td>
                                                    <td className="p-3 text-right font-semibold text-orange-600">{formatCurrency(target.pending)}</td>
                                                    <td className="p-3 text-right">{isChecked ? <Input type="number" step="0.01" value={allocationAmount} onChange={(event) => handleAllocationChange(target, event.target.value)} className="ml-auto w-36 text-right" /> : <span className="text-slate-400">-</span>}</td>
                                                    {['tds_amount', 'discount_amount'].map((field) => (
                                                        <td key={field} className="p-3 text-right">{isChecked && !isProforma ? <Input type="number" step="0.01" value={rowAdjustments[field] || ''} onChange={(event) => handleAdjustmentChange(target, field, event.target.value)} className="ml-auto w-28 text-right" /> : <span className="text-slate-400">-</span>}</td>
                                                    ))}
                                                    <td className="p-3 text-right font-semibold text-emerald-700">{isChecked ? formatCurrency(allocationAmount + rowAdjustmentTotal) : '-'}</td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        {hasAllocationMismatch && <div className="mt-4 rounded border border-red-200 bg-red-50 p-3"><p className="text-red-700"><strong>{formatCurrency(Math.abs(remaining))}</strong> {remaining > 0 ? 'unallocated - allocate all before saving.' : 'over-allocated - reduce allocation.'}</p></div>}
                    </CardContent>
                </Card>
            )}

            <div className="flex justify-start gap-4 rounded-xl bg-white p-6 shadow-sm">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button type="submit" disabled={loading || hasAllocationMismatch} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    {loading ? 'Saving...' : hasAllocationMismatch ? (remaining > 0 ? `Allocate ${formatCurrency(remaining)} first` : 'Over-allocated') : 'Save Payment'}
                </Button>
            </div>
        </form>
    )
}
