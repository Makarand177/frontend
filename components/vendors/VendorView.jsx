'use client'
import { useState } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { X, History, Pencil, Upload, FileCheck, AlertTriangle, Wrench } from 'lucide-react'
import { openProtectedFile } from '@/lib/auth-url'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

export default function VendorView({ vendor, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)
    const [showUploadModal, setShowUploadModal] = useState(false)
    const [uploading, setUploading] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const response = await fetch(`/api/vendors/${vendor.id}/audit`)
            const data = await response.json()
            if (data.success) setAuditTrail(data.data || [])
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
            const response = await fetch(`/api/vendors/${vendor.id}/udyam-certificate`, { method: 'POST', body: formData })
            const data = await response.json()
            if (data.success) {
                toast.success('Udyam certificate uploaded!')
                setShowUploadModal(false)
                window.location.reload()
            } else toast.error(data.error || 'Something went wrong')
        } catch (error) { toast.error(error.message || 'Something went wrong') }
        setUploading(false)
    }

    const formatDate = (dateString) => new Date(dateString).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

    const renderChanges = (oldValues, newValues, action) => {
        if (action === 'CREATE') return <span className="text-green-600">Record created</span>
        if (action === 'DEACTIVATE') return <span className="text-red-600">Record deactivated</span>
        const changes = []
        const oldObj = oldValues || {}, newObj = newValues || {}
        Object.keys(newObj).forEach(key => {
            if (['updated_at', 'created_at', 'id', 'company_id'].includes(key)) return
            if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
                changes.push({ field: key.replace(/_/g, ' '), oldValue: oldObj[key] || '(empty)', newValue: newObj[key] || '(empty)' })
            }
        })
        if (changes.length === 0) return <span className="text-slate-400">No visible changes</span>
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
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Vendor Details: {vendor.vendor_name}</CardTitle>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"><History size={16} className="mr-2" />Audit Trail</Button>
                        <Button size="sm" onClick={() => onEdit(vendor)} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
                        <Button size="sm" onClick={onClose} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><X size={16} /></Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {/* Identity */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Identity</h3>
                            <DetailRow label="Code" value={vendor.vendor_code} />
                            <DetailRow label="Name" value={vendor.vendor_name} />
                            <DetailRow label="Legal Name" value={vendor.legal_name} />
                            <DetailRow label="Service Type" value={vendor.service_type} />
                            <DetailRow label="Service Category" value={vendor.service_category} />
                            <DetailRow label="Status" value={<Badge variant={vendor.is_active ? 'default' : 'secondary'}>{vendor.is_active ? 'Active' : 'Inactive'}</Badge>} />
                        </div>

                        {/* Taxation */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Taxation & GST</h3>
                            <DetailRow label="GSTIN" value={vendor.gstin} />
                            <DetailRow label="PAN" value={vendor.pan} />
                            <DetailRow label="State Code" value={vendor.state_code} />
                            <DetailRow label="Registration Type" value={<Badge variant={vendor.registration_type === 'Unregistered' ? 'destructive' : 'outline'}>{vendor.registration_type || 'Registered'}</Badge>} />
                            <DetailRow label="TDS Section" value={vendor.tds_section} />
                            <DetailRow label="Default SAC Code" value={vendor.default_sac_code || '9988'} />
                        </div>

                        {/* MSME Compliance */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">MSME Compliance</h3>
                            <DetailRow label="MSME Registered" value={vendor.msme_registered ? <Badge className="bg-green-600">Yes</Badge> : <Badge variant="secondary">No</Badge>} />
                            {vendor.msme_registered && (
                                <>
                                    <DetailRow label="MSME Type" value={<Badge variant="outline">{vendor.msme_type || '-'}</Badge>} />
                                    <DetailRow label="Udyam Number" value={vendor.msme_number} />
                                </>
                            )}
                            <div className="mt-4">
                                {vendor.udyam_certificate_path ? (
                                    <div className="flex items-center gap-2 text-green-600">
                                        <FileCheck size={16} />
                                        <button type="button" onClick={() => openProtectedFile('vendors', vendor.id, 'udyam').catch((error) => toast.error(`Unable to open Udyam certificate: ${error.message}`))} className="text-sm underline">View Udyam Certificate</button>
                                    </div>
                                ) : vendor.msme_registered && (
                                    <div className="flex items-center gap-2 text-amber-600 text-sm"><AlertTriangle size={16} /><span>Certificate not uploaded</span></div>
                                )}
                                <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => setShowUploadModal(true)}>
                                    <Upload size={14} className="mr-2" />{vendor.udyam_certificate_path ? 'Update' : 'Upload'} Udyam Certificate
                                </Button>
                            </div>
                        </div>

                        {/* Operations */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Operations</h3>
                            <DetailRow label="Capabilities" value={vendor.capabilities} />
                            <DetailRow label="Process Lead Time" value={vendor.process_lead_time_days ? `${vendor.process_lead_time_days} days` : '-'} />
                            <DetailRow label="Machine Specs" value={vendor.machine_specs} />
                            <DetailRow label="Scrap Policy" value={<Badge variant="outline">{vendor.scrap_policy === 'VENDOR_KEEPS' ? 'Vendor Keeps Scrap' : 'Return Scrap'}</Badge>} />
                        </div>

                        {/* Contact */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Contact & Address</h3>
                            <DetailRow label="Contact Person" value={vendor.contact_person} />
                            <DetailRow label="Email" value={vendor.email} />
                            <DetailRow label="Phone" value={vendor.phone} />
                            <DetailRow label="Address" value={vendor.address} />
                            <DetailRow label="City" value={vendor.city} />
                            <DetailRow label="Pincode" value={vendor.pincode} />
                            <DetailRow label="Distance" value={vendor.distance_km ? `${vendor.distance_km} km` : '-'} />
                        </div>

                        {/* Finance */}
                        <div>
                            <h3 className="font-semibold text-slate-700 mb-3 border-b pb-2">Finance</h3>
                            <DetailRow label="Payment Terms" value={vendor.payment_terms} />
                            <DetailRow label="Credit Days" value={vendor.credit_days} />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${vendor.vendor_name}`}
                auditTrail={auditTrail}
            />

            {/* Udyam Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold">Upload Udyam Certificate</h2>
                            <Button variant="ghost" size="sm" onClick={() => setShowUploadModal(false)}><X size={16} /></Button>
                        </div>
                        <p className="text-sm text-slate-600 mb-4">Upload the MSME Udyam Registration Certificate (PDF, JPG, PNG, max 5MB)</p>
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleUdyamUpload} disabled={uploading} className="w-full p-2 border rounded-lg" />
                        {uploading && <div className="text-center py-4"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div></div>}
                    </div>
                </div>
            )}
        </>
    )
}
