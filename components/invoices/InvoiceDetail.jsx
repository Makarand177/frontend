'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { X, Edit, Save, Download, Printer, Plus, Trash2 } from 'lucide-react'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export default function InvoiceDetail({ invoiceId, onClose, onSave }) {
  const [invoice, setInvoice] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [lineItems, setLineItems] = useState([])
  const [charges, setCharges] = useState([])

  useEffect(() => {
    if (invoiceId) {
      fetchInvoiceDetails()
    }
  }, [invoiceId])

  const fetchInvoiceDetails = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`)
      const data = await res.json()
      if (data.success) {
        setInvoice(data.data)
        setLineItems(data.data.line_items || [])
        setCharges(data.data.additional_charges || [])
      }
    } catch (error) {
      console.error('Error fetching invoice:', error)
      toast.error(error.message || 'Error loading invoice')
    }
    setLoading(false)
  }

  const updateLineItem = (index, field, value) => {
    const updated = [...lineItems]
    let nextValue = value

    if (field === 'quantity') {
      const qty = parseFloat(value) || 0
      const maxQty = parseFloat(updated[index].max_quantity) || 0

      if (maxQty > 0 && qty > maxQty) {
        nextValue = String(maxQty)
      }
    }

    updated[index][field] = nextValue
    
    if (['quantity', 'rate', 'cgst_percent', 'sgst_percent'].includes(field)) {
      const qty = parseFloat(updated[index].quantity) || 0
      const rate = parseFloat(updated[index].rate) || 0
      const amt = qty * rate
      updated[index].amount = amt
      
      const cgst = parseFloat(updated[index].cgst_percent) || 0
      const sgst = parseFloat(updated[index].sgst_percent) || 0
      updated[index].cgst_amount = (amt * cgst / 100).toFixed(2)
      updated[index].sgst_amount = (amt * sgst / 100).toFixed(2)
      updated[index].total_tax_amount = (parseFloat(updated[index].cgst_amount) + parseFloat(updated[index].sgst_amount)).toFixed(2)
      updated[index].total_amount = (amt + parseFloat(updated[index].total_tax_amount)).toFixed(2)
    }
    setLineItems(updated)
  }

  const updateCharge = (index, field, value) => {
    const updated = [...charges]
    updated[index][field] = value
    
    if (['amount', 'cgst_percent', 'sgst_percent'].includes(field)) {
      const amt = parseFloat(updated[index].amount) || 0
      const cgst = parseFloat(updated[index].cgst_percent) || 0
      const sgst = parseFloat(updated[index].sgst_percent) || 0
      updated[index].cgst_amount = (amt * cgst / 100).toFixed(2)
      updated[index].sgst_amount = (amt * sgst / 100).toFixed(2)
      updated[index].total_tax_amount = (parseFloat(updated[index].cgst_amount) + parseFloat(updated[index].sgst_amount)).toFixed(2)
      updated[index].total_amount = (amt + parseFloat(updated[index].total_tax_amount)).toFixed(2)
    }
    setCharges(updated)
  }

  const addCharge = () => {
    setCharges([...charges, {
      description: '',
      amount: 0,
      cgst_percent: 9,
      sgst_percent: 9,
      cgst_amount: 0,
      sgst_amount: 0,
      total_tax_amount: 0,
      total_amount: 0
    }])
  }

  const removeCharge = (index) => {
    setCharges(charges.filter((_, i) => i !== index))
  }

  const calculateTotals = () => {
    const subtotal = lineItems.reduce((s, i) => s + parseFloat(i.amount || 0), 0)
    const itemsTax = lineItems.reduce((s, i) => s + parseFloat(i.total_tax_amount || 0), 0)
    const chargesTax = charges.reduce((s, c) => s + parseFloat(c.total_tax_amount || 0), 0)
    const chargesAmt = charges.reduce((s, c) => s + parseFloat(c.amount || 0), 0)
    const total = subtotal + itemsTax + chargesAmt + chargesTax
    const roundOff = Math.round(total) - total
    return {
      subtotal,
      tax_total: itemsTax + chargesTax,
      grand_total: Math.round(total),
      round_off: roundOff.toFixed(2)
    }
  }

  const handleSave = async () => {
    if (!editMode) return

    const totals = calculateTotals()
    const payload = {
      invoice_date: invoice.invoice_date,
      terms_conditions: invoice.terms_conditions,
      line_items: lineItems,
      additional_charges: charges,
      ...totals
    }

    try {
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Invoice updated successfully!')
        setEditMode(false)
        fetchInvoiceDetails()
        onSave?.()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Error saving')
    }
  }

  const handleStatusChange = async (newStatus) => {
    if (!(await confirm({
      title: 'Change Status?',
      message: `Change invoice status to "${newStatus}"?`,
      confirmText: 'Yes, change'
    }))) return

    try {
      const res = await fetch(`/api/invoices/${invoiceId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Status updated!')
        fetchInvoiceDetails()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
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
    const colors = {
      'Draft': 'bg-gray-100 text-gray-800',
      'Invoice Raised': 'bg-blue-100 text-blue-800',
      'Partial Payment': 'bg-orange-100 text-orange-800',
      'Fully Paid': 'bg-green-100 text-green-800',
      'Cancelled': 'bg-red-100 text-red-800'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-slate-600 mt-4">Loading invoice...</p>
        </div>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8">
          <p className="text-red-600">Invoice not found</p>
          <Button onClick={onClose} className="mt-4">Close</Button>
        </div>
      </div>
    )
  }

  const totals = calculateTotals()
  const canEdit = true // Allow editing all invoices

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-7xl w-full max-h-[95vh] overflow-y-auto">
        
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 p-6 flex items-center justify-between z-10">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{invoice.invoice_number}</h2>
            <div className="flex items-center gap-3 mt-2">
              <Badge className={getStatusColor(invoice.status)}>{invoice.status}</Badge>
              <span className="text-sm text-slate-600">
                Date: {formatDateDisplay(invoice.invoice_date)}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            {!editMode && canEdit && (
              <Button onClick={() => setEditMode(true)} variant="outline">
                <Edit size={16} className="mr-2" />
                Edit
              </Button>
            )}
            {editMode && (
              <>
                <Button onClick={handleSave}>
                  <Save size={16} className="mr-2" />
                  Save Changes
                </Button>
                <Button onClick={() => {
                  setEditMode(false)
                  fetchInvoiceDetails()
                }} variant="outline">
                  Cancel
                </Button>
              </>
            )}
            {!editMode && (
              <>
                <Button
                  variant="outline"
                  className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white"
                  onClick={() => openAuthenticatedApiUrl(`/api/invoices/${invoiceId}/pdf?t=${Date.now()}`)}
                >
                  <Download size={16} className="mr-2" />
                  PDF
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer size={16} className="mr-2" />
                  Print
                </Button>
              </>
            )}
            <Button onClick={onClose} variant="ghost" size="icon">
              <X size={20} />
            </Button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          
          {/* Customer & WO Info */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-slate-600">Customer:</span>
                  <p className="font-semibold">{invoice.customer_name}</p>
                  <p className="text-xs text-slate-500">GSTIN: {invoice.customer_gstin || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-slate-600">Work Orders:</span>
                  <p className="font-mono text-sm">
                    {invoice.work_order_ids?.join(', ') || 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-600">Grand Total:</span>
                  <p className="font-bold text-lg text-blue-600">{formatCurrency(invoice.grand_total)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status Management */}
          {!editMode && (
            <Card>
              <CardHeader>
                <CardTitle>Status Management</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Label className="text-sm text-slate-600 py-2">Change Status:</Label>
                  <Select value={invoice.status} onValueChange={handleStatusChange}>
                    <SelectTrigger className="w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Draft">Draft</SelectItem>
                      <SelectItem value="Invoice Raised">Invoice Raised</SelectItem>
                      <SelectItem value="Partial Payment">Partial Payment</SelectItem>
                      <SelectItem value="Fully Paid">Fully Paid</SelectItem>
                      <SelectItem value="Cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Line Items */}
          <Card>
            <CardHeader>
              <CardTitle>Line Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="p-2 text-left">WO#</th>
                      <th className="p-2 text-left">Item</th>
                      <th className="p-2">HSN</th>
                      <th className="p-2">Qty</th>
                      <th className="p-2">Unit</th>
                      <th className="p-2">Rate</th>
                      <th className="p-2">Amount</th>
                      <th className="p-2">CGST%</th>
                      <th className="p-2">SGST%</th>
                      <th className="p-2">Tax</th>
                      <th className="p-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item, i) => (
                      <tr key={i} className="border-b">
                        <td className="p-2 font-mono text-xs">{item.wo_number}</td>
                        <td className="p-2">
                          {editMode ? (
                            <Input value={item.item_description} onChange={(e) => updateLineItem(i, 'item_description', e.target.value)} />
                          ) : (
                            <span>{item.item_description}</span>
                          )}
                        </td>
                        <td className="p-2">
                          {editMode ? (
                            <Input value={item.hsn_sac_code} onChange={(e) => updateLineItem(i, 'hsn_sac_code', e.target.value)} className="w-20" />
                          ) : (
                            <span>{item.hsn_sac_code}</span>
                          )}
                        </td>
                        <td className="p-2">
                          {editMode ? (
                            <Input
                              type="number"
                              value={item.quantity}
                              onChange={(e) => updateLineItem(i, 'quantity', e.target.value)}
                              className="w-20"
                              max={item.max_quantity}
                            />
                          ) : (
                            <span>{item.quantity}</span>
                          )}
                        </td>
                        <td className="p-2">{item.unit}</td>
                        <td className="p-2">
                          {editMode ? (
                            <Input type="number" value={item.rate} onChange={(e) => updateLineItem(i, 'rate', e.target.value)} className="w-20" />
                          ) : (
                            <span>Rs. {item.rate}</span>
                          )}
                        </td>
                        <td className="p-2 text-right">Rs. {parseFloat(item.amount).toFixed(2)}</td>
                        <td className="p-2">
                          {editMode ? (
                            <Input type="number" value={item.cgst_percent} onChange={(e) => updateLineItem(i, 'cgst_percent', e.target.value)} className="w-16" />
                          ) : (
                            <span>{item.cgst_percent}%</span>
                          )}
                        </td>
                        <td className="p-2">
                          {editMode ? (
                            <Input type="number" value={item.sgst_percent} onChange={(e) => updateLineItem(i, 'sgst_percent', e.target.value)} className="w-16" />
                          ) : (
                            <span>{item.sgst_percent}%</span>
                          )}
                        </td>
                        <td className="p-2 text-right">Rs. {parseFloat(item.total_tax_amount).toFixed(2)}</td>
                        <td className="p-2 text-right font-semibold">Rs. {parseFloat(item.total_amount).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Additional Charges */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Additional Charges</CardTitle>
                {editMode && (
                  <Button onClick={addCharge} size="sm" variant="outline">
                    <Plus size={16} className="mr-2" />
                    Add Charge
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {charges.length === 0 ? (
                <p className="text-sm text-slate-500">No additional charges</p>
              ) : (
                <div className="space-y-2">
                  {charges.map((ch, i) => (
                    <div key={i} className="grid grid-cols-7 gap-2 items-center border-b pb-2">
                      {editMode ? (
                        <>
                          <Input placeholder="Description" value={ch.description} onChange={(e) => updateCharge(i, 'description', e.target.value)} className="col-span-2" />
                          <Input type="number" placeholder="Amount" value={ch.amount} onChange={(e) => updateCharge(i, 'amount', e.target.value)} />
                          <Input type="number" placeholder="CGST%" value={ch.cgst_percent} onChange={(e) => updateCharge(i, 'cgst_percent', e.target.value)} />
                          <Input type="number" placeholder="SGST%" value={ch.sgst_percent} onChange={(e) => updateCharge(i, 'sgst_percent', e.target.value)} />
                          <div className="text-right">Rs. {parseFloat(ch.total_amount).toFixed(2)}</div>
                          <Button size="sm" variant="ghost" onClick={() => removeCharge(i)}>
                            <Trash2 size={14} className="text-red-600" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="col-span-2">{ch.description}</span>
                          <span>Rs. {ch.amount}</span>
                          <span>{ch.cgst_percent}%</span>
                          <span>{ch.sgst_percent}%</span>
                          <span className="text-right">Rs. {parseFloat(ch.total_amount).toFixed(2)}</span>
                          <span></span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Terms & Conditions */}
          <Card>
            <CardHeader>
              <CardTitle>Terms & Conditions</CardTitle>
            </CardHeader>
            <CardContent>
              {editMode ? (
                <Textarea
                  value={invoice.terms_conditions}
                  onChange={(e) => setInvoice({ ...invoice, terms_conditions: e.target.value })}
                  rows={4}
                />
              ) : (
                <p className="text-sm whitespace-pre-wrap">{invoice.terms_conditions}</p>
              )}
            </CardContent>
          </Card>

          {/* Totals */}
          <Card className="bg-slate-50">
            <CardContent className="pt-6">
              <div className="space-y-2 text-right">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax Total:</span>
                  <span className="font-semibold">{formatCurrency(totals.tax_total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Round Off:</span>
                  <span>{formatCurrency(totals.round_off)}</span>
                </div>
                <div className="flex justify-between text-lg border-t pt-2">
                  <span className="font-bold">Grand Total:</span>
                  <span className="font-bold text-blue-600">{formatCurrency(totals.grand_total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
