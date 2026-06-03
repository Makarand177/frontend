'use client'

import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Download, History, Plus, Trash2, X } from 'lucide-react'
import { formatDateDisplay } from '@/lib/date-input'
import { openAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatSmartQuantity } from '@/lib/format-number'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'

const roundQty = (value) => {
    const parsed = parseFloat(value || 0)
    return Number.isFinite(parsed) ? Math.round(parsed * 1000) / 1000 : 0
}
const normalizeDateInputValue = (value) => {
    if (!value) return ''
    const rawValue = String(value)
    const isoMatch = rawValue.match(/^(\d{4}-\d{2}-\d{2})/)
    return isoMatch ? isoMatch[1] : ''
}
const formatQty = (value) => formatSmartQuantity(roundQty(value))
const emptyCheck = (sortOrder = 1) => ({ id: null, sort_order: sortOrder, dimension_name: '', spec_dimension: '', tolerance_value: '', actual_dimension: '', actual_tolerance_value: '', failed_qty: '', result: 'Pass' })
const deriveCheckResult = (check) => roundQty(check?.failed_qty) > 0.001 ? 'Fail' : 'Pass'

async function parseJsonResponse(response) {
    const text = await response.text()
    try {
        return text ? JSON.parse(text) : {}
    } catch (_error) {
        throw new Error(text || 'Unexpected server response.')
    }
}

function getRejectedClamp(checks = [], inspectedQty = 0) {
    const inspected = roundQty(inspectedQty)
    const failedQtys = (checks || []).map((check) => roundQty(check.failed_qty)).filter((qty) => qty > 0.001)
    const autoRejectedQty = roundQty(failedQtys.reduce((sum, qty) => sum + qty, 0))
    const minRejectedQty = failedQtys.length ? Math.min(inspected, Math.max(...failedQtys)) : 0
    const maxRejectedQty = Math.min(inspected, autoRejectedQty)
    return { auto_rejected_qty: autoRejectedQty, min_rejected_qty: roundQty(minRejectedQty), max_rejected_qty: roundQty(maxRejectedQty) }
}

function deriveItemResult(item) {
    const documentQty = roundQty(item.document_qty)
    const inspected = roundQty(item.inspected_qty)
    const accepted = roundQty(item.accepted_qty)
    const rejected = roundQty(item.rejected_qty)
    if (inspected <= 0.001) return 'Pending'
    if (documentQty > 0.001 && inspected < documentQty - 0.001) return 'Incomplete'
    if (rejected <= 0.001) return 'Pass'
    if (accepted <= 0.001) return 'Fail'
    return 'Partially Passed'
}

function deriveOverallResult(items = []) {
    const materialized = items.filter((item) => roundQty(item.inspected_qty) > 0.001)
    if (!materialized.length) return 'Pending'
    const results = new Set(materialized.map(deriveItemResult))
    if (results.has('Incomplete')) return 'Incomplete'
    return results.size === 1 ? [...results][0] : 'Partially Passed'
}

function materializeItem(item) {
    const documentQty = roundQty(item.document_qty)
    const inspectedQty = Math.max(0, Math.min(documentQty, roundQty(item.inspected_qty ?? documentQty)))
    const checks = (Array.isArray(item.checks) && item.checks.length ? item.checks : [emptyCheck(1)])
        .map((check, index) => ({
            id: check?.id ?? null,
            sort_order: index + 1,
            dimension_name: String(check?.dimension_name || ''),
            spec_dimension: String(check?.spec_dimension || ''),
            tolerance_value: check?.tolerance_value ?? '',
            actual_dimension: String(check?.actual_dimension || ''),
            actual_tolerance_value: check?.actual_tolerance_value ?? '',
            failed_qty: Math.max(0, Math.min(inspectedQty, roundQty(check?.failed_qty))),
            result: deriveCheckResult(check)
        }))
    const clamp = getRejectedClamp(checks, inspectedQty)
    let rejectedQty = roundQty(item.rejected_qty ?? clamp.auto_rejected_qty)
    rejectedQty = clamp.max_rejected_qty <= 0.001 ? 0 : Math.max(clamp.min_rejected_qty, Math.min(clamp.max_rejected_qty, rejectedQty))
    const acceptedQty = Math.max(0, roundQty(inspectedQty - rejectedQty))
    const nextItem = { ...item, document_qty: documentQty, inspected_qty: inspectedQty, accepted_qty: acceptedQty, rejected_qty: rejectedQty, auto_rejected_qty: clamp.auto_rejected_qty, min_rejected_qty: clamp.min_rejected_qty, max_rejected_qty: clamp.max_rejected_qty, checks }
    return { ...nextItem, result: deriveItemResult(nextItem) }
}

