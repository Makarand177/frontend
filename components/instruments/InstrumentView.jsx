'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { X, History, Pencil, AlertTriangle, Shield, Ruler } from 'lucide-react'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

export default function InstrumentView({ instrument, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const response = await fetch(`/api/instruments/${instrument.id}/audit`)
            const data = await response.json()
            if (data.success) setAuditTrail(data.data || [])
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
        setLoadingAudit(false)
        setShowAuditModal(true)
    }

    const formatDate = (dateString) => {
        if (!dateString) return '-'
        return new Date(dateString).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    }

    const formatDateTime = (dateString) => {
        if (!dateString) return '-'
        return new Date(dateString).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    }

    const renderChanges = (oldValues, newValues, action) => {
        if (action === 'CREATE') return <span className="text-green-600">Record created</span>
        if (action === 'DEACTIVATE') return <span className="text-red-600">Record deactivated</span>
        if (action === 'SERVICE_COMPLETED') return <span className="text-green-600">Service completed on {formatDate(newValues?.last_service_date)}</span>
        if (action === 'CALIBRATION_UPDATED') return <span className="text-purple-600">Calibration Date updated via M/I Calibration Module (Cal# {newValues?.calibration_number || 'N/A'})</span>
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
                {changes.slice(0, 5).map((change, idx) => (
                    <div key={idx} className="text-sm">
                        <span className="font-medium capitalize">{change.field}:</span>
                        <span className="text-red-500 line-through ml-2">{String(change.oldValue)}</span>
                        <span className="text-green-600 ml-2">-&gt; {String(change.newValue)}</span>
                    </div>
                ))}
                {changes.length > 5 && <span className="text-slate-400 text-sm">...and {changes.length - 5} more changes</span>}
            </div>
        )
    }

    const getStatusColor = (status) => {
        switch (status) {
            case 'Active': return 'default'
            case 'Under Calibration': return 'outline'
            case 'Inactive': return 'secondary'
            case 'Condemned': return 'destructive'
            default: return 'default'
        }
    }

    const isCalibrationDue = instrument.next_calibration_due && new Date(instrument.next_calibration_due) <= new Date()
    const isWarrantyExpiring = instrument.warranty_expiry_date &&
        new Date(instrument.warranty_expiry_date) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) &&
        new Date(instrument.warranty_expiry_date) >= new Date()
    const isWarrantyExpired = instrument.warranty_expiry_date && new Date(instrument.warranty_expiry_date) < new Date()

    const DetailRow = ({ label, value }) => (
        <div className="flex justify-between gap-6 py-3">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className="text-right font-medium text-slate-900">{value || '-'}</span>
        </div>
    )

    return (
        <>
            <Card className="rounded-xl bg-white shadow-sm">
                <CardHeader className="flex flex-row items-start justify-between gap-6 px-6 pb-6 pt-8">
                    <CardTitle className="flex items-center gap-2 text-2xl font-semibold">
                        <Ruler size={20} />
                        Instrument: {instrument.instrument_name}
                    </CardTitle>
                    <div className="flex flex-wrap justify-end gap-3">
                        <Button variant="outline" size="sm" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:-translate-y-0.5 hover:bg-orange-200"><History size={16} className="mr-2" />Audit Trail</Button>
                        <Button size="sm" onClick={() => onEdit(instrument)} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
                        <Button size="sm" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6 px-6 pb-8 pt-2">
                    {/* Alerts */}
                    {(isCalibrationDue || isWarrantyExpiring || isWarrantyExpired) && (
                        <div className="space-y-6">
                            {isCalibrationDue && (
                                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-6 text-red-600">
                                    <AlertTriangle size={20} />
                                    <span className="font-medium">Calibration overdue. It was due on {formatDate(instrument.next_calibration_due)}.</span>
                                    <Button size="sm" variant="outline" className="ml-auto transition-all hover:-translate-y-0.5"
                                        onClick={() => { window.location.hash = `calibrations?new=true&equipment_type=Instrument&equipment_id=${instrument.id}` }}>
                                        Record Calibration
                                    </Button>
                                </div>
                            )}
                            {isWarrantyExpiring && (
                                <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-6 text-blue-600">
                                    <Shield size={20} />
                                    <span className="font-medium">Warranty expiring on {formatDate(instrument.warranty_expiry_date)}</span>
                                </div>
                            )}
                            {isWarrantyExpired && (
                                <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-6 text-slate-600">
                                    <Shield size={20} />
                                    <span>Warranty expired on {formatDate(instrument.warranty_expiry_date)}</span>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {/* Identity */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Identity</h3>
                            <DetailRow label="Code" value={instrument.instrument_code} />
                            <DetailRow label="Name" value={instrument.instrument_name} />
                            <DetailRow label="Category" value={instrument.category} />
                            <DetailRow label="Manufacturer" value={instrument.manufacturer} />
                            <DetailRow label="Model" value={instrument.model} />
                            <DetailRow label="Serial Number" value={instrument.serial_number} />
                            <DetailRow label="Location" value={instrument.location} />
                            <DetailRow label="Status" value={<Badge variant={getStatusColor(instrument.instrument_status)}>{instrument.instrument_status}</Badge>} />
                        </div>

                        {/* Technical Specs */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Technical specifications</h3>
                            <DetailRow label="Measurement Range" value={instrument.range_measurement} />
                            <DetailRow label="Least Count" value={instrument.least_count} />
                            <DetailRow label="Accuracy" value={instrument.accuracy} />
                            <DetailRow label="Purchase Year" value={instrument.purchase_year} />
                            <DetailRow label="Purchase Cost" value={instrument.purchase_cost ? `Rs. ${parseFloat(instrument.purchase_cost).toLocaleString()}` : null} />
                            <DetailRow label="Installation Date" value={formatDate(instrument.installation_date)} />
                            <DetailRow label="Warranty Expiry" value={
                                <span className={isWarrantyExpired ? 'text-red-600' : isWarrantyExpiring ? 'font-medium text-blue-600' : ''}>
                                    {formatDate(instrument.warranty_expiry_date)}
                                </span>
                            } />
                        </div>

                        {/* Calibration */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Calibration</h3>
                            <DetailRow label="Last Calibration" value={formatDate(instrument.last_calibration_date)} />
                            <DetailRow label="Calibration Interval" value={instrument.calibration_interval_days ? `${instrument.calibration_interval_days} days` : null} />
                            <DetailRow label="Next Calibration Due" value={
                                <span className={isCalibrationDue ? 'font-medium text-red-600' : ''}>
                                    {formatDate(instrument.next_calibration_due)}
                                </span>
                            } />
                            <DetailRow label="Calibration Agency" value={instrument.calibration_agency} />
                            <div className="mt-6">
                                <Button size="sm" variant="outline" className="transition-all hover:-translate-y-0.5"
                                    onClick={() => { window.location.hash = `calibrations?new=true&equipment_type=Instrument&equipment_id=${instrument.id}` }}>
                                    <Ruler size={14} className="mr-2" />Record Calibration
                                </Button>
                            </div>
                        </div>

                        {/* Record Info */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Record info</h3>
                            <DetailRow label="Record Status" value={<Badge variant={instrument.is_active ? 'default' : 'secondary'}>{instrument.is_active ? 'Active' : 'Inactive'}</Badge>} />
                            <DetailRow label="Notes" value={instrument.notes} />
                            <DetailRow label="Created" value={formatDateTime(instrument.created_at)} />
                            <DetailRow label="Updated" value={formatDateTime(instrument.updated_at)} />
                        </div>
                    </div>
                    <div className="flex flex-wrap justify-start gap-3 pt-6">
                        <Button onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
                        <Button onClick={() => onEdit(instrument)} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
                    </div>
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${instrument.instrument_name}`}
                auditTrail={auditTrail}
            />
        </>
    )
}
