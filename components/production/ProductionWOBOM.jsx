'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Boxes, CheckCircle2, Loader2, PackageCheck, Save, Search } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from '@/lib/feedback'

const formatQty = (value) => {
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) return '0'
    return numeric.toFixed(3).replace(/\.?0+$/, '')
}

const parseQty = (value) => {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : 0
}

const allocationKey = (woItemId, bomItemId) => `${woItemId}:${bomItemId}`

export default function ProductionWOBOM() {
    const [workOrders, setWorkOrders] = useState([])
    const [search, setSearch] = useState('')
    const [loadingList, setLoadingList] = useState(false)
    const [loadingDetail, setLoadingDetail] = useState(false)
    const [saving, setSaving] = useState(false)
    const [selectedWorkOrderId, setSelectedWorkOrderId] = useState(null)
    const [selectedBomId, setSelectedBomId] = useState('')
    const [detail, setDetail] = useState(null)
    const [viewMode, setViewMode] = useState('line')
    const [settings, setSettings] = useState({
        allow_production_without_stock: false
    })
    const [allocations, setAllocations] = useState({})
    const [allocationErrors, setAllocationErrors] = useState({})
    const [materialFlags, setMaterialFlags] = useState({})

    const loadWorkOrders = async (query = '') => {
        setLoadingList(true)
        try {
            const res = await fetch(`/api/production-wo-bom/work-orders${query ? `?search=${encodeURIComponent(query)}` : ''}`)
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to load work orders')
                return
            }
            setWorkOrders(data.data || [])
            if (!selectedWorkOrderId && data.data?.[0]?.id) {
                setSelectedWorkOrderId(data.data[0].id)
            }
        } catch (error) {
            toast.error(error.message || 'Unable to load work orders')
        } finally {
            setLoadingList(false)
        }
    }

    const loadDetail = async (workOrderId, bomId = '') => {
        if (!workOrderId) return
        setLoadingDetail(true)
        try {
            const res = await fetch(`/api/production-wo-bom/${workOrderId}${bomId ? `?bom_id=${bomId}` : ''}`)
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to load WO BOM')
                return
            }
            const nextDetail = data.data
            setDetail(nextDetail)
            setSelectedBomId(String(nextDetail.selected_bom_id || ''))
            setSettings({
                allow_production_without_stock: nextDetail.settings?.allow_production_without_stock === true
            })
            const nextAllocations = {}
            ;(nextDetail.allocations || []).forEach((row) => {
                nextAllocations[allocationKey(row.wo_item_id, row.bom_item_id)] = formatQty(row.allocated_qty)
            })
            setAllocations(nextAllocations)

            // Seed the per-material reduce-stock flag for every BOM line. Pulls from any existing allocation row
            // for the same bom_item; falls back to the legacy global setting; ultimately defaults to true.
            const globalReduceStockFallback = nextDetail.settings?.reduce_stock_on_completion !== false
            const nextMaterialFlags = {}
            ;(nextDetail.bom_items || []).forEach((bomItem) => {
                const existing = (nextDetail.allocations || []).find(
                    (a) => Number(a.bom_item_id) === Number(bomItem.bom_item_id)
                )
                nextMaterialFlags[bomItem.bom_item_id] = {
                    reduce_stock_on_completion: existing
                        ? existing.reduce_stock_on_completion !== false
                        : globalReduceStockFallback
                }
            })
            setMaterialFlags(nextMaterialFlags)
        } catch (error) {
            toast.error(error.message || 'Unable to load WO BOM')
        } finally {
            setLoadingDetail(false)
        }
    }

    useEffect(() => {
        loadWorkOrders()
    }, [])

    useEffect(() => {
        if (selectedWorkOrderId) loadDetail(selectedWorkOrderId, selectedBomId)
    }, [selectedWorkOrderId])

    // Defensive: if detail loaded with BOMs but selectedBomId is somehow empty, pick the first BOM
    // so the Save Allocation button doesn't stay disabled.
    useEffect(() => {
        if (!selectedBomId && detail?.boms?.length) {
            setSelectedBomId(String(detail.boms[0].id))
        }
    }, [detail, selectedBomId])

    const totalsByBomItem = useMemo(() => {
        const totals = new Map()
        Object.entries(allocations).forEach(([key, value]) => {
            const [, bomItemId] = key.split(':').map(Number)
            totals.set(bomItemId, (totals.get(bomItemId) || 0) + parseQty(value))
        })
        return totals
    }, [allocations])

    const handleAllocationChange = (woItemId, bomItem, rawValue) => {
        const key = allocationKey(woItemId, bomItem.bom_item_id)
        if (rawValue === '') {
            setAllocations((prev) => ({ ...prev, [key]: '' }))
            setAllocationErrors((prev) => {
                if (!prev[key]) return prev
                const next = { ...prev }
                delete next[key]
                return next
            })
            return
        }

        const requested = Math.max(0, parseQty(rawValue))
        const requiredQty = parseQty(bomItem.required_qty)
        const otherTotal = Array.from(Object.entries(allocations)).reduce((sum, [entryKey, value]) => {
            if (entryKey === key) return sum
            const [, entryBomItemId] = entryKey.split(':').map(Number)
            return entryBomItemId === Number(bomItem.bom_item_id) ? sum + parseQty(value) : sum
        }, 0)
        const maxAllowed = Math.max(0, requiredQty - otherTotal)
        const clamped = Math.min(requested, maxAllowed)
        setAllocations((prev) => ({ ...prev, [key]: formatQty(clamped) }))
        if (requested > maxAllowed + 0.001) {
            setAllocationErrors((prev) => ({
                ...prev,
                [key]: `Clamped to ${formatQty(maxAllowed)} - max allowed for this BOM line`
            }))
        } else {
            setAllocationErrors((prev) => {
                if (!prev[key]) return prev
                const next = { ...prev }
                delete next[key]
                return next
            })
        }
    }

    const saveAllocations = async () => {
        if (!detail?.work_order?.id) {
            toast.info('Pick a work order first')
            return
        }
        if (!selectedBomId) {
            toast.info('Pick a BOM for this work order before saving')
            return
        }
        setSaving(true)
        try {
            const payload = {
                bom_id: Number(selectedBomId),
                ...settings,
                material_settings: Object.fromEntries(
                    Object.entries(materialFlags).map(([bomItemId, flags]) => [
                        bomItemId,
                        { reduce_stock_on_completion: flags?.reduce_stock_on_completion !== false }
                    ])
                ),
                allocations: Object.entries(allocations)
                    .map(([key, value]) => {
                        const [wo_item_id, bom_item_id] = key.split(':').map(Number)
                        return { wo_item_id, bom_item_id, allocated_qty: parseQty(value) }
                    })
                    .filter((row) => row.allocated_qty > 0)
            }
            const res = await fetch(`/api/production-wo-bom/${detail.work_order.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to save allocation')
                return
            }
            toast.success('Production BOM allocation saved')
            setDetail(data.data)
            await loadWorkOrders(search)
            await loadDetail(detail.work_order.id, selectedBomId)
        } catch (error) {
            toast.error(error.message || 'Unable to save allocation')
        } finally {
            setSaving(false)
        }
    }

    const selectedWo = detail?.work_order
    const bomItems = detail?.bom_items || []
    const lineItems = detail?.line_items || []

    return (
        <div className="grid min-h-[calc(100vh-120px)] grid-cols-1 gap-5 xl:grid-cols-[360px_1fr]">
            <Card className="h-fit">
                <CardContent className="space-y-4 p-5">
                    <div>
                        <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#EEF5EA] px-3 py-1 text-xs font-semibold text-[#49683F]">
                            <PackageCheck size={14} /> Production Preparation
                        </div>
                        <h1 className="text-2xl font-bold">Production WO - BOM</h1>
                        <p className="text-sm text-slate-500">Allocate BOM material to line items before workflow scheduling.</p>
                    </div>

                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search WO/customer..." className="pl-9" />
                        </div>
                        <Button type="button" variant="outline" onClick={() => loadWorkOrders(search)} disabled={loadingList}>
                            {loadingList ? <Loader2 className="animate-spin" size={16} /> : 'Search'}
                        </Button>
                    </div>

                    <div className="max-h-[62vh] space-y-2 overflow-y-auto pr-1">
                        {workOrders.map((wo) => (
                            <button
                                type="button"
                                key={wo.id}
                                onClick={() => {
                                    if (Number(selectedWorkOrderId) === Number(wo.id)) return
                                    setSelectedWorkOrderId(wo.id)
                                    setSelectedBomId('')
                                }}
                                className={`w-full rounded-xl border p-3 text-left transition ${Number(selectedWorkOrderId) === Number(wo.id) ? 'border-[#8CAA83] bg-[#F7FBF4]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="font-bold text-slate-900">{wo.wo_number}</div>
                                    <Badge className="bg-slate-100 text-slate-700">{wo.bom_count} BOM</Badge>
                                </div>
                                <div className="mt-1 text-sm text-slate-600">{wo.customer_name || 'No customer'}</div>
                                <div className="mt-2 text-xs text-slate-500">{wo.line_item_count} line items | {wo.allocation_count} allocations</div>
                            </button>
                        ))}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="p-0">
                    {loadingDetail ? (
                        <div className="flex h-96 items-center justify-center"><Loader2 className="animate-spin" /></div>
                    ) : !selectedWo ? (
                        <div className="flex h-96 items-center justify-center text-slate-500">Select a work order to begin.</div>
                    ) : (
                        <div className="space-y-5 p-6">
                            <div className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-start lg:justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold">{selectedWo.wo_number}</h2>
                                    <p className="text-slate-500">{selectedWo.customer_name}</p>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <Badge className="bg-slate-100 text-slate-700">{selectedWo.wo_status}</Badge>
                                        <Badge className="bg-[#EEF5EA] text-[#49683F]">{selectedWo.work_status || 'Work status open'}</Badge>
                                    </div>
                                </div>
                                <div className="flex flex-col gap-3 lg:min-w-[380px]">
                                    <Select value={selectedBomId} onValueChange={(value) => {
                                        setSelectedBomId(value)
                                        loadDetail(selectedWo.id, value)
                                    }}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select BOM" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(detail?.boms || []).map((bom) => (
                                                <SelectItem key={bom.id} value={String(bom.id)}>
                                                    {bom.bom_number} ({bom.item_count || 0} items)
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <label className="flex items-start gap-2 rounded-lg border bg-white p-3 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={settings.allow_production_without_stock}
                                            onChange={(e) => setSettings((prev) => ({ ...prev, allow_production_without_stock: e.target.checked }))}
                                            className="mt-1 accent-[#8CAA83]"
                                        />
                                        <span>
                                            <span className="block font-semibold">Allow if stock is short</span>
                                            <span className="text-xs text-slate-500">If off, scheduler blocks line items with material shortage.</span>
                                        </span>
                                    </label>
                                    <p className="text-xs text-slate-500">
                                        Tip: toggle <span className="font-semibold">Reduce stock</span> per material in the table below — some materials may be customer-supplied and shouldn&apos;t deduct from stock.
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                                    <button type="button" onClick={() => setViewMode('line')} className={`rounded-lg px-4 py-2 text-sm font-semibold ${viewMode === 'line' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>
                                        Line item wise
                                    </button>
                                    <button type="button" onClick={() => setViewMode('whole')} className={`rounded-lg px-4 py-2 text-sm font-semibold ${viewMode === 'whole' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>
                                        Entire work order
                                    </button>
                                </div>
                                <Button onClick={saveAllocations} disabled={saving || !selectedBomId}>
                                    {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Save size={16} className="mr-2" />}
                                    Save Allocation
                                </Button>
                            </div>

                            {viewMode === 'whole' ? (
                                <div className="grid gap-4 lg:grid-cols-2">
                                    {bomItems.map((item) => {
                                        const allocated = totalsByBomItem.get(Number(item.bom_item_id)) || 0
                                        const required = parseQty(item.required_qty)
                                        const remaining = Math.max(0, required - allocated)
                                        const short = settings.allow_production_without_stock !== true && item.is_stockable !== false && allocated > parseQty(item.current_stock) + 0.001
                                        return (
                                            <div key={item.bom_item_id} className={`rounded-xl border p-4 ${short ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'}`}>
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <div className="font-bold">{item.material_name}</div>
                                                        <div className="text-sm text-slate-500">{item.material_code} | {item.uom || '-'}</div>
                                                        <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                                                            <input
                                                                type="checkbox"
                                                                checked={materialFlags[item.bom_item_id]?.reduce_stock_on_completion !== false}
                                                                onChange={(e) => setMaterialFlags((prev) => ({
                                                                    ...prev,
                                                                    [item.bom_item_id]: {
                                                                        ...prev[item.bom_item_id],
                                                                        reduce_stock_on_completion: e.target.checked
                                                                    }
                                                                }))}
                                                                className="h-3.5 w-3.5 rounded border-slate-300 accent-[#8CAA83]"
                                                            />
                                                            Reduce stock on production
                                                        </label>
                                                    </div>
                                                    {short ? <AlertTriangle className="text-red-600" size={20} /> : <CheckCircle2 className="text-[#5D7B55]" size={20} />}
                                                </div>
                                                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm">
                                                    <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Required</div><div className="font-bold">{formatQty(required)}</div></div>
                                                    <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Allocated</div><div className="font-bold">{formatQty(allocated)}</div></div>
                                                    <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Balance</div><div className="font-bold">{formatQty(remaining)}</div></div>
                                                    <div className="rounded-lg bg-slate-50 p-2"><div className="text-slate-500">Stock</div><div className="font-bold">{item.is_stockable === false ? 'Not tracked' : formatQty(item.current_stock)}</div></div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            ) : (
                                <div className="overflow-x-auto rounded-xl border">
                                    <table className="w-full min-w-[1120px] text-sm">
                                        <thead className="bg-slate-50">
                                            <tr>
                                                <th className="p-3 text-left min-w-[260px]">BOM Material</th>
                                                <th className="p-3 text-right w-28">Required</th>
                                                <th className="p-3 text-right w-28">Stock</th>
                                                {lineItems.map((line) => (
                                                    <th key={line.id} className="p-3 text-right min-w-[170px]">
                                                        <div className="font-semibold">Line {line.sr_no}</div>
                                                        <div className="text-xs font-normal text-slate-500">{line.item_code || line.operation || `Item ${line.id}`}</div>
                                                        <div className="text-xs font-normal text-slate-400">WO qty {formatQty(line.qty)}</div>
                                                    </th>
                                                ))}
                                                <th className="p-3 text-right w-28">Balance</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {bomItems.map((item) => {
                                                const allocated = totalsByBomItem.get(Number(item.bom_item_id)) || 0
                                                const required = parseQty(item.required_qty)
                                                const balance = Math.max(0, required - allocated)
                                                return (
                                                    <tr key={item.bom_item_id} className="border-t">
                                                        <td className="p-3">
                                                            <div className="font-semibold">{item.material_name}</div>
                                                            <div className="text-xs text-slate-500">{item.material_code} | {item.uom || '-'}</div>
                                                            <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={materialFlags[item.bom_item_id]?.reduce_stock_on_completion !== false}
                                                                    onChange={(e) => setMaterialFlags((prev) => ({
                                                                        ...prev,
                                                                        [item.bom_item_id]: {
                                                                            ...prev[item.bom_item_id],
                                                                            reduce_stock_on_completion: e.target.checked
                                                                        }
                                                                    }))}
                                                                    className="h-3.5 w-3.5 rounded border-slate-300 accent-[#8CAA83]"
                                                                />
                                                                Reduce stock on production
                                                            </label>
                                                        </td>
                                                        <td className="p-3 text-right font-semibold">{formatQty(required)}</td>
                                                        <td className="p-3 text-right">{item.is_stockable === false ? 'Not tracked' : formatQty(item.current_stock)}</td>
                                                        {lineItems.map((line) => {
                                                            const key = allocationKey(line.id, item.bom_item_id)
                                                            return (
                                                                <td key={key} className="p-3">
                                                                    <div className="flex flex-col items-end">
                                                                        <Input
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.001"
                                                                            value={allocations[key] || ''}
                                                                            onChange={(e) => handleAllocationChange(line.id, item, e.target.value)}
                                                                            className="text-right"
                                                                            placeholder="0"
                                                                        />
                                                                        {allocationErrors[key] ? (
                                                                            <div className="mt-1 w-full text-[11px] font-medium leading-4 text-right text-rose-600">
                                                                                {allocationErrors[key]}
                                                                            </div>
                                                                        ) : null}
                                                                    </div>
                                                                </td>
                                                            )
                                                        })}
                                                        <td className={`p-3 text-right font-bold ${balance > 0 ? 'text-orange-600' : 'text-[#49683F]'}`}>{formatQty(balance)}</td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {!bomItems.length && (
                                <div className="rounded-xl border border-dashed p-10 text-center text-slate-500">
                                    No BOM materials found for the selected work order.
                                </div>
                            )}

                            <div className="rounded-xl border border-[#DDE8D8] bg-[#F7FBF4] p-4 text-sm text-[#49683F]">
                                Scheduling will use this allocation. If stock is short and "Allow if stock is short" is off, that line item cannot be scheduled.
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
