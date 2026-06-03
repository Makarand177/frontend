'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Search, Loader2, Plus, X, Package, ChevronRight } from 'lucide-react'
import HsnAutocomplete from '@/components/ui/HsnAutocomplete'
import { toast, confirm } from '@/lib/feedback'

// Material Autocomplete Component with "Create New" functionality
// Usage: <MaterialAutocomplete onSelect={(material) => { ... }} value={material} />
export default function MaterialAutocomplete({ onSelect, value, disabled, placeholder, showStockInfo = false }) {
    const [query, setQuery] = useState(() => value?.name || '')
    const [results, setResults] = useState([])
    const [loading, setLoading] = useState(false)
    const [showDropdown, setShowDropdown] = useState(false)
    const [selectedMaterial, setSelectedMaterial] = useState(() => value && (value.id || value.name) ? value : null)
    const [showCreateModal, setShowCreateModal] = useState(false)
    const [newMaterial, setNewMaterial] = useState({
        name: '',
        hsn_code: '',
        category: 'Raw Material',
        uom: 'NOS',
        gst_rate: ''
    })
    const dropdownRef = useRef(null)
    const menuRef = useRef(null)
    const inputRef = useRef(null)
    const [menuStyle, setMenuStyle] = useState({ left: 0, top: 0, bottom: 'auto', width: 0, maxHeight: 288 })

    const categories = ['Raw Material', 'Consumable', 'Hardware']
    const uomOptions = ['KGS', 'NOS', 'MTR', 'LTR', 'SQM', 'CFT', 'SET', 'PKT', 'BOX', 'PCS']

    const formatStockQty = (value) => {
        const numericValue = Number(value)
        if (!Number.isFinite(numericValue)) return '0'
        return numericValue.toFixed(3).replace(/\.?0+$/, '')
    }

    const updateDropdownPosition = useCallback(() => {
        if (!dropdownRef.current || typeof window === 'undefined') return
        const rect = dropdownRef.current.getBoundingClientRect()
        const spaceBelow = window.innerHeight - rect.bottom
        const spaceAbove = rect.top
        const openUpward = spaceBelow < 280 && spaceAbove > spaceBelow
        const maxHeight = openUpward
            ? Math.max(180, rect.top - 16)
            : Math.max(180, window.innerHeight - rect.bottom - 16)
        const desiredHeight = Math.min(288, maxHeight)

        setMenuStyle({
            left: rect.left,
            top: openUpward ? 'auto' : rect.bottom + 4,
            bottom: openUpward ? Math.max(8, window.innerHeight - rect.top + 4) : 'auto',
            width: rect.width,
            maxHeight: desiredHeight
        })
    }, [])

    // Search materials on query change
    useEffect(() => {
        const searchMaterials = async () => {
            if (query.length < 2) {
                setResults([])
                return
            }
            setLoading(true)
            try {
                const response = await fetch(`/api/materials/search?q=${encodeURIComponent(query)}`)
                const data = await response.json()
                if (data.success) {
                    setResults(data.data || [])
                }
            } catch (error) {
                console.error('Error searching materials:', error)
            }
            setLoading(false)
        }

        const debounce = setTimeout(searchMaterials, 300)
        return () => clearTimeout(debounce)
    }, [query])

    // Handle click outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            const clickedInsideInput = dropdownRef.current && dropdownRef.current.contains(event.target)
            const clickedInsideMenu = menuRef.current && menuRef.current.contains(event.target)
            if (!clickedInsideInput && !clickedInsideMenu) {
                setShowDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    useEffect(() => {
        if (!showDropdown) return

        updateDropdownPosition()

        const handleReposition = () => updateDropdownPosition()
        window.addEventListener('resize', handleReposition)
        window.addEventListener('scroll', handleReposition, true)

        return () => {
            window.removeEventListener('resize', handleReposition)
            window.removeEventListener('scroll', handleReposition, true)
        }
    }, [showDropdown, updateDropdownPosition])

    const handleSelect = (material) => {
        setSelectedMaterial(material)
        setQuery(material.name)
        setShowDropdown(false)
        if (onSelect) {
            onSelect({
                material_id: material.id,
                material_code: material.material_code,
                material_name: material.name,
                hsn_code: material.hsn_code,
                uom: material.uom,
                gst_rate: material.gst_rate,
                current_stock: material.current_stock ?? 0,
                is_stockable: material.is_stockable !== false
            })
        }
    }

    const handleClear = () => {
        setQuery('')
        setSelectedMaterial(null)
        if (onSelect) {
            onSelect(null)
        }
    }

    const handleOpenCreateModal = () => {
        setNewMaterial({
            name: query, // Pre-fill with search query
            hsn_code: '',
            category: 'Raw Material',
            uom: 'NOS',
            gst_rate: ''
        })
        setShowCreateModal(true)
        setShowDropdown(false)
    }

    const handleCreateMaterial = () => {
        if (!newMaterial.name || !newMaterial.uom) {
            toast.info('Name and UOM are required')
            return
        }

        // Return new material data for organic creation
        if (onSelect) {
            onSelect({
                material_id: null, // Will be created
                new_material: {
                    name: newMaterial.name,
                    hsn_code: newMaterial.hsn_code,
                    category: newMaterial.category,
                    uom: newMaterial.uom,
                    gst_rate: newMaterial.gst_rate
                },
                material_name: newMaterial.name,
                hsn_code: newMaterial.hsn_code,
                uom: newMaterial.uom,
                gst_rate: newMaterial.gst_rate,
                current_stock: 0,
                is_stockable: true
            })
        }

        setQuery(newMaterial.name)
        setSelectedMaterial({ name: newMaterial.name, hsn_code: newMaterial.hsn_code, uom: newMaterial.uom, current_stock: 0, is_stockable: true, isNew: true })
        setShowCreateModal(false)
    }

    const handleHsnSelect = (hsn) => {
        if (hsn) {
            setNewMaterial(prev => ({
                ...prev,
                hsn_code: hsn.hsn_code,
                gst_rate: hsn.gst_rate ?? ''
            }))
        }
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <div className="relative">
                <Input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value)
                        updateDropdownPosition()
                        setShowDropdown(e.target.value.length >= 2)
                        if (e.target.value !== selectedMaterial?.name) {
                            setSelectedMaterial(null)
                        }
                    }}
                    onFocus={() => {
                        updateDropdownPosition()
                        query.length >= 2 && setShowDropdown(true)
                    }}
                    placeholder={placeholder || "Search material by name, code or HSN..."}
                    className="pr-10"
                    disabled={disabled}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                    {loading ? (
                        <Loader2 size={16} className="animate-spin" />
                    ) : (
                        <Search size={16} />
                    )}
                </div>
            </div>

            {/* Selected Material Chip */}
            {selectedMaterial && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-2 rounded-lg border border-[#A8C5A0]/40 bg-[#EFF4EC] px-3 py-1.5 text-xs">
                        <Package className="size-3 text-[#3F5A3A]" />
                        <span className="font-mono font-semibold text-[#3F5A3A]">
                            {selectedMaterial.material_code || 'NEW'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">HSN {selectedMaterial.hsn_code || '—'}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">{selectedMaterial.uom}</span>
                        {showStockInfo && (
                            <>
                                <span className="text-slate-400">&middot;</span>
                                <span className={Number(selectedMaterial.current_stock || 0) < 0 ? 'font-semibold text-red-600' : 'font-semibold text-[#3F5A3A]'}>
                                    {selectedMaterial.is_stockable === false
                                        ? 'Not stocked'
                                        : `Stock ${formatStockQty(selectedMaterial.current_stock)} ${selectedMaterial.uom || ''}`}
                                </span>
                            </>
                        )}
                        {selectedMaterial.isNew && (
                            <span className="ml-1 rounded-full bg-[#A8C5A0] px-1.5 py-0.5 text-[0.62rem] font-bold text-[#1A1C1E]">
                                NEW
                            </span>
                        )}
                    </div>
                    {!disabled && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="flex size-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Clear selection"
                        >
                            <X size={12} />
                        </button>
                    )}
                </div>
            )}

            {/* Dropdown Results */}
            {showDropdown && typeof document !== 'undefined' && createPortal(
                <motion.div
                    ref={menuRef}
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="fixed z-[120] flex flex-col overflow-hidden rounded-xl border border-black/[0.06] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.14),0_6px_18px_rgba(15,23,42,0.06)]"
                        style={{
                            left: menuStyle.left,
                            top: menuStyle.top,
                            bottom: menuStyle.bottom,
                            width: menuStyle.width,
                            maxHeight: menuStyle.maxHeight,
                            transformOrigin: 'top center'
                        }}
                    >
                        {/* Header strip */}
                        {(loading || results.length > 0) && (
                            <div className="flex items-center gap-2 border-b border-slate-100 bg-[#FAFAF7] px-4 py-2">
                                <Search className="size-3.5 text-slate-400" />
                                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                    {loading
                                        ? 'Searching…'
                                        : `${results.length} match${results.length === 1 ? '' : 'es'}`}
                                </span>
                            </div>
                        )}

                        {/* Results list */}
                        <div className="flex-1 overflow-y-auto">
                            {results.map((material) => (
                                <button
                                    key={material.id}
                                    type="button"
                                    onClick={() => handleSelect(material)}
                                    className="group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F4F6F1]"
                                >
                                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF4EC] text-[#3F5A3A] transition-colors group-hover:bg-[#DEEAD9]">
                                        <Package className="size-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-baseline gap-2">
                                            <span className="truncate text-[0.93rem] font-semibold text-slate-900">
                                                {material.name}
                                            </span>
                                            <span className="font-mono text-[0.7rem] text-slate-400">
                                                {material.material_code}
                                            </span>
                                        </div>
                                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[0.78rem] text-slate-500">
                                            <span>HSN <span className="font-mono">{material.hsn_code || '—'}</span></span>
                                            <span className="text-slate-300">·</span>
                                            <span>{material.uom}</span>
                                            <span className="text-slate-300">·</span>
                                            <span className="font-medium text-[#3F5A3A]">
                                                GST {material.gst_rate !== null && material.gst_rate !== undefined && material.gst_rate !== '' ? `${material.gst_rate}%` : '-'}
                                            </span>
                                            {showStockInfo && (
                                                <>
                                                    <span className="text-slate-300">&middot;</span>
                                                    <span className={Number(material.current_stock || 0) < 0 ? 'font-semibold text-red-600' : 'font-semibold text-[#3F5A3A]'}>
                                                        {material.is_stockable === false
                                                            ? 'Not stocked'
                                                            : `Stock ${formatStockQty(material.current_stock)} ${material.uom || ''}`}
                                                    </span>
                                                </>
                                            )}
                                            {material.category && (
                                                <>
                                                    <span className="text-slate-300">·</span>
                                                    <span>{material.category}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            ))}

                            {/* Empty state */}
                            {results.length === 0 && !loading && query.length >= 2 && (
                                <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
                                    <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-slate-100">
                                        <Search className="size-4 text-slate-400" />
                                    </div>
                                    <p className="text-[0.92rem] font-semibold text-slate-700">
                                        No materials match &ldquo;{query}&rdquo;
                                    </p>
                                    <p className="mt-1 text-[0.78rem] text-slate-500">
                                        Create a new material to continue
                                    </p>
                                </div>
                            )}

                            {/* Loading state — only when no results yet */}
                            {loading && results.length === 0 && (
                                <div className="flex items-center justify-center gap-2 px-4 py-6 text-slate-400">
                                    <Loader2 className="size-4 animate-spin" />
                                    <span className="text-sm">Searching…</span>
                                </div>
                            )}
                        </div>

                        {/* Create new CTA — sticky footer */}
                        {query.length >= 2 && (
                            <button
                                type="button"
                                onClick={handleOpenCreateModal}
                                className="group flex shrink-0 items-center gap-3 border-t border-slate-100 bg-gradient-to-r from-[#FAFAF7] to-[#EFF4EC]/60 px-4 py-3 text-left transition-colors hover:from-[#EFF4EC] hover:to-[#DEEAD9]/70"
                            >
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#A8C5A0] text-[#1A1C1E] shadow-sm transition-shadow group-hover:shadow-md">
                                    <Plus className="size-4" strokeWidth={2.5} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="text-[0.92rem] font-semibold text-[#1A1C1E]">
                                        Create &ldquo;{query}&rdquo;
                                    </div>
                                    <div className="text-[0.78rem] text-slate-500">
                                        Add as a new material
                                    </div>
                                </div>
                                <ChevronRight className="ml-auto size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                            </button>
                        )}
                </motion.div>,
                document.body
            )}

            {/* Create New Material Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100]">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold">Create New Material</h3>
                            <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <Label className="mb-2 block">Material Name *</Label>
                                <Input
                                    value={newMaterial.name}
                                    onChange={(e) => setNewMaterial(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder="e.g., MS Plate 5mm"
                                />
                            </div>

                            <div>
                                <Label className="mb-2 block">HSN Code</Label>
                                <HsnAutocomplete
                                    value={newMaterial.hsn_code}
                                    onSelect={handleHsnSelect}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className="mb-2 block">Category</Label>
                                    <Select
                                        value={newMaterial.category}
                                        onValueChange={(v) => setNewMaterial(prev => ({ ...prev, category: v }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="z-[200]">
                                            {categories.map(cat => (
                                                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label className="mb-2 block">Units *</Label>
                                    <Select
                                        value={newMaterial.uom}
                                        onValueChange={(v) => setNewMaterial(prev => ({ ...prev, uom: v }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="z-[200]">
                                            {uomOptions.map(uom => (
                                                <SelectItem key={uom} value={uom}>{uom}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div>
                                <Label className="mb-2 block">GST Rate (%)</Label>
                                <Input
                                    type="number"
                                    value={newMaterial.gst_rate}
                                    onChange={(e) => setNewMaterial(prev => ({ ...prev, gst_rate: e.target.value }))}
                                    placeholder="GST"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                                Cancel
                            </Button>
                            <Button onClick={handleCreateMaterial} className="bg-green-600 hover:bg-green-700">
                                <Plus size={16} className="mr-1" /> Create & Select
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
