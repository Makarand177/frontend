'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { X, History, Pencil, AlertTriangle, Wrench, Clock, Shield, Calendar, Gauge } from 'lucide-react'
import { formatDateLabel, isDateBeforeToday, isDateOnOrBeforeToday, isDateWithinNextDays } from './dateUtils'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

export default function MachineView({ machine, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)
    const [updatingStatus, setUpdatingStatus] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const response = await fetch(`/api/machines/${machine.id}/audit`)
            const data = await response.json()
            if (data.success) setAuditTrail(data.data || [])
        } catch (error) {
            console.error('Error fetching audit trail:', error)
        }
        setLoadingAudit(false)
        setShowAuditModal(true)
    }

    const handleStatusChange = async (newStatus) => {
        setUpdatingStatus(true)
        try {
            const response = await fetch(`/api/machines/${machine.id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus,  })
            })
            const data = await response.json()
            if (data.success) {
                toast.success(`Machine status updated to ${newStatus}`)
                window.location.reload()
            } else {
                toast.error(data.error)
            }
        } catch (error) {
            toast.error(error.message)
        }
        setUpdatingStatus(false)
    }

    const formatDate = (dateString) => {
        return formatDateLabel(dateString)
    }

    const formatDateTime = (dateString) => new Date(dateString).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

    const renderChanges = (oldValues, newValues, action) => {
        if (action === 'CREATE') return <span className="text-green-600">Record created</span>
        if (action === 'DEACTIVATE') return <span className="text-red-600">Record deactivated</span>
        if (action === 'STATUS_CHANGE') return <span className="text-blue-600">Status changed: {oldValues?.machine_status} -&gt; {newValues?.machine_status}</span>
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
            case 'Available': return 'default'
            case 'In-Production': return 'secondary'
            case 'Under Maintenance': return 'outline'
            case 'Breakdown': return 'destructive'
            default: return 'default'
        }
    }

    const isServiceDue = isDateOnOrBeforeToday(machine.next_service_due)
    const isCalibrationDue = isDateOnOrBeforeToday(machine.next_calibration_due)
    const isWarrantyExpiring = isDateWithinNextDays(machine.warranty_expiry_date, 30)
    const isWarrantyExpired = isDateBeforeToday(machine.warranty_expiry_date)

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
                    <div>
                        <p className="text-sm text-muted-foreground">Machine record</p>
                        <CardTitle className="text-2xl font-semibold">Machine: {machine.machine_name}</CardTitle>
                    </div>
                    <div className="flex flex-wrap justify-end gap-3">
                        <Button variant="outline" size="sm" onClick={fetchAuditTrail} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:-translate-y-0.5 hover:bg-orange-200"><History size={16} className="mr-2" />Audit Trail</Button>
                        <Button size="sm" onClick={() => onEdit(machine)} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
                        <Button size="sm" onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6 px-6 pb-8 pt-2">
                    {/* Alerts Section */}
                    {(isServiceDue || isWarrantyExpiring || isWarrantyExpired || machine.machine_status === 'Breakdown' || isCalibrationDue) && (
                        <div className="space-y-6">
                            {machine.machine_status === 'Breakdown' && (
                                <div className="flex items-center gap-3 rounded-xl bg-red-50 p-6 text-red-600">
                                    <AlertTriangle size={20} />
                                    <span className="font-medium">Machine is currently in breakdown status. Production is stopped.</span>
                                </div>
                            )}
                            {isServiceDue && (
                                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-6 text-red-600">
                                    <Wrench size={20} />
                                    <span className="font-medium">Service overdue. It was due on {formatDate(machine.next_service_due)}.</span>
                                    <Button size="sm" variant="outline" className="ml-auto transition-all hover:-translate-y-0.5" onClick={() => { window.location.hash = `machine-service?new=true&machine_id=${machine.id}` }}>Record Service</Button>
                                </div>
                            )}
                            {isCalibrationDue && (
                                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-6 text-red-600">
                                    <Gauge size={20} />
                                    <span className="font-medium">Calibration overdue. It was due on {formatDate(machine.next_calibration_due)}.</span>
                                    <Button size="sm" variant="outline" className="ml-auto transition-all hover:-translate-y-0.5" 
                                        onClick={() => { window.location.hash = `calibrations?new=true&equipment_type=Machine&equipment_id=${machine.id}` }}>
                                        Record Calibration
                                    </Button>
                                </div>
                            )}
                            {isWarrantyExpiring && (
                                <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-6 text-blue-600">
                                    <Shield size={20} />
                                    <span className="font-medium">Warranty expires on {formatDate(machine.warranty_expiry_date)}.</span>
                                </div>
                            )}
                            {isWarrantyExpired && (
                                <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-6 text-slate-600">
                                    <Shield size={20} />
                                    <span>Warranty expired on {formatDate(machine.warranty_expiry_date)}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Quick Status Buttons */}
                    <div className="rounded-xl bg-gray-50 p-6">
                        <h4 className="text-lg font-medium text-slate-900">Quick status change</h4>
                        <p className="mt-1 text-sm text-muted-foreground">Update the machine availability without opening the edit form.</p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <Button
                                size="sm"
                                variant={machine.machine_status === 'Available' ? 'default' : 'outline'}
                                onClick={() => handleStatusChange('Available')}
                                disabled={updatingStatus || machine.machine_status === 'Available'}
                            >
                                Available
                            </Button>
                            <Button
                                size="sm"
                                variant={machine.machine_status === 'In-Production' ? 'default' : 'outline'}
                                onClick={() => handleStatusChange('In-Production')}
                                disabled={updatingStatus || machine.machine_status === 'In-Production'}
                            >
                                In-Production
                            </Button>
                            <Button
                                size="sm"
                                variant={machine.machine_status === 'Under Maintenance' ? 'default' : 'outline'}
                                onClick={() => handleStatusChange('Under Maintenance')}
                                disabled={updatingStatus || machine.machine_status === 'Under Maintenance'}
                            >
                                Under Maintenance
                            </Button>
                            <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleStatusChange('Breakdown')}
                                disabled={updatingStatus || machine.machine_status === 'Breakdown'}
                            >
                                BREAKDOWN
                            </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {/* Identity */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Identity</h3>
                            <DetailRow label="Code" value={machine.machine_code} />
                            <DetailRow label="Name" value={machine.machine_name} />
                            <DetailRow label="Category" value={machine.category} />
                            <DetailRow label="Manufacturer" value={machine.manufacturer} />
                            <DetailRow label="Model" value={machine.model} />
                            <DetailRow label="Serial Number" value={machine.serial_number} />
                            <DetailRow label="Location" value={machine.location} />
                            <DetailRow label="Status" value={<Badge variant={getStatusColor(machine.machine_status)}>{machine.machine_status}</Badge>} />
                        </div>

                        {/* Costing */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">SME costing</h3>
                            <DetailRow label="Operating Cost/Hour" value={machine.operating_cost_per_hour ? `Rs. ${parseFloat(machine.operating_cost_per_hour).toLocaleString()}` : '-'} />
                            <DetailRow label="Power Rating" value={machine.power_rating} />
                            <DetailRow label="Power (kW)" value={machine.power_rating_kw} />
                            <DetailRow label="Total Running Hours" value={machine.total_running_hours ? `${parseFloat(machine.total_running_hours).toLocaleString()} hrs` : '-'} />
                            <DetailRow label="Purchase Cost" value={machine.purchase_cost ? `Rs. ${parseFloat(machine.purchase_cost).toLocaleString()}` : '-'} />
                            <DetailRow label="Purchase Year" value={machine.purchase_year} />
                        </div>

                        {/* Capacity */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Technical capacity</h3>
                            <DetailRow label="Max Capacity" value={machine.max_capacity} />
                            <DetailRow label="Installation Date" value={formatDate(machine.installation_date)} />
                            <DetailRow label="Warranty Expiry" value={
                                <span className={isWarrantyExpired ? 'text-red-600' : isWarrantyExpiring ? 'font-medium text-blue-600' : ''}>
                                    {formatDate(machine.warranty_expiry_date)}
                                </span>
                            } />
                        </div>

                        {/* Maintenance */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Maintenance</h3>
                            <DetailRow label="Last Service" value={formatDate(machine.last_service_date)} />
                            <DetailRow label="Service Interval" value={machine.service_interval_days ? `${machine.service_interval_days} days` : machine.service_interval_hours ? `${machine.service_interval_hours} hours` : '-'} />
                            <DetailRow label="Next Service Due" value={
                                <span className={isServiceDue ? 'font-medium text-red-600' : ''}>
                                    {formatDate(machine.next_service_due)}
                                </span>
                            } />
                            <div className="mt-6">
                                <Button size="sm" variant="outline" className="transition-all hover:-translate-y-0.5" onClick={() => { window.location.hash = `machine-service?new=true&machine_id=${machine.id}` }}>
                                    <Wrench size={14} className="mr-2" />Record Service
                                </Button>
                            </div>
                        </div>

                        {/* Calibration */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Calibration</h3>
                            <DetailRow label="Last Calibration" value={formatDate(machine.last_calibration_date)} />
                            <DetailRow label="Next Calibration Due" value={
                                <span className={isCalibrationDue ? 'font-medium text-red-600' : ''}>
                                    {formatDate(machine.next_calibration_due)}
                                </span>
                            } />
                            <div className="mt-6">
                                <Button size="sm" variant="outline" className="transition-all hover:-translate-y-0.5"
                                    onClick={() => { window.location.hash = `calibrations?new=true&equipment_type=Machine&equipment_id=${machine.id}` }}>
                                    <Gauge size={14} className="mr-2" />Record Calibration
                                </Button>
                            </div>
                        </div>

                        {/* AMC */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">AMC</h3>
                            <DetailRow label="AMC Vendor" value={machine.amc_vendor_name} />
                            <DetailRow label="AMC Expiry" value={formatDate(machine.amc_expiry_date)} />
                            <DetailRow label="AMC Details" value={machine.amc_details} />
                        </div>

                        {/* Record Info */}
                        <div className="rounded-xl bg-gray-50 p-6">
                            <h3 className="text-lg font-medium text-slate-900">Record info</h3>
                            <DetailRow label="Record Status" value={<Badge variant={machine.is_active ? 'default' : 'secondary'}>{machine.is_active ? 'Active' : 'Inactive'}</Badge>} />
                            <DetailRow label="Created" value={formatDateTime(machine.created_at)} />
                            <DetailRow label="Updated" value={formatDateTime(machine.updated_at)} />
                        </div>
                    </div>
                    <div className="flex flex-wrap justify-start gap-3 pt-6">
                        <Button onClick={onClose} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800">Back</Button>
                        <Button onClick={() => onEdit(machine)} className="bg-slate-900 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800"><Pencil size={16} className="mr-2" />Edit</Button>
                    </div>
                </CardContent>
            </Card>

            <AuditTrailDialog
                open={showAuditModal}
                onOpenChange={setShowAuditModal}
                title={`Audit Trail - ${machine.machine_name}`}
                auditTrail={auditTrail}
            />

        </>
    )
}

