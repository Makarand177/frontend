'use client'
import { useState } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { X, History, Pencil, Upload, FileCheck, AlertTriangle } from 'lucide-react'
import { openProtectedFile } from '@/lib/auth-url'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

export default function SupplierView({ supplier, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)
    const [showUploadModal, setShowUploadModal] = useState(false)
    const [uploading, setUploading] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const response = await fetch(
                `/api/suppliers/${supplier.id}/audit`
            )
            const data = await response.json()
            if (data.success) {
                setAuditTrail(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
        setLoadingAudit(false)
        setShowAuditModal(true)
    }

    const handleUdyamUpload = async (e) => {
        const file = e.target.files[0]
        if (!file) return

        setUploading(true)
        try {
            const formData = new FormData()
            formData.append('certificate', file)
            formData.append('company_id', '1')
            formData.append('updated_by', '1')

            const response = await fetch(
                `/api/suppliers/${supplier.id}/udyam-certificate`,
                {
                    method: 'POST',
                    body: formData
                }
            )

            const data = await response.json()
            if (data.success) {
                toast.success('Udyam certificate uploaded successfully!')
                setShowUploadModal(false)
                // Refresh supplier data
                window.location.reload()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            toast.error(error.message || 'Error uploading certificate')
        }
        setUploading(false)
    }

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const renderChanges = (oldValues, newValues, action) => {
        if (action === 'CREATE') {
            return <span className="text-green-600">Record created</span>
        }
        if (action === 'DEACTIVATE') {
            return <span className="text-red-600">Record deactivated</span>
        }

        const changes = []
        const oldObj = oldValues || {}
        const newObj = newValues || {}

        Object.keys(newObj).forEach(key => {
            if (['updated_at', 'created_at', 'id', 'company_id'].includes(key)) return

            if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
                changes.push({
                    field: key.replace(/_/g, ' '),
                    oldValue: oldObj[key] || '(empty)',
                    newValue: newObj[key] || '(empty)'
                })
            }
        })

        if (changes.length === 0) {
            return <span className="text-slate-400">No visible changes</span>
        }

        return (
            <div className="space-y-1">
                {changes.map((change, idx) => (
                    <div key={idx} className="text-sm">
                        <span className="font-medium capitalize">{change.field}:</span>
                        <span className="text-red-500 line-through ml-2">{String(change.oldValue)}</span>
                        <span className="text-green-600 ml-2">-&gt; {String(change.newValue)}</span>
                    </div>
                ))}
            </div>
        )
    }

    const DetailRow = ({ label, value }) => (
        <div className="flex justify-between py-2 border-b border-slate-100">
            <span className="text-slate-500">{label}</span>
            <span className="font-medium text-slate-900">{value || '-'}</span>
        </div>
    )

    return (
        <>
            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between p-0 pb-6">
                    <CardTitle className="text-2xl font-semibold">Supplier Details: {supplier.supplier_name}</CardTitle>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                            <History size={16} className="mr-2" />
                            Audit Trail
                        </Button>
                        <Button size="sm" onClick={() => onEdit(supplier)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                            <Pencil size={16} className="mr-2" />
                            Edit
                        </Button>
                        <Button size="sm" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                            Back
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {/* Identity Section */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Identity</h3>
                            <DetailRow label="Code" value={supplier.supplier_code} />
                            <DetailRow label="Name" value={supplier.supplier_name} />
                            <DetailRow label="Legal Name" value={supplier.legal_name} />
                            <DetailRow label="Material Supplied" value={supplier.material_supplied} />
                            <DetailRow label="Status" value={
                                <Badge variant={supplier.is_active ? 'default' : 'secondary'}>
                                    {supplier.is_active ? 'Active' : 'Inactive'}
                                </Badge>
                            } />
                        </div>

                        {/* Taxation Section */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Taxation</h3>
                            <DetailRow label="GSTIN" value={supplier.gstin} />
                            <DetailRow label="PAN" value={supplier.pan} />
                            <DetailRow label="State Code" value={supplier.state_code} />
                            <DetailRow label="TDS Section" value={supplier.tds_section} />
                        </div>

                        {/* MSME Compliance Section */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">MSME Compliance</h3>
                            <DetailRow label="MSME Registered" value={
                                supplier.msme_registered ? (
                                    <Badge variant="default" className="bg-green-600">Yes</Badge>
                                ) : (
                                    <Badge variant="secondary">No</Badge>
                                )
                            } />
                            {supplier.msme_registered && (
                                <>
                                    <DetailRow label="MSME Type" value={
                                        <Badge variant="outline">{supplier.msme_type || '-'}</Badge>
                                    } />
                                    <DetailRow label="Udyam Number" value={supplier.msme_number} />
                                </>
                            )}
                            <div className="mt-4">
                                {supplier.udyam_certificate_path ? (
                                    <div className="flex items-center gap-2 text-green-600">
                                        <FileCheck size={16} />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                openProtectedFile('suppliers', supplier.id, 'udyam').catch((error) => {
                                                    toast.error(`Unable to open Udyam certificate: ${error.message}`)
                                                })
                                            }}
                                            className="text-sm underline"
                                        >
                                            View Udyam Certificate
                                        </button>
                                    </div>
                                ) : supplier.msme_registered ? (
                                    <div className="flex items-center gap-2 text-amber-600 text-sm">
                                        <AlertTriangle size={16} />
                                        <span>Certificate not uploaded</span>
                                    </div>
                                ) : null}
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-2 w-full"
                                    onClick={() => setShowUploadModal(true)}
                                >
                                    <Upload size={14} className="mr-2" />
                                    {supplier.udyam_certificate_path ? 'Update' : 'Upload'} Udyam Certificate
                                </Button>
                            </div>
                        </div>

                        {/* Contact Section */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Contact</h3>
                            <DetailRow label="Contact Person" value={supplier.contact_person} />
                            <DetailRow label="Email" value={supplier.email} />
                            <DetailRow label="Phone" value={supplier.phone} />
                        </div>

                        {/* Address Section */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Address & Logistics</h3>
                            <DetailRow label="Address" value={supplier.address} />
                            <DetailRow label="City" value={supplier.city} />
                            <DetailRow label="State" value={supplier.state} />
                            <DetailRow label="Pincode" value={supplier.pincode} />
                            <DetailRow label="Lead Time (Days)" value={supplier.lead_time_days} />
                        </div>

                        {/* Finance Section */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Finance & Banking</h3>
                            <DetailRow label="Payment Terms" value={supplier.payment_terms} />
                            <DetailRow label="Credit Days" value={supplier.credit_days} />
                            <DetailRow label="Bank Name" value={supplier.bank_name} />
                            <DetailRow label="Account Number" value={supplier.account_number} />
                            <DetailRow label="IFSC Code" value={supplier.ifsc_code} />
                            <DetailRow label="Beneficiary Name" value={supplier.beneficiary_name} />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${supplier.supplier_name}`}
                auditTrail={auditTrail}
            />

            {/* Udyam Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">Upload Udyam Certificate</h2>
                            <Button variant="ghost" size="sm" onClick={() => setShowUploadModal(false)}>
                                <X size={16} />
                            </Button>
                        </div>
                        <p className="text-sm text-slate-600 mb-4">
                            Upload the MSME Udyam Registration Certificate (PDF, JPG, or PNG, max 5MB)
                        </p>
                        <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={handleUdyamUpload}
                            disabled={uploading}
                            className="w-full p-2 border rounded-lg"
                        />
                        {uploading && (
                            <div className="text-center py-4">
                                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                                <p className="text-slate-500 mt-2 text-sm">Uploading...</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    )
}
