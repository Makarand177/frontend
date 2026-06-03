'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { History, Pencil } from 'lucide-react'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import CustomerForm from './CustomerForm'

export default function CustomerView({ customer, onClose, onEdit }) {
    const [auditTrail, setAuditTrail] = useState([])
    const [showAudit, setShowAudit] = useState(false)
    const [loadingAudit, setLoadingAudit] = useState(false)

    const fetchAuditTrail = async () => {
        setLoadingAudit(true)
        try {
            const res = await fetch(`/api/customers/${customer.id}/audit`)
            const data = await res.json()
            if (data.success) setAuditTrail(data.data || [])
        } catch (err) { console.error(err) }
        setLoadingAudit(false)
        setShowAudit(true)
    }

    const formatDate = (ds) => ds ? new Date(ds).toLocaleString('en-IN') : '-'

    const renderChanges = (oldV, newV, action) => {
        if (action === 'CREATE') return <p className="text-sm text-slate-500">Customer record created</p>
        if (!oldV || !newV) return null
        try {
            const o = typeof oldV === 'string' ? JSON.parse(oldV) : oldV
            const n = typeof newV === 'string' ? JSON.parse(newV) : newV
            const changed = Object.keys(n).filter(k => JSON.stringify(o[k]) !== JSON.stringify(n[k]) && k !== 'updated_at')
            if (changed.length === 0) return <p className="text-sm text-slate-500">No visible field changes</p>
            return (
                <div className="space-y-1">
                    {changed.map(k => (
                        <div key={k} className="text-sm grid grid-cols-3 gap-2">
                            <span className="text-slate-500 font-medium">{k}:</span>
                            <span className="text-red-500 line-through">{String(o[k] || '-')}</span>
                            <span className="text-green-600">{String(n[k] || '-')}</span>
                        </div>
                    ))}
                </div>
            )
        } catch { return null }
    }

    return (
        <div className="space-y-6">
            {/* Action bar */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <span className="text-sm text-slate-500 font-mono">{customer.customer_code}</span>
                <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={fetchAuditTrail} disabled={loadingAudit} className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900">
                        <History size={14} className="mr-1" /> {loadingAudit ? 'Loading...' : 'Audit Trail'}
                    </Button>
                    <Button size="sm" onClick={() => onEdit(customer)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Pencil size={14} className="mr-1" /> Edit
                    </Button>
                </div>
            </div>
            </div>

            {/* Re-use the form in view mode - all section cards, addresses, contacts */}
            <CustomerForm editingItem={customer} viewMode={true} onClose={onClose} />

            <AuditTrailDialog
                open={showAudit}
                onOpenChange={setShowAudit}
                title={`Audit Trail - ${customer.customer_name}`}
                auditTrail={auditTrail}
            />
        </div>
    )
}
