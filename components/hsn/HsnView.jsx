'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Pencil, History, X } from 'lucide-react'

export default function HsnView({ hsn, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditModal, setShowAuditModal] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const response = await fetch(`/api/hsn/${hsn.id}/audit`)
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

        const changes = []
        const oldObj = oldValues || {}
        const newObj = newValues || {}

        Object.keys(newObj).forEach(key => {
            if (['updated_at', 'created_at', 'id'].includes(key)) return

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

    if (!hsn) return null

    return (
        <>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={onClose}>
                            <ArrowLeft size={16} />
                        </Button>
                        <CardTitle className="flex items-center gap-3">
                            <span className="font-mono text-xl">{hsn.hsn_code}</span>
                            <Badge className={hsn.is_service ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}>
                                {hsn.is_service ? 'SAC (Service)' : 'HSN (Goods)'}
                            </Badge>
                        </CardTitle>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchAuditTrail}
                            className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                        >
                            <History size={16} className="mr-2" />
                            Audit Trail
                        </Button>
                        <Button onClick={onEdit} size="sm">
                            <Pencil size={16} className="mr-2" />
                            Edit
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Main Details */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="p-4 bg-slate-50 rounded-lg">
                            <p className="text-sm text-slate-500">HSN/SAC Code</p>
                            <p className="text-lg font-mono font-bold text-blue-600">{hsn.hsn_code}</p>
                        </div>
                        <div className="p-4 bg-green-50 rounded-lg">
                            <p className="text-sm text-slate-500">GST Rate</p>
                            <p className="text-lg font-bold text-green-700">{hsn.gst_rate}%</p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-lg">
                            <p className="text-sm text-slate-500">Chapter</p>
                            <p className="text-lg font-medium">{hsn.chapter || '-'}</p>
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <h3 className="text-sm font-medium text-slate-500 mb-2">Description</h3>
                        <p className="p-4 bg-slate-50 rounded-lg text-slate-700">
                            {hsn.description || 'No description provided'}
                        </p>
                    </div>

                    {/* Tax Breakdown */}
                    <div>
                        <h3 className="text-sm font-medium text-slate-500 mb-2">Tax Breakdown (Intra-State)</h3>
                        <div className="grid grid-cols-3 gap-4">
                            <div className="p-3 bg-blue-50 rounded-lg text-center">
                                <p className="text-xs text-slate-500">CGST</p>
                                <p className="text-lg font-bold text-blue-700">{(hsn.gst_rate / 2).toFixed(2)}%</p>
                            </div>
                            <div className="p-3 bg-blue-50 rounded-lg text-center">
                                <p className="text-xs text-slate-500">SGST</p>
                                <p className="text-lg font-bold text-blue-700">{(hsn.gst_rate / 2).toFixed(2)}%</p>
                            </div>
                            <div className="p-3 bg-green-50 rounded-lg text-center">
                                <p className="text-xs text-slate-500">Total GST</p>
                                <p className="text-lg font-bold text-green-700">{hsn.gst_rate}%</p>
                            </div>
                        </div>
                    </div>

                    {/* Metadata */}
                    <div className="pt-4 border-t text-sm text-slate-500">
                        <p>Created: {new Date(hsn.created_at || Date.now()).toLocaleDateString()}</p>
                    </div>
                </CardContent>
            </Card>

            {/* Audit Trail Modal */}
            {showAuditModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[80vh] overflow-hidden">
                        <div className="flex items-center justify-between px-6 py-4 border-b">
                            <h2 className="text-lg font-semibold">Audit Trail - {hsn.hsn_code}</h2>
                            <Button variant="ghost" size="sm" onClick={() => setShowAuditModal(false)}>
                                <X size={16} />
                            </Button>
                        </div>
                        <div className="p-6 overflow-y-auto max-h-[60vh]">
                            {loadingAudit ? (
                                <div className="text-center py-8">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                                    <p className="text-slate-500 mt-4">Loading audit trail...</p>
                                </div>
                            ) : auditTrail.length > 0 ? (
                                <div className="space-y-4">
                                    {auditTrail.map((entry, idx) => (
                                        <div key={idx} className="border rounded-lg p-4 bg-slate-50">
                                            <div className="flex items-center justify-between mb-2">
                                                <Badge variant={
                                                    entry.action === 'CREATE' ? 'default' :
                                                        entry.action === 'UPDATE' ? 'outline' :
                                                            'secondary'
                                                }>
                                                    {entry.action}
                                                </Badge>
                                                <span className="text-sm text-slate-500">
                                                    {formatDate(entry.changed_at)} by User #{entry.changed_by}
                                                </span>
                                            </div>
                                            {renderChanges(entry.old_values, entry.new_values, entry.action)}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8 text-slate-500">
                                    No audit trail entries found for this HSN code.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}
