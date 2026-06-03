'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'
import { formatDateTimeDisplay } from '@/lib/date-input'

function normalizeRecord(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null
    }
    return value
}

const NOISE_KEYS = new Set([
    'id',
    'company_id',
    'request_id',
    'rfq_id',
    'invoice_id',
    'payment_id',
    'po_id',
    'grn_id',
    'item_id',
    'created_at',
    'updated_at'
])

function prettifyKey(key) {
    return String(key || '')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .replace(/\bId\b/, 'ID')
}

function looksLikeIsoDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)
}

function formatScalar(value) {
    if (value === null || value === undefined || value === '') return '-'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    if (typeof value === 'number') return String(value)
    if (looksLikeIsoDate(value)) return formatDateTimeDisplay(value)
    return String(value)
}

function isStatusHistoryArray(value) {
    return Array.isArray(value)
        && value.length > 0
        && value.every((item) => item && typeof item === 'object'
            && !Array.isArray(item)
            && ('to_status' in item || 'from_status' in item || 'status' in item))
}

function StatusHistoryList({ rows, accentClass }) {
    return (
        <ol className="space-y-2">
            {rows.map((row, index) => {
                const fromStatus = row.from_status || null
                const toStatus = row.to_status || row.status || '-'
                const actor = row.changed_by_name || row.changed_by || 'System'
                const note = row.action_note || row.note || null
                return (
                    <li key={row.id || index} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            {fromStatus ? <span className="font-medium text-slate-500">{fromStatus}</span> : null}
                            {fromStatus ? <span className="text-slate-300">→</span> : null}
                            <span className={`font-semibold ${accentClass || 'text-slate-800'}`}>{toStatus}</span>
                            <span className="ml-auto text-slate-500">{formatDateTimeDisplay(row.changed_at)}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-500">
                            <span>by <span className="font-medium text-slate-700">{actor}</span></span>
                            {note ? <span className="text-slate-300">·</span> : null}
                            {note ? <span className="italic">{note}</span> : null}
                        </div>
                    </li>
                )
            })}
        </ol>
    )
}

