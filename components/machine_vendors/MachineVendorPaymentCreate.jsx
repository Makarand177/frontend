'use client'
import { useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { ArrowLeft, FileText } from 'lucide-react'
import { formatDateDisplay, todayDateInput } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

const API = ''
const formatINR = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(v || 0)
const formatDate = (d) => formatDateDisplay(d)
const toAmount = (value) => {
    const parsed = parseFloat(value)
    return Number.isFinite(parsed) ? Math.max(parsed, 0) : 0
}

const PAYMENT_METHODS = ['Cash', 'UPI', 'NEFT', 'RTGS', 'Cheque', 'Bank Transfer']

export default function MachineVendorPaymentCreate({ vendors, onSave, onCancel }) {
    const [loading, setLoading] = useState(false)
    const [invoices, setInvoices] = useState([])
    const [allocations, setAllocations] = useState({})
    const [adjustments, setAdjustments] = useState({})

    const [formData, setFormData] = useState({
        machine_vendor_id: '',
        payment_date: todayDateInput(),
        payment_method: '',
        reference_number: '',
        total_amount: '',
        notes: ''
    })

    const isOther = formData.machine_vendor_id === 'OTHER'

    const vendorPickerItems = useMemo(() => {
        const sortedVendors = [...(vendors || [])].sort((a, b) => (
            String(a?.vendor_name || '').localeCompare(String(b?.vendor_name || ''), undefined, { sensitivity: 'base' })
        ))

        return [
            {
                id: 'OTHER',
                vendor_name: 'Others',
                vendor_code: 'Direct payment / no vendor master'
            },
            ...sortedVendors
        ]
    }, [vendors])

    const fetchInvoices = async (vendorId) => {
        try {
            const res = await fetch(`${API}/api/machine-vendor-invoices/outstanding/${vendorId}`)
            const data = await res.json()
            if (data.success) setInvoices(data.data || [])
            else setInvoices([])
        } catch (e) { setInvoices([]) }
    }

    const handleVendorChange = (vendorId) => {
        setFormData(prev => ({ ...prev, machine_vendor_id: vendorId }))
        setAllocations({})
        setAdjustments({})
        setInvoices([])
        if (vendorId) {
            // For both regular vendors and 'OTHER', fetch outstanding invoices
            const fetchId = vendorId === 'OTHER' ? 'other' : vendorId
            fetchInvoices(fetchId)
        }
    }

    const getRowAdjustments = (invoiceId) => adjustments[invoiceId] || {}
    const getRowAdjustmentTotal = (invoiceId) => {
        const row = getRowAdjustments(invoiceId)
        return toAmount(row.tds_amount) + toAmount(row.discount_amount) + toAmount(row.other_adjustment_amount)
    }

    const totalPayment = toAmount(formData.total_amount)
    const totalAllocationAmount = Object.values(allocations).reduce((sum, amount) => sum + toAmount(amount), 0)
    const totalAdjustments = Object.entries(adjustments).reduce((sum, [invoiceId, row]) => (
        allocations[invoiceId] === undefined
            ? sum
            : sum + toAmount(row?.tds_amount) + toAmount(row?.discount_amount) + toAmount(row?.other_adjustment_amount)
    ), 0)
    const totalSettled = totalAllocationAmount + totalAdjustments
    const remaining = totalPayment - totalAllocationAmount
    const hasAllocationMismatch = Math.abs(remaining) > 0.01

    const handleInvoiceCheck = (inv, checked) => {
        if (checked) {
            const autoAmt = Math.min(Math.max(remaining, 0), toAmount(inv.balance_due))
            setAllocations(prev => ({ ...prev, [inv.id]: autoAmt }))
            setAdjustments(prev => ({ ...prev, [inv.id]: prev[inv.id] || {} }))
        } else {
            setAllocations(prev => { const n = { ...prev }; delete n[inv.id]; return n })
            setAdjustments(prev => { const n = { ...prev }; delete n[inv.id]; return n })
        }
    }

    const handleAllocationChange = (invId, amount, max) => {
        const adjustmentTotal = getRowAdjustmentTotal(invId)
        const limited = Math.min(toAmount(amount), Math.max(0, toAmount(max) - adjustmentTotal))
        setAllocations(prev => ({ ...prev, [invId]: limited > 0 ? limited : 0 }))
    }

    const handleAdjustmentChange = (invId, field, value, max) => {
        const row = getRowAdjustments(invId)
        const allocationAmount = toAmount(allocations[invId])
        const otherAdjustment = ['tds_amount', 'discount_amount', 'other_adjustment_amount']
            .filter((key) => key !== field)
            .reduce((sum, key) => sum + toAmount(row[key]), 0)
        const limited = Math.min(toAmount(value), Math.max(0, toAmount(max) - allocationAmount - otherAdjustment))

        setAdjustments((prev) => ({
            ...prev,
            [invId]: {
                ...(prev[invId] || {}),
                [field]: limited
            }
        }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!formData.machine_vendor_id || !formData.payment_method || !formData.total_amount) {
            toast.warning('Please fill all required fields'); return
        }
        setLoading(true)
        try {
            // All vendors (including Other) pay through invoice allocation
            const allocArr = Object.entries(allocations)
                .filter(([invoiceId, amount]) => toAmount(amount) > 0 || getRowAdjustmentTotal(invoiceId) > 0)
                .map(([invId, amount_allocated]) => {
                    const row = getRowAdjustments(invId)
                    return {
                        invoice_id: parseInt(invId),
                        amount_allocated: toAmount(amount_allocated),
                        tds_amount: toAmount(row.tds_amount),
                        discount_amount: toAmount(row.discount_amount),
                        other_adjustment_amount: toAmount(row.other_adjustment_amount)
                    }
                })
            const res = await fetch(`${API}/api/machine-vendor-payments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    machine_vendor_id: isOther ? null : parseInt(formData.machine_vendor_id),
                    payment_date: formData.payment_date,
                    total_amount: parseFloat(formData.total_amount),
                    payment_method: formData.payment_method,
                    reference_number: formData.reference_number,
                    notes: formData.notes,
                    allocations: allocArr
                })
            })
            const data = await res.json()
            if (data.success) { toast.success(data.message); onSave() }
            else toast.error(data.error)
        } catch (e) { toast.error(e.message) }
        setLoading(false)
    }

    return (
        <form id="machine-vendor-payment-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                <h1 className="text-2xl font-semibold">Record Machine Vendor Payment</h1>
                {isOther && <Badge className="bg-amber-100 text-amber-800 border-amber-300">Other Vendor - Direct Payment</Badge>}
                </div>
                <Button
                    type="submit"
                    form="machine-vendor-payment-form"
                    disabled={loading || hasAllocationMismatch}
                    title={remaining > 0.01 ? `Allocate remaining ${formatINR(remaining)} to continue` : remaining < -0.01 ? `Over-allocated by ${formatINR(-remaining)} - reduce allocation` : ''}
                    className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"
                >
                    {loading ? 'Recording...' : hasAllocationMismatch ? (remaining > 0 ? `Allocate ${formatINR(remaining)} first` : `Over-allocated by ${formatINR(-remaining)}`) : 'Save Payment'}
                </Button>
            </div>
            </div>

            <Card className="rounded-xl bg-white shadow-sm">
                <CardHeader className="px-6 pb-6 pt-8"><CardTitle className="text-lg font-medium">Payment Details</CardTitle></CardHeader>
                <CardContent className="px-6 pb-8 pt-2">
                    <div className="rounded-xl bg-gray-50 p-6">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                        <div>
                            <Label>Machine Vendor *</Label>
                            <div className="mt-1">
                                <SearchablePicker
                                    items={vendorPickerItems}
                                    value={formData.machine_vendor_id}
                                    placeholder="Search machine vendor"
                                    searchPlaceholder="Search machine vendors"
                                    onSelect={(value) => handleVendorChange(value)}
                                    getLabel={(item) => item.vendor_name}
                                    getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''}`}
                                    getSubtext={(item) => item.id === 'OTHER' ? 'Direct payment / no vendor master' : (item.vendor_code || '')}
                                    requireSelection
                                />
                            </div>
                        </div>
                        <div>
                            <Label>Payment Date *</Label>
                            <Input type="date" value={formData.payment_date} onChange={e => setFormData(p => ({ ...p, payment_date: e.target.value }))} className="mt-1" />
                        </div>
                        <div>
                            <Label>Payment Method *</Label>
                            <Select value={formData.payment_method} onValueChange={v => setFormData(p => ({ ...p, payment_method: v }))}>
                                <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                                <SelectContent>
                                    {PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label>Payment Amount (Rs.) *</Label>
                            <Input type="number" step="0.01" value={formData.total_amount} onChange={e => setFormData(p => ({ ...p, total_amount: e.target.value }))} className="mt-1" placeholder="0.00" />
                        </div>
                        <div>
                            <Label>Reference / UTR No</Label>
                            <Input value={formData.reference_number} onChange={e => setFormData(p => ({ ...p, reference_number: e.target.value }))} className="mt-1" placeholder="UTR/Cheque No" />
                        </div>
                        <div className="md:col-span-3">
                            <Label>Notes</Label>
                            <Textarea value={formData.notes} onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))} className="mt-1" rows={2} />
                        </div>
                    </div>
                    </div>
                </CardContent>
            </Card>



            {/* Invoice allocation - visible for ALL vendors once vendor is selected */}
            {formData.machine_vendor_id && (
                <Card className="rounded-xl bg-white shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between px-6 pb-6 pt-8">
                        <div className="flex items-center gap-2">
                            <FileText size={18} />
                            <CardTitle>Allocate to Invoices</CardTitle>
                        </div>
                        <div className="text-sm space-x-4">
                            <span>Allocation Amount: <strong className="text-green-600">{formatINR(totalAllocationAmount)}</strong></span>
                            <span>Adjustments: <strong className="text-blue-600">{formatINR(totalAdjustments)}</strong></span>
                            <span>Settled: <strong className="text-emerald-700">{formatINR(totalSettled)}</strong></span>
                            <span>Remaining: <strong className={remaining < 0 ? 'text-red-600' : 'text-orange-600'}>{formatINR(remaining)}</strong></span>
                        </div>
                    </CardHeader>
                    <CardContent className="px-6 pb-8 pt-2">
                        {invoices.length === 0 ? (
                            <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-muted-foreground">No outstanding invoices for this vendor</p>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-3 w-12"></th>
                                        <th className="p-3 text-left">Invoice #</th>
                                        <th className="p-3 text-left">Date</th>
                                        <th className="p-3 text-right">Total</th>
                                        <th className="p-3 text-right">Balance Due</th>
                                        <th className="p-3 text-right">Allocation Amount</th>
                                        <th className="p-3 text-right">TDS</th>
                                        <th className="p-3 text-right">Discount</th>
                                        <th className="p-3 text-right">Others</th>
                                        <th className="p-3 text-right">Settled</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoices.map(inv => {
                                        const isChecked = allocations[inv.id] !== undefined
                                        const rowAdjustments = getRowAdjustments(inv.id)
                                        const settled = toAmount(allocations[inv.id]) + getRowAdjustmentTotal(inv.id)
                                        return (
                                            <tr key={inv.id} className="border-b hover:bg-gray-50">
                                                <td className="p-3"><Checkbox checked={isChecked} onCheckedChange={c => handleInvoiceCheck(inv, c)} /></td>
                                                <td className="p-3 font-mono text-blue-600 font-medium">{inv.invoice_number}</td>
                                                <td className="p-3">{formatDate(inv.invoice_date)}</td>
                                                <td className="p-3 text-right">{formatINR(inv.total_amount)}</td>
                                                <td className="p-3 text-right text-orange-600 font-semibold">{formatINR(inv.balance_due)}</td>
                                                <td className="p-3 text-right">
                                                    {isChecked
                                                        ? <Input type="number" step="0.01" value={allocations[inv.id] || 0} onChange={e => handleAllocationChange(inv.id, e.target.value, inv.balance_due)} className="w-32 text-right ml-auto" />
                                                        : <span className="text-slate-400">-</span>}
                                                </td>
                                                {['tds_amount', 'discount_amount', 'other_adjustment_amount'].map((field) => (
                                                    <td key={field} className="p-3 text-right">
                                                        {isChecked
                                                            ? <Input type="number" step="0.01" value={rowAdjustments[field] || ''} onChange={e => handleAdjustmentChange(inv.id, field, e.target.value, inv.balance_due)} className="w-28 text-right ml-auto" />
                                                            : <span className="text-slate-400">-</span>}
                                                    </td>
                                                ))}
                                                <td className="p-3 text-right font-semibold text-emerald-700">{isChecked ? formatINR(settled) : '-'}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        )}
                        {hasAllocationMismatch && (
                            <div className="mt-4 rounded-xl bg-red-50 p-6">
                                <p className="text-red-700"><strong>{formatINR(Math.abs(remaining))}</strong> {remaining > 0 ? 'is unallocated - allocate all invoices before saving.' : 'is over-allocated - reduce allocation before saving.'}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            <div className="flex flex-wrap justify-start gap-3">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
                <Button
                    type="submit"
                    disabled={loading || hasAllocationMismatch}
                    title={remaining > 0.01 ? `Allocate remaining ${formatINR(remaining)} to continue` : remaining < -0.01 ? `Over-allocated by ${formatINR(-remaining)} - reduce allocation` : ''}
                    className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"
                >
                    {loading ? 'Recording...' : hasAllocationMismatch ? (remaining > 0 ? `Allocate ${formatINR(remaining)} first` : `Over-allocated by ${formatINR(-remaining)}`) : 'Save Payment'}
                </Button>
            </div>

        </form>
    )
}

