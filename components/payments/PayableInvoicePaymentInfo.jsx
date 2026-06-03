'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CreditCard, ExternalLink, Eye } from 'lucide-react'
import { formatDateDisplay } from '@/lib/date-input'

export default function PayableInvoicePaymentInfo({
  paymentInfo,
  paymentModuleHash,
  paymentModuleLabel,
  debitNoteModuleHash,
  proformaModuleHash,
  onNavigateAway,
  linkedPaymentsHeading = 'Linked Outward Payments',
  emptyStateText = 'No outward payments linked to this invoice yet.',
  showProforma = true
}) {
  const summary = paymentInfo?.summary || {}
  const payments = paymentInfo?.payments || []
  const debitNotes = paymentInfo?.debit_notes || []
  const proformaAdjustments = showProforma ? (paymentInfo?.proforma_adjustments || []) : []

  const formatCurrency = (amount) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2
  }).format(amount || 0)

  const openHash = (hash) => {
    if (!hash) return
    onNavigateAway?.()
    window.location.hash = hash
  }

  const openPayment = (paymentId) => openHash(paymentId ? `${paymentModuleHash}?view=${paymentId}` : paymentModuleHash)
  const openDebitNote = (noteId) => openHash(noteId && debitNoteModuleHash ? `${debitNoteModuleHash}?view=${noteId}` : debitNoteModuleHash)
  const openProforma = (piId) => openHash(piId && proformaModuleHash ? `${proformaModuleHash}?view=${piId}` : proformaModuleHash)

  const rows = [
    { label: 'Invoice Amount', value: summary.invoice_amount },
    { label: 'Actual Payment Done', value: summary.actual_payment_done, className: 'text-emerald-700' },
    { label: 'TDS Deduction', value: summary.tds_deduction, className: 'text-blue-700' },
    showProforma ? { label: 'PI Payment', value: summary.pi_payment, className: 'text-indigo-700' } : null,
    { label: 'Debit Note', value: summary.debit_note, className: 'text-red-700' },
    { label: 'Discount', value: summary.discount, className: 'text-orange-700' },
    { label: 'Write-off', value: summary.writeoff, className: 'text-slate-700' },
    { label: 'Total Settled', value: summary.total_settled, className: 'text-emerald-800 font-bold' },
    { label: 'Balance', value: summary.balance_due, className: 'text-amber-700 font-bold' }
  ].filter(Boolean)

  return (
    <Card className="erp-document-section">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle className="flex items-center gap-2">
          <CreditCard size={18} />
          Payment Information
        </CardTitle>
        <Button variant="outline" size="sm" onClick={() => openHash(paymentModuleHash)}>
          <ExternalLink size={14} className="mr-1" />
          Go to {paymentModuleLabel}
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {rows.map((row) => (
            <div key={row.label} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{row.label}</div>
              <div className={`mt-1 text-base font-semibold ${row.className || 'text-slate-950'}`}>
                {formatCurrency(row.value)}
              </div>
            </div>
          ))}
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold text-slate-900">{linkedPaymentsHeading}</h4>
          {payments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
              {emptyStateText}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3 text-left">Payment No.</th>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Method</th>
                    <th className="p-3 text-left">Reference</th>
                    <th className="p-3 text-right">Actual Payment</th>
                    <th className="p-3 text-right">TDS</th>
                    {showProforma && <th className="p-3 text-right">PI</th>}
                    <th className="p-3 text-right">Debit Note</th>
                    <th className="p-3 text-right">Discount</th>
                    <th className="p-3 text-right">Write-off</th>
                    <th className="p-3 text-right">Settled</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={`${payment.payment_id}-${payment.invoice_number}`} className="border-b hover:bg-slate-50">
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => openPayment(payment.payment_id)}
                          className="font-mono font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {payment.payment_number}
                        </button>
                      </td>
                      <td className="p-3">{formatDateDisplay(payment.payment_date)}</td>
                      <td className="p-3">{payment.payment_method || '-'}</td>
                      <td className="p-3">{payment.reference_number || '-'}</td>
                      <td className="p-3 text-right text-emerald-700">{formatCurrency(payment.actual_payment_done)}</td>
                      <td className="p-3 text-right">{formatCurrency(payment.tds_amount)}</td>
                      {showProforma && <td className="p-3 text-right">{formatCurrency(payment.advance_adjusted_amount)}</td>}
                      <td className="p-3 text-right">{formatCurrency(payment.credit_note_amount)}</td>
                      <td className="p-3 text-right">{formatCurrency(payment.discount_amount)}</td>
                      <td className="p-3 text-right">{formatCurrency(payment.writeoff_amount)}</td>
                      <td className="p-3 text-right font-semibold text-emerald-700">{formatCurrency(payment.total_settled_amount)}</td>
                      <td className="p-3 text-center">
                        <Button variant="outline" size="sm" onClick={() => openPayment(payment.payment_id)}>
                          <Eye size={14} className="mr-1" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showProforma && (
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Linked Proforma / Advance Adjustments</h4>
            {proformaAdjustments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                No proforma adjustments linked to this invoice.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="p-3 text-left">PI Number</th>
                      <th className="p-3 text-left">Linked Ref</th>
                      <th className="p-3 text-left">Date</th>
                      <th className="p-3 text-right">PI Amount</th>
                      <th className="p-3 text-right">Adjusted</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {proformaAdjustments.map((pi) => (
                      <tr key={`${pi.pi_id}-${pi.id}`} className="border-b hover:bg-slate-50">
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => openProforma(pi.pi_id)}
                            className="font-mono font-medium text-indigo-700 hover:text-indigo-900 hover:underline"
                          >
                            {pi.pi_number}
                          </button>
                        </td>
                        <td className="p-3">{pi.linked_ref || '-'}</td>
                        <td className="p-3">{formatDateDisplay(pi.pi_date)}</td>
                        <td className="p-3 text-right">{formatCurrency(pi.pi_total_amount || pi.total_amount)}</td>
                        <td className="p-3 text-right font-semibold text-indigo-700">{formatCurrency(pi.deduction_amount)}</td>
                        <td className="p-3 text-center">
                          <Button variant="outline" size="sm" onClick={() => openProforma(pi.pi_id)}>
                            <Eye size={14} className="mr-1" />
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div>
          <h4 className="mb-3 text-sm font-semibold text-slate-900">Linked Debit Notes</h4>
          {debitNotes.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
              No debit notes linked to this invoice.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3 text-left">Debit Note No.</th>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Reason</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {debitNotes.map((note) => (
                    <tr key={note.id} className="border-b hover:bg-slate-50">
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => openDebitNote(note.id)}
                          className="font-mono font-medium text-red-700 hover:text-red-900 hover:underline"
                        >
                          {note.debit_note_number}
                        </button>
                      </td>
                      <td className="p-3">{formatDateDisplay(note.debit_note_date)}</td>
                      <td className="p-3">{note.reason || '-'}</td>
                      <td className="p-3 text-right font-semibold text-red-700">{formatCurrency(note.amount)}</td>
                      <td className="p-3 text-center">{note.status || '-'}</td>
                      <td className="p-3 text-center">
                        <Button variant="outline" size="sm" onClick={() => openDebitNote(note.id)}>
                          <Eye size={14} className="mr-1" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