function normalizeInspectionForm(inspection) {
    if (!inspection) return null
    const items = (inspection.items || []).map(materializeItem)
    return { ...inspection, inspection_date: normalizeDateInputValue(inspection.inspection_date), items, overall_result: deriveOverallResult(items) }
}

function getStatusBadgeClass(status) {
    return { Draft: 'bg-yellow-100 text-yellow-800', Posted: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800' }[status] || 'bg-slate-100 text-slate-700'
}

function PrefixNumberInput({ value, onChange, disabled = false }) {
    return (
        <div className={`flex items-center overflow-hidden rounded-md border border-slate-300 ${disabled ? 'bg-slate-100' : 'bg-white'}`}>
            <span className="select-none border-r border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-500">±</span>
            <Input type="number" min="0" step="0.001" value={value} onChange={onChange} disabled={disabled} className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0" />
        </div>
    )
}

export default function MaterialInspectionDialog({ open, onOpenChange, sourceModule, sourceId, title = 'Inspection Report', onSaved }) {
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [bundle, setBundle] = useState(null)
    const [form, setForm] = useState(null)
    const [error, setError] = useState('')
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)
    const [loadingAuditTrail, setLoadingAuditTrail] = useState(false)

    const sourcePosted = bundle?.source?.source_status === 'Posted'
    const formLocked = form?.status === 'Posted' || sourcePosted
    const totalRejected = useMemo(() => roundQty((form?.items || []).reduce((sum, item) => sum + roundQty(item.rejected_qty), 0)), [form])

    useEffect(() => {
        if (!open || !sourceModule || !sourceId) return
        let cancelled = false
        const loadBundle = async () => {
            setLoading(true)
            setError('')
            try {
                const response = await fetch(`/api/material-inspections/source?source_module=${encodeURIComponent(sourceModule)}&source_id=${encodeURIComponent(sourceId)}`)
                const data = await parseJsonResponse(response)
                if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load inspection.')
                if (!cancelled) {
                    setBundle(data.data)
                    setForm(normalizeInspectionForm(data.data?.inspection || null))
                }
            } catch (loadError) {
                if (!cancelled) setError(loadError.message || 'Failed to load inspection.')
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        loadBundle()
        return () => { cancelled = true }
    }, [open, sourceModule, sourceId])

    const updateItems = (updater) => {
        setForm((current) => {
            if (!current) return current
            const items = updater([...(current.items || [])]).map(materializeItem)
            return { ...current, items, overall_result: deriveOverallResult(items) }
        })
    }

    const updateItemField = (itemIndex, field, value) => updateItems((items) => { items[itemIndex] = { ...items[itemIndex], [field]: value }; return items })
    const updateInspectedQty = (itemIndex, value) => updateItems((items) => { items[itemIndex] = { ...items[itemIndex], inspected_qty: value === '' ? 0 : value }; return items })
    const updateRejectedQty = (itemIndex, value) => updateItems((items) => {
        const item = items[itemIndex]
        const clamp = getRejectedClamp(item.checks || [], item.inspected_qty)
        let rejectedQty = value === '' ? 0 : roundQty(value)
        rejectedQty = clamp.max_rejected_qty <= 0.001 ? 0 : Math.max(clamp.min_rejected_qty, Math.min(clamp.max_rejected_qty, rejectedQty))
        items[itemIndex] = { ...item, rejected_qty: rejectedQty }
        return items
    })
    const updateCheckField = (itemIndex, checkIndex, field, value) => updateItems((items) => {
        const item = { ...items[itemIndex] }
        const checks = [...(item.checks || [])]
        checks[checkIndex] = { ...checks[checkIndex], [field]: value }
        item.checks = checks
        items[itemIndex] = item
        return items
    })

    const fetchAuditTrail = async () => {
        if (!form?.id) return
        setLoadingAuditTrail(true)
        try {
            const response = await fetch(`/api/audit-log?table_name=material_inspection_reports&record_id=${form.id}`)
            const data = await parseJsonResponse(response)
            if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load audit trail.')
            setAuditTrail(data.data || [])
            setShowAuditTrail(true)
        } catch (auditError) {
            setError(auditError.message || 'Failed to load audit trail.')
        } finally {
            setLoadingAuditTrail(false)
        }
    }
    const addCheckRow = (itemIndex) => updateItems((items) => {
        const item = { ...items[itemIndex] }
        item.checks = [...(item.checks || []), emptyCheck((item.checks || []).length + 1)]
        items[itemIndex] = item
        return items
    })
    const removeCheckRow = (itemIndex, checkIndex) => updateItems((items) => {
        const item = { ...items[itemIndex] }
        const checks = [...(item.checks || [])]
        if (checks.length <= 1) checks[0] = emptyCheck(1)
        else checks.splice(checkIndex, 1)
        item.checks = checks.map((check, index) => ({ ...check, sort_order: index + 1 }))
        items[itemIndex] = item
        return items
    })

    const persistForm = async (postAfterSave = false) => {
        if (!form) return
        setSaving(true)
        setError('')
        try {
            const payload = {
                source_module: sourceModule,
                source_id: sourceId,
                inspection_date: form.inspection_date,
                notes: form.notes || '',
                items: (form.items || []).map((item) => ({
                    source_item_id: item.source_item_id,
                    source_ref_id: item.source_ref_id,
                    inspected_qty: roundQty(item.inspected_qty),
                    accepted_qty: roundQty(item.accepted_qty),
                    rejected_qty: roundQty(item.rejected_qty),
                    expected_specification: item.expected_specification || '',
                    observed_specification: item.observed_specification || '',
                    requires_return: item.requires_return === true,
                    remarks: item.remarks || '',
                    checks: (item.checks || []).map((check, index) => ({
                        sort_order: index + 1,
                        dimension_name: check.dimension_name || '',
                        spec_dimension: check.spec_dimension || '',
                        tolerance_value: check.tolerance_value === '' ? null : roundQty(check.tolerance_value),
                        actual_dimension: check.actual_dimension || '',
                        actual_tolerance_value: check.actual_tolerance_value === '' ? null : roundQty(check.actual_tolerance_value),
                        failed_qty: roundQty(check.failed_qty)
                    }))
                }))
            }

            const saveResponse = await fetch(form.id ? `/api/material-inspections/${form.id}` : '/api/material-inspections', {
                method: form.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const saveData = await parseJsonResponse(saveResponse)
            if (!saveResponse.ok || !saveData.success) throw new Error(saveData.error || 'Failed to save inspection.')

            let latestBundle = saveData.data
            if (postAfterSave) {
                const finalizeResponse = await fetch(`/api/material-inspections/${latestBundle?.inspection?.id}/finalize`, { method: 'POST', headers: { 'Content-Type': 'application/json' } })
                const finalizeData = await parseJsonResponse(finalizeResponse)
                if (!finalizeResponse.ok || !finalizeData.success) throw new Error(finalizeData.error || 'Failed to post inspection.')
                latestBundle = finalizeData.data
            }

            setBundle(latestBundle)
            setForm(normalizeInspectionForm(latestBundle?.inspection || null))
            if (onSaved) onSaved(latestBundle)
        } catch (saveError) {
            setError(saveError.message || 'Failed to save inspection.')
        } finally {
            setSaving(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] w-[1480px] max-w-[96vw] overflow-y-auto rounded-2xl border border-slate-200 p-0">
                <div className="border-b border-slate-200 p-6">
                    <DialogHeader>
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <DialogTitle>{title}</DialogTitle>
                                <DialogDescription>Add multiple dimensional checks for each line item. Final rejected quantity clamps between the largest single failed check and the total failed quantity for that item.</DialogDescription>
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                                {form?.status && <Badge className={getStatusBadgeClass(form.status)}>{form.status}</Badge>}
                                <Button
                                    type="button"
                                    onClick={() => onOpenChange(false)}
                                    className="bg-slate-900 text-white transition-all hover:bg-slate-800"
                                >
                                    <X size={16} className="mr-2" />
                                    Close
                                </Button>
                            </div>
                        </div>
                    </DialogHeader>
                </div>

                <div className="space-y-5 p-6">
                    {loading && <div className="text-sm text-slate-500">Loading inspection...</div>}
                    {!loading && error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

                    {!loading && bundle?.source && form && (
                        <>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="text-xs uppercase tracking-[0.2em] text-slate-500">Document</div><div className="mt-1 font-semibold">{bundle.source.document_number}</div></div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="text-xs uppercase tracking-[0.2em] text-slate-500">Party</div><div className="mt-1 font-semibold">{bundle.source.party_name || '-'}</div></div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="text-xs uppercase tracking-[0.2em] text-slate-500">Stage</div><div className="mt-1 font-semibold">{bundle.source.stage_label}</div></div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="text-xs uppercase tracking-[0.2em] text-slate-500">Doc Date</div><div className="mt-1 font-semibold">{formatDateDisplay(bundle.source.document_date)}</div></div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-700">Inspection Date</label>
                                    <Input type="date" value={form.inspection_date || ''} onChange={(event) => setForm((current) => ({ ...current, inspection_date: event.target.value }))} disabled={formLocked} />
                                </div>
                                <div className="rounded-xl border border-slate-200 px-4 py-3"><div className="text-xs uppercase tracking-[0.2em] text-slate-500">Overall Result</div><div className="mt-1 font-semibold">{form.overall_result}</div></div>
                                <div className="rounded-xl border border-slate-200 px-4 py-3"><div className="text-xs uppercase tracking-[0.2em] text-slate-500">Total Rejected Qty</div><div className="mt-1 font-semibold text-red-600">{formatQty(totalRejected)}</div></div>
                            </div>

                            {formLocked && <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">This inspection report is locked. Inspection reports are posted automatically with the linked GRN or challan and cannot be edited after posting.</div>}
                            {!sourcePosted && !formLocked && <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This source document is still in draft. Save the inspection as draft; it will be posted automatically when the GRN or challan is posted.</div>}

                            <div className="space-y-4">
                                {(form.items || []).map((item, itemIndex) => (
                                    <Card key={`${item.source_ref_id || item.source_item_id || itemIndex}`} className="border-slate-200">
                                        <CardContent className="space-y-4 p-5">
                                            <div className="flex items-start justify-between gap-4">
                                                <div>
                                                    <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Line Item {item.line_no || itemIndex + 1}</div>
                                                    <div className="mt-1 text-lg font-semibold text-slate-900">{item.item_code || '-'}</div>
                                                    <div className="text-sm text-slate-600">{item.item_description || '-'}</div>
                                                </div>
                                                <Badge className={item.result === 'Pass' ? 'bg-green-100 text-green-800' : item.result === 'Fail' ? 'bg-red-100 text-red-800' : item.result === 'Incomplete' ? 'bg-blue-100 text-blue-800' : item.result === 'Partially Passed' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}>{item.result}</Badge>
                                            </div>

                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-7">
                                                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"><div className="text-xs uppercase text-slate-500">Doc Qty</div><div className="mt-1 font-semibold">{formatQty(item.document_qty)}</div></div>
                                                <div><label className="mb-2 block text-xs uppercase tracking-[0.15em] text-slate-500">Inspected Qty</label><Input type="number" min="0" step="0.001" value={item.inspected_qty} onChange={(event) => updateInspectedQty(itemIndex, event.target.value)} disabled={formLocked} className="text-right" /></div>
                                                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"><div className="text-xs uppercase text-slate-500">Auto Rejected</div><div className="mt-1 font-semibold text-red-600">{formatQty(item.auto_rejected_qty)}</div></div>
                                                <div>
                                                    <label className="mb-2 block text-xs uppercase tracking-[0.15em] text-slate-500">Final Rejected Qty</label>
                                                    <Input type="number" min={item.min_rejected_qty} max={item.max_rejected_qty} step="0.001" value={item.rejected_qty} onChange={(event) => updateRejectedQty(itemIndex, event.target.value)} disabled={formLocked} className="text-right" />
                                                    <div className="mt-1 text-[11px] text-slate-500">Clamp: {formatQty(item.min_rejected_qty)} to {formatQty(item.max_rejected_qty)}</div>
                                                </div>
                                                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"><div className="text-xs uppercase text-slate-500">Accepted Qty</div><div className="mt-1 font-semibold text-green-700">{formatQty(item.accepted_qty)}</div></div>
                                                <div className="flex items-end"><div className="flex w-full items-center gap-3 rounded-lg border border-slate-200 px-3 py-3"><Checkbox checked={item.requires_return === true} onCheckedChange={(checked) => updateItemField(itemIndex, 'requires_return', checked === true)} disabled={formLocked} /><span className="text-sm font-medium text-slate-700">Return failed material</span></div></div>
                                                <div><label className="mb-2 block text-xs uppercase tracking-[0.15em] text-slate-500">Unit</label><Input value={item.unit || 'Nos'} disabled /></div>
                                            </div>

                                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                                                <table className="w-full min-w-[1240px] text-sm">
                                                    <thead className="border-b border-slate-200 bg-slate-50">
                                                        <tr>
                                                            <th className="w-12 p-3 text-left">#</th>
                                                            <th className="min-w-[180px] p-3 text-left">Dimension Name</th>
                                                            <th className="min-w-[180px] p-3 text-left">Spec Dimension</th>
                                                            <th className="min-w-[160px] p-3 text-left">Tolerance</th>
                                                            <th className="min-w-[180px] p-3 text-left">Actual Dimension</th>
                                                            <th className="min-w-[160px] p-3 text-left">Actual Tolerance</th>
                                                            <th className="min-w-[120px] p-3 text-right">Failed Qty</th>
                                                            <th className="min-w-[100px] p-3 text-left">Pass / Fail</th>
                                                            <th className="w-16 p-3"></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {(item.checks || []).map((check, checkIndex) => (
                                                            <tr key={`${itemIndex}-${checkIndex}`} className="border-b border-slate-100 align-top">
                                                                <td className="p-3 text-slate-500">{checkIndex + 1}</td>
                                                                <td className="p-3"><Input value={check.dimension_name} onChange={(event) => updateCheckField(itemIndex, checkIndex, 'dimension_name', event.target.value)} disabled={formLocked} placeholder="e.g. Height" /></td>
                                                                <td className="p-3"><Input value={check.spec_dimension} onChange={(event) => updateCheckField(itemIndex, checkIndex, 'spec_dimension', event.target.value)} disabled={formLocked} placeholder="e.g. 10 mm" /></td>
                                                                <td className="p-3"><PrefixNumberInput value={check.tolerance_value} onChange={(event) => updateCheckField(itemIndex, checkIndex, 'tolerance_value', event.target.value)} disabled={formLocked} /></td>
                                                                <td className="p-3"><Input value={check.actual_dimension} onChange={(event) => updateCheckField(itemIndex, checkIndex, 'actual_dimension', event.target.value)} disabled={formLocked} placeholder="Observed dimension" /></td>
                                                                <td className="p-3"><PrefixNumberInput value={check.actual_tolerance_value} onChange={(event) => updateCheckField(itemIndex, checkIndex, 'actual_tolerance_value', event.target.value)} disabled={formLocked} /></td>
                                                                <td className="p-3"><Input type="number" min="0" step="0.001" value={check.failed_qty} onChange={(event) => updateCheckField(itemIndex, checkIndex, 'failed_qty', event.target.value)} disabled={formLocked} className="text-right" /></td>
                                                                <td className="p-3"><Badge className={check.result === 'Fail' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}>{check.result}</Badge></td>
                                                                <td className="p-3">{!formLocked && <Button type="button" variant="ghost" size="sm" onClick={() => removeCheckRow(itemIndex, checkIndex)}><Trash2 size={14} className="text-red-600" /></Button>}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {!formLocked && <div className="flex items-center justify-between gap-4"><div className="text-xs text-slate-500">If the same physical pieces fail multiple checks, overwrite Final Rejected Qty with the true net rejected quantity for this line item.</div><Button type="button" variant="outline" onClick={() => addCheckRow(itemIndex)}><Plus size={14} className="mr-2" /> Add Dimension Check</Button></div>}

                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                <div><label className="mb-2 block text-xs uppercase tracking-[0.15em] text-slate-500">Expected Spec Summary</label><Input value={item.expected_specification || ''} onChange={(event) => updateItemField(itemIndex, 'expected_specification', event.target.value)} disabled={formLocked} placeholder="Optional summary of expected spec" /></div>
                                                <div><label className="mb-2 block text-xs uppercase tracking-[0.15em] text-slate-500">Observed Spec Summary</label><Input value={item.observed_specification || ''} onChange={(event) => updateItemField(itemIndex, 'observed_specification', event.target.value)} disabled={formLocked} placeholder="Optional summary of observed spec" /></div>
                                            </div>

                                            <div><label className="mb-2 block text-xs uppercase tracking-[0.15em] text-slate-500">Remarks</label><Textarea rows={2} value={item.remarks || ''} onChange={(event) => updateItemField(itemIndex, 'remarks', event.target.value)} disabled={formLocked} placeholder="Inspection remarks for this line item..." /></div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">Inspection Notes</label>
                                <Textarea rows={3} value={form.notes || ''} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} disabled={formLocked} />
                            </div>
                        </>
                    )}
                </div>

                <DialogFooter className="border-t border-slate-200 p-6">
                    <Button onClick={() => onOpenChange(false)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Close</Button>
                    {form?.id && (
                        <Button
                            variant="outline"
                            onClick={fetchAuditTrail}
                            disabled={saving || loading || loadingAuditTrail}
                            className="border-orange-300 bg-orange-100 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                        >
                            <History size={16} className="mr-2" />
                            {loadingAuditTrail ? 'Loading Audit' : 'Audit Trail'}
                        </Button>
                    )}
                    {form?.id && (
                        <Button
                            variant="outline"
                            onClick={() => openAuthenticatedApiUrl(`/api/material-inspections/${form.id}/pdf?t=${Date.now()}`)}
                            disabled={saving || loading}
                        >
                            <Download size={16} className="mr-2" />
                            Generate PDF
                        </Button>
                    )}
                    {form && !formLocked && (
                        <Button variant="outline" onClick={() => persistForm(false)} disabled={saving || loading}>
                            {saving ? 'Saving...' : 'Save Draft'}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title={form?.inspection_number ? `Audit Trail - ${form.inspection_number}` : 'Inspection Audit Trail'}
                auditTrail={auditTrail}
            />
        </Dialog>
    )
}
