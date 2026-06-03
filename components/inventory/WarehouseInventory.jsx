'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
    Warehouse,
    Search,
    Plus,
    History,
    PackagePlus,
    PackageMinus,
    Boxes,
    AlertTriangle,
    TrendingUp,
    ArrowUpDown,
    ArrowUp,
    ArrowDown
} from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'

const API = '/api'

const sourceLabels = {
    MANUAL_ADD: 'Manual Add',
    MANUAL_REDUCE: 'Manual Reduce',
    SUPPLIER_GRN: 'Supplier GRN',
    SUPPLIER_GRN_REVERSE: 'GRN Reversal',
    PRODUCTION_CONSUMPTION: 'Daily Production',
    PRODUCTION_REVERSAL: 'Production Reversal'
}

function formatQty(value, uom) {
    const raw = String(value || '0').trim()
    const normalized = raw === '' ? '0' : raw
    const formatted = normalized.includes('.')
        ? normalized.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')
        : normalized

    return `${formatted} ${uom || ''}`.trim()
}

function getStockTone(quantity) {
    const numericValue = parseFloat(quantity || 0)

    if (numericValue < 0) {
        return 'text-red-600 bg-red-50 border-red-100'
    }

    if (numericValue === 0) {
        return 'text-amber-700 bg-amber-50 border-amber-100'
    }

    return 'text-emerald-700 bg-emerald-50 border-emerald-100'
}

async function parseApiResponse(response) {
    const contentType = response.headers.get('content-type') || ''
    const bodyText = await response.text()

    if (contentType.includes('application/json')) {
        return JSON.parse(bodyText)
    }

    if (bodyText.trim().startsWith('{') || bodyText.trim().startsWith('[')) {
        return JSON.parse(bodyText)
    }

    return {
        success: false,
        error: response.ok
            ? 'Unexpected non-JSON response received from server.'
            : 'Server endpoint is unavailable or the backend needs a restart.'
    }
}

