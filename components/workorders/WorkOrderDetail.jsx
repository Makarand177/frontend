'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import DocumentPageHeader from '@/components/ui/document-page-header'
import { downloadAuthenticatedApiUrl, openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay } from '@/lib/date-input'
import {
  X, FileText, Download, Trash2, Upload,
  Building, Calendar, Truck, DollarSign, Receipt
} from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'

function normalizeWorkOrderDocumentCategory(category) {
  const normalized = String(category || '').trim()
  if (normalized === 'Upload Documents') return 'Other'
  return normalized || 'Other'
}

export default function WorkOrderDetail({ workOrder, onClose, onEdit }) {
  const [activeTab, setActiveTab] = useState('details') // 'details' | 'documents' | 'invoices'
  const [documents, setDocuments] = useState([])
  const [invoices, setInvoices] = useState([])
  const [invoicingSummary, setInvoicingSummary] = useState([])
  const [showUpload, setShowUpload] = useState(false)
  const [uploadData, setUploadData] = useState({
    file: null,
    category: 'Upload Documents',
    description: ''
  })
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (workOrder) {
      fetchDocuments()
      fetchInvoices()
      fetchInvoicingSummary()
    }
  }, [workOrder])

  const fetchDocuments = async () => {
    try {
      const response = await fetch(
        `/api/workorders/${workOrder.id}/documents`
      )
      const data = await response.json()
      if (data.success) {
        setDocuments(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching documents:', error)
    }
  }

  const fetchInvoices = async () => {
    try {
      const response = await fetch(
        `/api/workorders/${workOrder.id}/invoices`
      )
      const data = await response.json()
      if (data.success) {
        setInvoices(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching invoices:', error)
    }
  }

  const fetchInvoicingSummary = async () => {
    try {
      const response = await fetch(
        `/api/workorders/${workOrder.id}/invoicing-summary`
      )
      const data = await response.json()
      if (data.success) {
        setInvoicingSummary(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching invoicing summary:', error)
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      setUploadData({ ...uploadData, file })
    }
  }

  const handleUpload = async () => {
    if (!uploadData.file) {
      toast.info('Please select a file')
      return
    }

    setUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', uploadData.file)
      formData.append('document_category', normalizeWorkOrderDocumentCategory(uploadData.category))
      formData.append('description', uploadData.description)

      const response = await fetch(
        `/api/workorders/${workOrder.id}/documents`,
        {
          method: 'POST',
          body: formData
        }
      )

      const data = await response.json()

      if (data.success) {
        toast.success('Document uploaded successfully!')
        setShowUpload(false)
        setUploadData({ file: null, category: 'Upload Documents', description: '' })
        fetchDocuments()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Error uploading')
    }
    setUploading(false)
  }

  const handleDownload = async (docId, fileName) => {
    try {
      await downloadAuthenticatedApiUrl(
        `/api/workorders/${workOrder.id}/documents/${docId}/download`,
        fileName
      )
    } catch (error) {
      toast.error(error.message || 'Error downloading')
    }
  }

  const handleDelete = async (docId) => {
    if (!(await confirm({
      title: 'Delete Document?',
      message: 'Are you sure you want to delete this document?',
      danger: true,
      confirmText: 'Yes, delete'
    }))) return

    try {
      const response = await fetch(
        `/api/workorders/${workOrder.id}/documents/${docId}`,
        { method: 'DELETE' }
      )
      const data = await response.json()

      if (data.success) {
        toast.success('Document deleted successfully!')
        fetchDocuments()
      } else {
        toast.error(data.error || 'Something went wrong')
      }
    } catch (error) {
      toast.error(error.message || 'Error deleting')
    }
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(amount || 0)
  }

  const getStatusBadgeColor = (status) => {
    const colors = {
      'Draft': 'bg-gray-100 text-gray-800',
      'Invoice Raised': 'bg-blue-100 text-blue-800',
      'Partial Payment': 'bg-orange-100 text-orange-800',
      'Fully Paid': 'bg-green-100 text-green-800',
      'Cancelled': 'bg-red-100 text-red-800'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const getInvoicingStatusColor = (status) => {
    const colors = {
      'Not Invoiced': 'bg-gray-100 text-gray-800',
      'Ready To Invoice': 'bg-sky-100 text-sky-800',
      'Partially Invoiced': 'bg-orange-100 text-orange-800',
      'Sent Qty Fully Invoiced': 'bg-emerald-100 text-emerald-800',
      'Fully Invoiced': 'bg-green-100 text-green-800'
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const getCategoryColor = (category) => {
    const colors = {
      'Upload Documents': 'bg-blue-100 text-blue-800',
      'Original PO': 'bg-blue-100 text-blue-800',
      'Technical Drawing': 'bg-green-100 text-green-800',
      'Email': 'bg-purple-100 text-purple-800',
      'Specification': 'bg-orange-100 text-orange-800',
      'Reference Image': 'bg-pink-100 text-pink-800',
      'Other': 'bg-slate-100 text-slate-800'
    }
    return colors[category] || colors['Other']
  }

  const displayDocumentCategory = (category) => (
    category === 'Original PO' ? 'Upload Documents' : (category || 'Upload Documents')
  )

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white p-6">
          <DocumentPageHeader
            onBack={onClose}
            title={workOrder.wo_number}
            subtitle={workOrder.customer_name || 'Work Order Details'}
            badge={<Badge variant={workOrder.wo_status === 'Active' ? 'default' : 'secondary'}>{workOrder.wo_status}</Badge>}
            kicker="Customer Work Order"
            metrics={[
              { label: 'PO Date', value: formatDateDisplay(workOrder.customer_po_date) || '-' },
              { label: 'Delivery', value: formatDateDisplay(workOrder.delivery_date) || '-' },
              { label: 'Invoices', value: String(invoices.length) },
              { label: 'Grand Total', value: formatCurrency(workOrder.grand_total || workOrder.basic_amount || 0), valueClassName: 'text-emerald-700' }
            ]}
            actions={
              <>
                <Button
                  onClick={() => openAuthenticatedApiUrl(`/api/workorders/${workOrder.id}/pdf`)}
                  variant="outline"
                  className="bg-slate-700 border-slate-700 text-white hover:bg-slate-800 hover:border-slate-800 hover:text-white"
                >
                  <Download size={16} className="mr-2" /> Generate PDF
                </Button>
                <Button onClick={onEdit} variant="outline">Edit</Button>
              </>
            }
          />
        </div>

        {/* Tabs */}
        <div className="border-b border-slate-200 px-6">
          <div className="flex gap-4">
            <button
              className={`py-3 px-4 border-b-2 font-medium transition-colors ${
                activeTab === 'details'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setActiveTab('details')}
            >
              <FileText size={16} className="inline mr-2" />
              Details
            </button>
            <button
              className={`py-3 px-4 border-b-2 font-medium transition-colors ${
                activeTab === 'documents'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setActiveTab('documents')}
            >
              <Upload size={16} className="inline mr-2" />
              Documents ({documents.length})
            </button>
            <button
              className={`py-3 px-4 border-b-2 font-medium transition-colors ${
                activeTab === 'invoices'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => setActiveTab('invoices')}
            >
              <Receipt size={16} className="inline mr-2" />
              Invoices ({invoices.length})
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          
          {/* DETAILS TAB */}
          {activeTab === 'details' && (
            <>
              {/* Status Badge */}
              <div>
                <Badge variant={workOrder.wo_status === 'Active' ? 'default' : 'secondary'} className="text-sm">
                  {workOrder.wo_status}
                </Badge>
              </div>

              {/* Customer Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building size={20} />
                    Customer Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-600">Customer Name:</span>
                    <p className="font-semibold">{workOrder.customer_name}</p>
                  </div>
                  <div>
                    <span className="text-slate-600">Customer PO Number:</span>
                    <p className="font-mono">{workOrder.customer_po_number || '-'}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Financial Summary */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign size={20} />
                    Financial Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-slate-600">Basic Amount:</span>
                    <p className="font-semibold">{formatCurrency(workOrder.basic_amount)}</p>
                  </div>
                  <div>
                    <span className="text-slate-600">SGST:</span>
                    <p className="font-semibold">{formatCurrency(workOrder.total_sgst)}</p>
                  </div>
                  <div>
                    <span className="text-slate-600">CGST:</span>
                    <p className="font-semibold">{formatCurrency(workOrder.total_cgst)}</p>
                  </div>
                  <div>
                    <span className="text-slate-600">Grand Total:</span>
                    <p className="font-bold text-lg">{formatCurrency(workOrder.grand_total)}</p>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* DOCUMENTS TAB */}
          {activeTab === 'documents' && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Uploaded Documents</CardTitle>
                  <Button onClick={() => setShowUpload(!showUpload)} size="sm">
                    <Upload size={16} className="mr-2" />
                    Upload Document
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {showUpload && (
                  <div className="mb-6 p-4 border border-slate-200 rounded-lg space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Select File</label>
                      <Input type="file" onChange={handleFileSelect} />
                    </div>
                    <input type="hidden" value="Upload Documents" readOnly />
                    <div>
                      <label className="block text-sm font-medium mb-2">Description (Optional)</label>
                      <Input
                        value={uploadData.description}
                        onChange={(e) => setUploadData({ ...uploadData, description: e.target.value })}
                        placeholder="Brief description..."
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={handleUpload} disabled={uploading}>
                        {uploading ? 'Uploading...' : 'Upload'}
                      </Button>
                      <Button onClick={() => setShowUpload(false)} variant="outline">
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {documents.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">
                    <FileText className="mx-auto h-12 w-12 text-slate-400 mb-2" />
                    <p>No documents uploaded yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between p-3 border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <FileText size={16} className="text-slate-400" />
                            <span className="font-medium">{doc.file_name}</span>
                            <Badge className={getCategoryColor(doc.document_category)}>
                              {displayDocumentCategory(doc.document_category)}
                            </Badge>
                          </div>
                          {doc.description && (
                            <p className="text-sm text-slate-600 ml-6">{doc.description}</p>
                          )}
                          <p className="text-xs text-slate-500 ml-6 mt-1">
                            Uploaded by {doc.uploaded_by_name || 'Unknown'} on{' '}
                            {formatDateDisplay(doc.uploaded_at)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownload(doc.id, doc.file_name)}
                          >
                            <Download size={14} />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(doc.id)}
                          >
                            <Trash2 size={14} className="text-red-600" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* INVOICES TAB */}
          {activeTab === 'invoices' && (
            <>
              {/* Invoicing Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>Invoicing Status by Item</CardTitle>
                </CardHeader>
                <CardContent>
                  {invoicingSummary.length === 0 ? (
                    <p className="text-slate-500 text-center py-4">No items to invoice</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="p-2 text-left">Item Code</th>
                            <th className="p-2 text-right">Total Qty</th>
                            <th className="p-2 text-right">Invoiced</th>
                            <th className="p-2 text-right">Remaining</th>
                            <th className="p-2">Unit</th>
                            <th className="p-2 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invoicingSummary.map((item, idx) => (
                            <tr key={idx} className="border-b">
                              <td className="p-2 font-medium">{item.item_code}</td>
                              <td className="p-2 text-right">{parseFloat(item.total_qty).toFixed(2)}</td>
                              <td className="p-2 text-right">{parseFloat(item.invoiced_qty).toFixed(2)}</td>
                              <td className="p-2 text-right font-semibold">
                                {parseFloat(item.remaining_qty).toFixed(2)}
                              </td>
                              <td className="p-2 text-center">{item.unit}</td>
                              <td className="p-2 text-center">
                                <Badge className={getInvoicingStatusColor(item.status)}>
                                  {item.status}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Invoices List */}
              <Card>
                <CardHeader>
                  <CardTitle>Invoices Raised</CardTitle>
                </CardHeader>
                <CardContent>
                  {invoices.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Receipt className="mx-auto h-12 w-12 text-slate-400 mb-2" />
                      <p>No invoices raised yet for this work order</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {invoices.map((inv) => (
                        <div
                          key={inv.invoice_id}
                          className="flex items-center justify-between p-4 border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="font-mono font-bold text-blue-600">
                                {inv.invoice_number}
                              </span>
                              <Badge className={getStatusBadgeColor(inv.status)}>
                                {inv.status}
                              </Badge>
                            </div>
                            <div className="text-sm text-slate-600 space-y-1">
                              <div>
                                <strong>Date:</strong> {formatDateDisplay(inv.invoice_date)}
                              </div>
                              <div>
                                <strong>Amount:</strong> {formatCurrency(inv.grand_total)}
                              </div>
                              {inv.items && (
                                <div>
                                  <strong>Items:</strong> {inv.items.join(', ')}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                // Store current location for return
                                sessionStorage.setItem('invoiceViewReturnTo', window.location.hash.replace('#', ''))
                                
                                // Navigate to invoice view
                                window.location.hash = `invoices?view=${inv.invoice_id}`
                              }}
                            >
                              View Invoice
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                openAuthenticatedApiUrl(`/api/invoices/${inv.invoice_id}/pdf?t=${Date.now()}`)
                              }}
                            >
                              <Download size={14} className="mr-1" />
                              PDF
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
