'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import DocumentPageHeader from '@/components/ui/document-page-header'
import { Edit, Download, Printer } from 'lucide-react'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import PayableInvoicePaymentInfo from '@/components/payments/PayableInvoicePaymentInfo'
import { toast, confirm } from '@/lib/feedback'

export default function InvoiceView({ invoiceId, onClose, onEdit }) {
  const [invoice, setInvoice] = useState(null)
  const [payments, setPayments] = useState([])
  const [debitNotes, setDebitNotes] = useState([])
  const [amountPaid, setAmountPaid] = useState(0)
  const [totalDebitNotes, setTotalDebitNotes] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (invoiceId) {
      fetchInvoiceDetails()
      fetchPayments()
      fetchDebitNotes()
    }
  }, [invoiceId])

  const fetchInvoiceDetails = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`)
      const data = await res.json()
      if (data.success) {
        setInvoice(data.data)
      }
    } catch (error) {
      console.error('Error fetching invoice:', error)
      toast.error(error.message || 'Error loading invoice')
    }
    setLoading(false)
  }

  const fetchPayments = async () => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/payments`)
      const data = await res.json()
      if (data.success) {
        setPayments(data.data || [])
        const total = (data.data || []).reduce((sum, p) => sum + parseFloat(p.allocated_amount || 0), 0)
        setAmountPaid(total)
      }
    } catch (error) {
      console.error('Error fetching payments:', error)
    }
  }

  const fetchDebitNotes = async () => {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/debit-notes`)
      const data = await res.json()
      if (data.success) {
        const activeNotes = (data.data || []).filter(dn => dn.status === 'active')
        setDebitNotes(data.data || [])
        const total = activeNotes.reduce((sum, dn) => sum + parseFloat(dn.amount || 0), 0)
        setTotalDebitNotes(total)
      }
    } catch (error) {
      console.error('Error fetching debit notes:', error)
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

  const balanceDue = parseFloat(invoice.grand_total || 0) - amountPaid - totalDebitNotes

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[95vh] overflow-y-auto">

        {/* Header */}
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white p-6">
          <DocumentPageHeader
            onBack={onClose}
            title={invoice.invoice_number}
            subtitle={invoice.customer_name || 'Invoice details'}
            badge={
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={invoice.doc_status === 0 ? 'outline' : invoice.doc_status === 1 ? 'default' : 'destructive'}
                  className={invoice.doc_status === 0 ? 'bg-slate-100 text-slate-700' : invoice.doc_status === 1 ? 'bg-green-600' : 'bg-red-600'}>
                  {invoice.doc_status === 0 ? 'Draft' : invoice.doc_status === 1 ? 'Posted' : 'Cancelled'}
                </Badge>
                <Badge className={getStatusColor(invoice.status)}>{invoice.status}</Badge>
              </div>
            }
            kicker="Customer Invoice"
            metrics={[
              { label: 'Invoice Date', value: formatDateDisplay(invoice.invoice_date) },
              { label: 'Work Orders', value: invoice.work_order_ids?.length ? String(invoice.work_order_ids.length) : '0' },
              { label: 'Amount Paid', value: formatCurrency(amountPaid), valueClassName: 'text-emerald-700' },
              { label: 'Balance Due', value: formatCurrency(balanceDue), valueClassName: balanceDue > 0 ? 'text-amber-700' : 'text-slate-950' }
            ]}
            actions={
              <>
                <Button onClick={() => onEdit(invoice)} variant="outline">
                  <Edit size={16} className="mr-2" />
                  Edit
                </Button>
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
            }
          />
        </div>

        <div className="p-6 space-y-6">

          {/* Customer & WO Info */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4 text-sm">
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
                <div>
                  <span className="text-slate-600">Amount Paid:</span>
                  <p className="font-bold text-lg text-green-600">{formatCurrency(amountPaid)}</p>
                  {balanceDue > 0 && (
                    <p className="text-sm text-orange-600">Balance: {formatCurrency(balanceDue)}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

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
                      <th className="p-2">GST Treatment</th>
                      <th className="p-2">SGST</th>
                      <th className="p-2">CGST</th>
                      <th className="p-2">IGST</th>
                      <th className="p-2">Tax</th>
                      <th className="p-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(invoice.line_items || []).map((item, i) => (
                      <tr key={i} className="border-b">
                        <td className="p-2 font-mono text-xs">{item.wo_number}</td>
                        <td className="p-2">{item.item_description}</td>
                        <td className="p-2">{item.hsn_sac_code}</td>
                        <td className="p-2">{item.quantity}</td>
                        <td className="p-2">{item.unit}</td>
                        <td className="p-2">Rs. {item.rate}</td>
                        <td className="p-2 text-right">Rs. {parseFloat(item.amount).toFixed(2)}</td>
                        <td className="p-2">{item.tax_treatment === 'inter_state' ? 'IGST' : item.tax_treatment === 'exempt' ? 'Exempt' : 'CGST + SGST'}</td>
                        <td className="p-2 text-right">Rs. {parseFloat(item.sgst_amount || 0).toFixed(2)}</td>
                        <td className="p-2 text-right">Rs. {parseFloat(item.cgst_amount || 0).toFixed(2)}</td>
                        <td className="p-2 text-right">Rs. {parseFloat(item.igst_amount || 0).toFixed(2)}</td>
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
          {invoice.additional_charges && invoice.additional_charges.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Additional Charges</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {invoice.additional_charges.map((ch, i) => (
                    <div key={i} className="grid grid-cols-8 gap-2 text-sm border-b pb-2">
                      <span className="col-span-2">{ch.description}</span>
                      <span>Rs. {ch.amount}</span>
                      <span>{ch.tax_treatment === 'inter_state' ? 'IGST' : ch.tax_treatment === 'exempt' ? 'Exempt' : 'CGST + SGST'}</span>
                      <span>SGST Rs. {parseFloat(ch.sgst_amount || 0).toFixed(2)}</span>
                      <span>CGST Rs. {parseFloat(ch.cgst_amount || 0).toFixed(2)}</span>
                      <span>IGST Rs. {parseFloat(ch.igst_amount || 0).toFixed(2)}</span>
                      <span className="text-right">Rs. {parseFloat(ch.total_amount).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Terms & Conditions */}
          <Card>
            <CardHeader>
              <CardTitle>Terms & Conditions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{invoice.terms_conditions}</p>
            </CardContent>
          </Card>

          {/* Totals */}
          <Card className="bg-slate-50">
            <CardContent className="pt-6">
              <div className="space-y-2 text-right">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(invoice.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax Total:</span>
                  <span className="font-semibold">{formatCurrency(invoice.tax_total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Round Off:</span>
                  <span>{formatCurrency(invoice.round_off)}</span>
                </div>
                <div className="flex justify-between text-lg border-t pt-2">
                  <span className="font-bold">Grand Total:</span>
                  <span className="font-bold text-blue-600">{formatCurrency(invoice.grand_total)}</span>
                </div>
                <div className="flex justify-between text-lg">
                  <span className="font-bold">Amount Paid:</span>
                  <span className="font-bold text-green-600">{formatCurrency(amountPaid)}</span>
                </div>
                {totalDebitNotes > 0 && (
                  <div className="flex justify-between text-lg">
                    <span className="font-bold">Debit Note Raised:</span>
                    <span className="font-bold text-red-600">{formatCurrency(totalDebitNotes)}</span>
                  </div>
                )}
                {balanceDue > 0 && (
                  <div className="flex justify-between text-lg border-t pt-2 mt-2">
                    <span className="font-bold">Pending Amount:</span>
                    <span className="font-bold text-orange-600">{formatCurrency(balanceDue)}</span>
                  </div>
                )}
                {balanceDue <= 0 && (
                  <div className="flex justify-between text-lg border-t pt-2 mt-2">
                    <span className="font-bold">Pending Amount:</span>
                    <span className="font-bold text-green-600">{formatCurrency(0)}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <PayableInvoicePaymentInfo
            paymentInfo={invoice.payment_info}
            paymentModuleHash="customer-payments"
            paymentModuleLabel="Customer Inward Payments"
            debitNoteModuleHash="customer-debit-notes"
            proformaModuleHash="proforma-customer"
            linkedPaymentsHeading="Linked Inward Payments"
            emptyStateText="No inward payments linked to this invoice yet."
            onNavigateAway={onClose}
          />
        </div>
      </div>
    </div>
  )
}
