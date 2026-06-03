'use client'
import PayableDebitNoteList from './PayableDebitNoteList'

const supplierDebitNoteConfig = {
    title: 'Supplier Debit Note',
    titlePlural: 'Supplier Debit Notes',
    subtitle: 'Issue debit notes to suppliers and reduce payable invoice balances',
    entityLabel: 'Supplier',
    entityLabelPlural: 'Suppliers',
    entityApi: '/api/suppliers',
    endpointBase: '/api/supplier-debit-notes',
    invoicesForDebitNoteApi: (supplierId) => `/api/suppliers/${supplierId}/invoices-for-debit-note`,
    entityIdField: 'supplier_id',
    entityNameField: 'supplier_name',
    entityNameAlias: 'supplier_name',
    entityCodeField: 'supplier_code',
    externalInvoiceField: 'supplier_invoice_no',
    fileResource: 'supplier-debit-notes',
    reasons: ['Bad Material', 'Quality Rejection', 'Short Supply', 'Rate Correction', 'Discount', 'Other']
}

export default function SupplierDebitNoteList() {
    return <PayableDebitNoteList config={supplierDebitNoteConfig} />
}