function ObjectCard({ value, accentClass }) {
    const entries = Object.entries(value || {}).filter(([key]) => !NOISE_KEYS.has(key))
    if (entries.length === 0) {
        return <span className="text-xs text-slate-400">[empty]</span>
    }
    return (
        <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
            <dl className="space-y-1 text-xs">
                {entries.map(([key, raw]) => (
                    <div key={key} className="flex flex-wrap gap-2">
                        <dt className="min-w-[110px] font-medium text-slate-600">{prettifyKey(key)}</dt>
                        <dd className={`flex-1 break-words ${accentClass || 'text-slate-800'}`}>
                            {renderAuditValueInline(raw)}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

function renderAuditValueInline(value) {
    if (value === null || value === undefined || value === '') return <span className="text-slate-400">-</span>
    if (typeof value === 'object') {
        try {
            return <code className="text-[11px]">{JSON.stringify(value)}</code>
        } catch (_error) {
            return <code className="text-[11px]">[object]</code>
        }
    }
    return <span>{formatScalar(value)}</span>
}

function renderAuditValueNode(value, accentClass) {
    if (value === null || value === undefined || value === '') {
        return <span className={`text-sm ${accentClass || 'text-slate-400'}`}>-</span>
    }
    if (typeof value !== 'object') {
        return <span className={`text-sm ${accentClass || 'text-slate-700'}`}>{formatScalar(value)}</span>
    }
    if (isStatusHistoryArray(value)) {
        return <StatusHistoryList rows={value} accentClass={accentClass} />
    }
    if (Array.isArray(value)) {
        if (value.length === 0) {
            return <span className={`text-sm ${accentClass || 'text-slate-400'}`}>[empty]</span>
        }
        if (value.every((item) => item === null || typeof item !== 'object')) {
            return <span className={`text-sm ${accentClass || 'text-slate-700'}`}>{value.map((v) => v === null ? 'null' : String(v)).join(', ')}</span>
        }
        return (
            <div className="space-y-2">
                {value.map((item, idx) => <ObjectCard key={idx} value={item} accentClass={accentClass} />)}
            </div>
        )
    }
    return <ObjectCard value={value} accentClass={accentClass} />
}

function getChangedFields(oldValues, newValues) {
    const previous = normalizeRecord(oldValues)
    const next = normalizeRecord(newValues)

    if (!previous && !next) return []
    if (!previous && next) {
        return Object.keys(next).map((key) => ({
            key,
            oldValue: null,
            newValue: next[key]
        }))
    }

    const keys = new Set([
        ...Object.keys(previous || {}),
        ...Object.keys(next || {})
    ])

    return [...keys]
        .filter((key) => JSON.stringify(previous?.[key] ?? null) !== JSON.stringify(next?.[key] ?? null))
        .map((key) => ({
            key,
            oldValue: previous?.[key] ?? null,
            newValue: next?.[key] ?? null
        }))
}

function getActionTone(action) {
    const normalized = String(action || '').toUpperCase()
    if (['CREATE', 'CREATED'].includes(normalized)) return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    if (['CANCEL', 'CANCELLED', 'REJECT', 'REJECTED', 'DEACTIVATE'].includes(normalized)) return 'border-rose-200 bg-rose-50 text-rose-700'
    if (['FINALIZE', 'POST', 'POSTED', 'APPROVE', 'APPROVED', 'CLOSE', 'CLOSED'].includes(normalized)) return 'border-blue-200 bg-blue-50 text-blue-700'
    return 'border-slate-200 bg-slate-50 text-slate-700'
}

function isCreateAction(action) {
    return ['CREATE', 'CREATED'].includes(String(action || '').toUpperCase())
}

export default function AuditTrailDialog({ open, onOpenChange, title, auditTrail = [] }) {
    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[85vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">{title || 'Audit Trail'}</h2>
                        <p className="mt-1 text-sm text-slate-500">Each entry shows when the change happened, who changed it, and the before/after values.</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                        <X size={16} />
                    </Button>
                </div>

                <div className="max-h-[calc(85vh-88px)] overflow-y-auto px-6 py-5">
                    {auditTrail.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center text-sm text-slate-500">
                            No audit trail entries found.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {auditTrail.map((entry, index) => {
                                const changes = getChangedFields(entry.old_values, entry.new_values)
                                const createEntry = isCreateAction(entry.action)
                                return (
                                    <div key={`${entry.id || index}`} className="rounded-2xl border border-slate-200 bg-white">
                                        <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${createEntry ? '' : 'border-b border-slate-100'}`}>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant="outline" className={getActionTone(entry.action)}>
                                                    {entry.action || 'UPDATE'}
                                                </Badge>
                                                <span className="text-sm font-medium text-slate-900">{entry.changed_by_name || entry.changed_by || 'System'}</span>
                                            </div>
                                            <div className="text-sm text-slate-500">{formatDateTimeDisplay(entry.changed_at)}</div>
                                        </div>

                                        {!createEntry ? (
                                            <div className="space-y-3 px-5 py-4">
                                                {changes.length > 0 ? changes.map((change) => (
                                                    <div key={change.key} className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 md:grid-cols-[180px_1fr_1fr]">
                                                        <div className="text-sm font-semibold text-slate-700">{prettifyKey(change.key)}</div>
                                                        <div>
                                                            <div className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Before</div>
                                                            <div className="break-words">{renderAuditValueNode(change.oldValue, 'text-rose-700')}</div>
                                                        </div>
                                                        <div>
                                                            <div className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">After</div>
                                                            <div className="break-words">{renderAuditValueNode(change.newValue, 'text-emerald-700')}</div>
                                                        </div>
                                                    </div>
                                                )) : (
                                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-600">
                                                        No top-level field diff was detected for this entry.
                                                    </div>
                                                )}
                                            </div>
                                        ) : null}
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