function SearchablePicker({
    items,
    value,
    placeholder,
    searchPlaceholder,
    onSelect,
    getLabel,
    getSearchText,
    getSubtext,
    allowClear = false,
    clearLabel = 'Clear selection'
}) {
    const [query, setQuery] = useState('')
    const [open, setOpen] = useState(false)
    const selectedItem = items.find(item => String(item.id) === String(value))
    const inputValue = open ? query : (selectedItem ? getLabel(selectedItem) : query)

    const normalizedQuery = query.trim().toLowerCase()
    const filtered = normalizedQuery
        ? items.filter(item => getSearchText(item).toLowerCase().includes(normalizedQuery)).slice(0, 25)
        : items.slice(0, 25)

    const pick = (item) => {
        onSelect(String(item.id), item)
        setQuery(getLabel(item))
        setOpen(false)
    }

    return (
        <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
                value={inputValue}
                onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
                onFocus={() => { setQuery(selectedItem ? getLabel(selectedItem) : query); setOpen(true) }}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                placeholder={selectedItem ? getLabel(selectedItem) : placeholder}
                className="pl-9 bg-white"
            />
            {open && (
                <div className="absolute top-full left-0 right-0 mt-1 z-50 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2 text-[11px] uppercase tracking-wide text-slate-400">
                        {searchPlaceholder}
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                        {allowClear && selectedItem && (
                            <button
                                type="button"
                                onMouseDown={() => { onSelect('', null); setQuery(''); setOpen(false) }}
                                className="w-full border-b border-slate-100 px-3 py-2.5 text-left text-sm text-slate-500 hover:bg-slate-50"
                            >
                                {clearLabel}
                            </button>
                        )}
                        {filtered.length > 0 ? filtered.map(item => (
                            <button
                                key={item.id}
                                type="button"
                                onMouseDown={() => pick(item)}
                                className="w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 last:border-b-0"
                            >
                                <div className="text-sm font-medium text-slate-800">{getLabel(item)}</div>
                                {getSubtext && getSubtext(item) && (
                                    <div className="mt-0.5 text-xs text-slate-400">{getSubtext(item)}</div>
                                )}
                            </button>
                        )) : (
                            <div className="px-3 py-3 text-sm text-slate-400">No matches found</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

function StatCard({ icon: Icon, label, value, tone }) {
    return (
        <Card className={`${tone} rounded-xl bg-white p-6 shadow-sm`}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-xs font-medium uppercase tracking-[0.12em] opacity-70">{label}</p>
                    <p className="mt-2 text-2xl font-semibold">{value}</p>
                </div>
                <div className="rounded-xl bg-white/80 p-2 shadow-sm">
                    <Icon size={18} />
                </div>
            </div>
        </Card>
    )
}

function SortHeader({ label, sortKey, activeSort, onToggle, align = 'left' }) {
    const isActive = activeSort.key === sortKey
    const Icon = !isActive ? ArrowUpDown : activeSort.direction === 'asc' ? ArrowUp : ArrowDown
    const justifyClass = align === 'right' ? 'justify-end' : 'justify-start'

    return (
        <button
            type="button"
            onClick={() => onToggle(sortKey)}
            className={`flex w-full items-center gap-2 ${justifyClass} text-left transition-colors hover:text-slate-800`}
        >
            <span>{label}</span>
            <Icon size={13} className={isActive ? 'text-slate-700' : 'text-slate-400'} />
        </button>
    )
}

export default function WarehouseInventory({ onAddMaterial }) {
    const [inventory, setInventory] = useState([])
    const [materials, setMaterials] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [sortConfig, setSortConfig] = useState({ key: 'material_name', direction: 'asc' })
    const [showAddModal, setShowAddModal] = useState(false)
    const [adjustmentMode, setAdjustmentMode] = useState('ADD')
    const [lockedMaterial, setLockedMaterial] = useState(null)
    const [showHistoryModal, setShowHistoryModal] = useState(false)
    const [selectedMaterial, setSelectedMaterial] = useState(null)
    const [history, setHistory] = useState([])
    const [saving, setSaving] = useState(false)
    const [historyLoading, setHistoryLoading] = useState(false)
    const [form, setForm] = useState({
        material_id: '',
        quantity: '',
        remarks: ''
    })

    useEffect(() => {
        const load = async () => {
            setLoading(true)
            try {
                await Promise.all([fetchInventory(), fetchMaterials()])
            } finally {
                setLoading(false)
            }
        }

        load()
    }, [])

    const fetchInventory = async () => {
        try {
            const res = await fetch(`${API}/warehouse-inventory/summary`)
            const data = await parseApiResponse(res)
            if (data.success) setInventory(data.data || [])
        } catch (error) {
            console.error('Error fetching warehouse inventory summary:', error)
        }
    }

    const fetchMaterials = async () => {
        try {
            const res = await fetch(`${API}/materials?is_active=true`)
            const data = await parseApiResponse(res)
            if (data.success) setMaterials((data.data || []).filter(m => m.is_stockable !== false))
        } catch (error) {
            console.error('Error fetching materials:', error)
        }
    }

    const filteredInventory = useMemo(() => {
        if (!search.trim()) return inventory
        const query = search.toLowerCase()

        return inventory.filter(item =>
            item.material_name?.toLowerCase().includes(query) ||
            item.material_code?.toLowerCase().includes(query) ||
            item.hsn_code?.toLowerCase().includes(query)
        )
    }, [inventory, search])

    const sortedInventory = useMemo(() => {
        const items = [...filteredInventory]
        const { key, direction } = sortConfig
        const multiplier = direction === 'asc' ? 1 : -1

        items.sort((a, b) => {
            if (key === 'total_quantity') {
                const aValue = parseFloat(a.total_quantity || 0)
                const bValue = parseFloat(b.total_quantity || 0)
                return (aValue - bValue) * multiplier
            }

            const aValue = String(a[key] || '').toLowerCase()
            const bValue = String(b[key] || '').toLowerCase()
            return aValue.localeCompare(bValue, undefined, { numeric: true, sensitivity: 'base' }) * multiplier
        })

        return items
    }, [filteredInventory, sortConfig])

    const toggleSort = (key) => {
        setSortConfig(prev => (
            prev.key === key
                ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
                : { key, direction: key === 'total_quantity' ? 'desc' : 'asc' }
        ))
    }

    const selectedFormMaterial = useMemo(() => {
        if (lockedMaterial) return lockedMaterial
        return (
            materials.find(item => String(item.id) === String(form.material_id)) ||
            inventory.find(item => String(item.material_id) === String(form.material_id)) ||
            null
        )
    }, [form.material_id, inventory, lockedMaterial, materials])

    const stats = useMemo(() => {
        const trackedCount = inventory.length
        const activeCount = inventory.filter(item => parseFloat(item.total_quantity || 0) > 0).length
        const attentionCount = inventory.filter(item => parseFloat(item.total_quantity || 0) <= 0).length

        return { trackedCount, activeCount, attentionCount }
    }, [inventory])

    const resetAdjustmentState = () => {
        setShowAddModal(false)
        setAdjustmentMode('ADD')
        setLockedMaterial(null)
        setForm({ material_id: '', quantity: '', remarks: '' })
    }

    const openAdjustmentModal = (mode, item = null) => {
        setAdjustmentMode(mode)

        if (item) {
            setLockedMaterial(item)
            setForm({
                material_id: String(item.material_id || item.id || ''),
                quantity: '',
                remarks: ''
            })
        } else {
            setLockedMaterial(null)
            setForm({ material_id: '', quantity: '', remarks: '' })
        }

        setShowAddModal(true)
    }

    const openHistory = async (item) => {
        setSelectedMaterial(item)
        setShowHistoryModal(true)
        setHistoryLoading(true)

        try {
            const res = await fetch(`${API}/warehouse-inventory/history/${item.material_id}?limit=10`)
            const data = await parseApiResponse(res)
            if (data.success) setHistory(data.data || [])
        } catch (error) {
            console.error('Error fetching inventory history:', error)
        } finally {
            setHistoryLoading(false)
        }
    }

    const handleAddInventory = async () => {
        const qty = parseFloat(form.quantity)
        if (!form.material_id || !qty || qty <= 0) {
            toast.warning('Please select a material and enter a valid quantity.')
            return
        }

        setSaving(true)
        try {
            const endpoint = adjustmentMode === 'REDUCE'
                ? `${API}/warehouse-inventory/manual-reduce`
                : `${API}/warehouse-inventory/manual-add`

            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    material_id: Number(form.material_id),
                    quantity: qty,
                    remarks: form.remarks || null,
                    
                })
            })

            const data = await parseApiResponse(res)
            if (!data.success) {
                toast.error(data.error || `Failed to ${adjustmentMode === 'REDUCE' ? 'reduce' : 'add'} inventory`)
                return
            }

            resetAdjustmentState()
            await fetchInventory()
        } catch (error) {
            console.error(`Error ${adjustmentMode === 'REDUCE' ? 'reducing' : 'adding'} inventory:`, error)
            toast.error(`Failed to ${adjustmentMode === 'REDUCE' ? 'reduce' : 'add'} inventory`)
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2">
                        <div className="flex items-center gap-3">
                            <div className="rounded-2xl bg-slate-900 p-3 text-white shadow-sm">
                                <Warehouse size={22} />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Warehouse Inventory</h1>
                                <p className="text-sm text-muted-foreground">Track current stock, make quick adjustments, and review recent stock movements.</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={onAddMaterial} className="h-11 rounded-xl border-slate-200 px-4">
                            <Plus size={16} className="mr-2" /> Add Material
                        </Button>
                        <Button
                            type="button"
                            onClick={() => openAdjustmentModal('REDUCE')}
                            className="h-11 rounded-xl border border-red-200 bg-red-100 px-4 text-red-700 hover:bg-red-200"
                        >
                            <PackageMinus size={16} className="mr-2" /> Reduce Stock
                        </Button>
                        <Button
                            type="button"
                            onClick={() => openAdjustmentModal('ADD')}
                            className="h-11 rounded-xl bg-slate-900 px-4 text-white transition-all hover:bg-slate-800"
                        >
                            <PackagePlus size={16} className="mr-2" /> Add Inventory
                        </Button>
                    </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-3">
                    <StatCard
                        icon={Boxes}
                        label="Tracked Materials"
                        value={stats.trackedCount}
                        tone="border-slate-200 bg-white text-slate-900"
                    />
                    <StatCard
                        icon={TrendingUp}
                        label="In Stock"
                        value={stats.activeCount}
                        tone="border-emerald-100 bg-emerald-50 text-emerald-700"
                    />
                    <StatCard
                        icon={AlertTriangle}
                        label="Need Attention"
                        value={stats.attentionCount}
                        tone="border-amber-100 bg-amber-50 text-amber-700"
                    />
                </div>
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="relative w-full max-w-xl">
                        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by material, code, or HSN..."
                            className="h-12 rounded-xl border-slate-200 bg-white pl-11"
                        />
                    </div>
                    <div className="text-sm text-slate-500">
                        Showing <span className="font-semibold text-slate-900">{filteredInventory.length}</span> of{' '}
                        <span className="font-semibold text-slate-900">{inventory.length}</span> materials
                    </div>
                </div>
            </Card>

            <Card className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="bg-gray-50 px-6 py-4">
                    <div className="grid grid-cols-[minmax(0,2.1fr)_140px_160px_110px_180px_220px] items-center gap-4 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                        <div>
                            <SortHeader label="Material" sortKey="material_name" activeSort={sortConfig} onToggle={toggleSort} />
                        </div>
                        <div>
                            <SortHeader label="Code" sortKey="material_code" activeSort={sortConfig} onToggle={toggleSort} />
                        </div>
                        <div>
                            <SortHeader label="Category" sortKey="category" activeSort={sortConfig} onToggle={toggleSort} />
                        </div>
                        <div>
                            <SortHeader label="HSN" sortKey="hsn_code" activeSort={sortConfig} onToggle={toggleSort} />
                        </div>
                        <div>
                            <SortHeader label="Current Stock" sortKey="total_quantity" activeSort={sortConfig} onToggle={toggleSort} align="right" />
                        </div>
                        <div className="text-right">Quick Actions</div>
                    </div>
                </div>

                <div className="divide-y">
                    {loading ? (
                        <div className="px-6 py-14 text-center text-slate-500">Loading inventory...</div>
                    ) : sortedInventory.length === 0 ? (
                        <div className="px-6 py-14 text-center text-slate-500">No stock-tracked materials found</div>
                    ) : sortedInventory.map(item => (
                        <div key={item.material_id} className="px-6 py-4 transition-colors hover:bg-gray-50">
                            <div className="grid grid-cols-[minmax(0,2.1fr)_140px_160px_110px_180px_220px] items-center gap-4">
                                <div className="min-w-0">
                                    <div className="truncate text-lg font-semibold text-slate-900">{item.material_name}</div>
                                    <div className="mt-1 text-xs text-slate-500">Inventory tracked material</div>
                                </div>
                                <div className="font-mono text-base text-blue-600">{item.material_code}</div>
                                <div>
                                    <Badge variant="outline" className="rounded-full border-slate-200 bg-white px-3 py-1 text-slate-700">
                                        {item.category || 'Material'}
                                    </Badge>
                                </div>
                                <div className="font-mono text-sm text-slate-700">{item.hsn_code || '-'}</div>
                                <div className="flex justify-end">
                                    <div className={`rounded-full border px-4 py-2 text-sm font-semibold ${getStockTone(item.total_quantity)}`}>
                                        {formatQty(item.total_quantity, item.uom)}
                                    </div>
                                </div>
                                <div className="flex items-center justify-end gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => openAdjustmentModal('ADD', item)}
                                        className="h-10 w-10 rounded-xl bg-emerald-600 p-0 text-white hover:bg-emerald-700"
                                        title={`Add inventory for ${item.material_name}`}
                                    >
                                        <Plus size={16} />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => openAdjustmentModal('REDUCE', item)}
                                        className="h-10 w-10 rounded-xl bg-red-600 p-0 text-white hover:bg-red-700"
                                        title={`Reduce inventory for ${item.material_name}`}
                                    >
                                        <PackageMinus size={16} />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openHistory(item)}
                                        className="h-10 rounded-xl border-orange-300 bg-orange-100 px-3 text-orange-800 transition-all hover:bg-orange-200 hover:text-orange-900"
                                    >
                                        <History size={14} className="mr-2" /> History
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </Card>

            <Dialog open={showAddModal} onOpenChange={(open) => { if (!open) resetAdjustmentState(); else setShowAddModal(true) }}>
                <DialogContent className="max-w-xl rounded-[24px] border border-slate-200">
                    <DialogHeader>
                        <DialogTitle>{adjustmentMode === 'REDUCE' ? 'Reduce Stock' : 'Add Inventory'}</DialogTitle>
                        <DialogDescription>
                            {adjustmentMode === 'REDUCE'
                                ? 'Reduce stock manually for corrections, damage, or off-system usage.'
                                : 'Add opening stock or manual stock adjustments without creating duplicate material rows.'}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Material</Label>
                            {lockedMaterial ? (
                                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                                    <div className="text-sm font-semibold text-slate-900">
                                        {lockedMaterial.material_name || lockedMaterial.name} ({lockedMaterial.material_code})
                                    </div>
                                    <div className="mt-1 text-xs text-slate-500">
                                        {lockedMaterial.uom || '-'} | {lockedMaterial.category || 'Material'} | Locked from quick action
                                    </div>
                                </div>
                            ) : (
                                <SearchablePicker
                                    items={materials}
                                    value={form.material_id}
                                    placeholder="Search material..."
                                    searchPlaceholder="Search material"
                                    onSelect={(value) => setForm(prev => ({ ...prev, material_id: value }))}
                                    getLabel={(material) => `${material.name} (${material.material_code})`}
                                    getSearchText={(material) => `${material.name || ''} ${material.material_code || ''} ${material.hsn_code || ''}`}
                                    getSubtext={(material) => `${material.uom || '-'} | ${material.category || 'Material'}`}
                                />
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label>{adjustmentMode === 'REDUCE' ? 'Quantity to Reduce' : 'Quantity to Add'}</Label>
                            <Input
                                type="number"
                                min="0.001"
                                step="0.001"
                                value={form.quantity}
                                onChange={(e) => setForm(prev => ({ ...prev, quantity: e.target.value }))}
                                placeholder="Enter quantity"
                                className="h-12 rounded-xl"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Remarks</Label>
                            <Textarea
                                value={form.remarks}
                                onChange={(e) => setForm(prev => ({ ...prev, remarks: e.target.value }))}
                                placeholder={adjustmentMode === 'REDUCE'
                                    ? 'Optional note for this stock reduction'
                                    : 'Optional note for this stock addition'}
                                className="min-h-28 rounded-xl"
                            />
                        </div>
                    </div>

                    <DialogFooter className="pt-2">
                        <Button variant="outline" onClick={resetAdjustmentState} className="rounded-xl border-slate-200">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleAddInventory}
                            disabled={saving}
                            className={adjustmentMode === 'REDUCE'
                                ? 'rounded-xl border border-red-200 bg-red-100 text-red-700 hover:bg-red-200'
                                : 'rounded-xl bg-slate-900 text-white transition-all hover:bg-slate-800'}
                        >
                            {saving ? 'Saving...' : adjustmentMode === 'REDUCE' ? 'Reduce Stock' : 'Add Inventory'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
                <DialogContent className="max-w-5xl rounded-[24px] border border-slate-200">
                    <DialogHeader>
                        <DialogTitle>Inventory History</DialogTitle>
                        <DialogDescription>
                            {selectedMaterial ? `${selectedMaterial.material_name} (${selectedMaterial.material_code})` : 'Recent stock changes'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                        <table className="w-full min-w-[1080px] text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="p-3 text-left whitespace-nowrap">When</th>
                                    <th className="p-3 text-left whitespace-nowrap">Source</th>
                                    <th className="p-3 text-left whitespace-nowrap">Warehouse</th>
                                    <th className="p-3 text-right whitespace-nowrap">Change</th>
                                    <th className="p-3 text-right whitespace-nowrap">Balance After</th>
                                    <th className="p-3 text-left whitespace-nowrap">Remarks</th>
                                </tr>
                            </thead>
                            <tbody>
                                {historyLoading ? (
                                    <tr><td colSpan={6} className="p-6 text-center text-slate-500">Loading history...</td></tr>
                                ) : history.length === 0 ? (
                                    <tr><td colSpan={6} className="p-6 text-center text-slate-500">No recent movement found</td></tr>
                                ) : history.map(entry => (
                                    <tr key={entry.id} className="hover:bg-gray-50">
                                        <td className="whitespace-nowrap p-3">{new Date(entry.created_at).toLocaleString('en-IN')}</td>
                                        <td className="whitespace-nowrap p-3">{sourceLabels[entry.movement_source] || entry.movement_source}</td>
                                        <td className="whitespace-nowrap p-3">{entry.warehouse_name || '-'}</td>
                                        <td className={`whitespace-nowrap p-3 text-right font-medium ${parseFloat(entry.quantity_change) < 0 ? 'text-red-600' : 'text-green-600'}`}>
                                            {parseFloat(entry.quantity_change) > 0 ? '+' : ''}{formatQty(entry.quantity_change, entry.unit)}
                                        </td>
                                        <td className="whitespace-nowrap p-3 text-right">{formatQty(entry.balance_after, entry.unit)}</td>
                                        <td className="whitespace-nowrap p-3">{entry.remarks || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}

