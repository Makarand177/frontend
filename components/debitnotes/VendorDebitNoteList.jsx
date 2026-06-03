'use client'
import PayableDebitNoteList from './PayableDebitNoteList'

const vendorDebitNoteConfig = {
    title: 'Vendor Debit Note',
    titlePlural: 'Vendor Debit Notes',
    subtitle: 'Issue debit notes to vendors and reduce payable invoice balances',
    entityLabel: 'Vendor',
    entityLabelPlural: 'Vendors',
    entityApi: '/api/vendors',
    endpointBase: '/api/vendor-debit-notes',
    invoicesForDebitNoteApi: (vendorId) => `/api/vendors/${vendorId}/invoices-for-debit-note`,
    entityIdField: 'vendor_id',
    entityNameField: 'vendor_name',
    entityNameAlias: 'vendor_name',
    entityCodeField: 'vendor_code',
    externalInvoiceField: 'vendor_invoice_no',
    fileResource: 'vendor-debit-notes',
    reasons: ['Bad Work', 'Quality Rejection', 'Short Receipt', 'Rate Correction', 'Discount', 'Other']
}

export default function VendorDebitNoteList() {
    return <PayableDebitNoteList config={vendorDebitNoteConfig} />
}
