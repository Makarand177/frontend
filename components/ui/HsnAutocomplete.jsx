'use client'
import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Input } from '@/components/ui/input'
import { Search, Loader2, Hash, X } from 'lucide-react'

// HSN Autocomplete Component
// Usage: <HsnAutocomplete onSelect={(hsn) => { ... }} value={formData.hsn_code} />
export default function HsnAutocomplete({ onSelect, value, disabled }) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState([])
    const [loading, setLoading] = useState(false)
    const [showDropdown, setShowDropdown] = useState(false)
    const [selectedHsn, setSelectedHsn] = useState(null)
    const dropdownRef = useRef(null)
    const inputRef = useRef(null)

    // Search HSN on query change
    useEffect(() => {
        const searchHsn = async () => {
            if (query.length < 2) {
                setResults([])
                return
            }
            setLoading(true)
            try {
                const response = await fetch(`/api/hsn/search?q=${encodeURIComponent(query)}`)
                const data = await response.json()
                if (data.success) {
                    setResults(data.data || [])
                }
            } catch (error) {
                console.error('Error searching HSN:', error)
            }
            setLoading(false)
        }

        const debounce = setTimeout(searchHsn, 300)
        return () => clearTimeout(debounce)
    }, [query])

    // Handle click outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    // When value prop changes externally
    useEffect(() => {
        if (value && !selectedHsn) {
            setQuery(value)
        }
    }, [value])

    const handleSelect = (hsn) => {
        setSelectedHsn(hsn)
        setQuery(hsn.hsn_code)
        setShowDropdown(false)
        if (onSelect) {
            onSelect(hsn)
        }
    }

    const handleClear = () => {
        setQuery('')
        setSelectedHsn(null)
        if (onSelect) {
            onSelect(null)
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
                        setShowDropdown(e.target.value.length >= 2)
                        if (e.target.value !== selectedHsn?.hsn_code) {
                            setSelectedHsn(null)
                        }
                    }}
                    onFocus={() => query.length >= 2 && setShowDropdown(true)}
                    placeholder="Search HSN code or description..."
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

            {/* Selected HSN Chip */}
            {selectedHsn && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#A8C5A0]/40 bg-[#EFF4EC] px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2 text-xs">
                        <Hash className="size-3 shrink-0 text-[#3F5A3A]" />
                        <span className="font-mono font-semibold text-[#3F5A3A]">{selectedHsn.hsn_code}</span>
                        <span className="text-slate-400">·</span>
                        <span className="truncate text-slate-600">{selectedHsn.description?.substring(0, 60)}…</span>
                        <span className="ml-1 shrink-0 rounded-full bg-[#A8C5A0] px-2 py-0.5 text-[0.65rem] font-bold text-[#1A1C1E]">
                            {selectedHsn.gst_rate}% GST
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleClear}
                        disabled={disabled}
                        className="flex size-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white hover:text-slate-700 disabled:opacity-40"
                        aria-label="Clear selection"
                    >
                        <X size={12} />
                    </button>
                </div>
            )}

            {/* Dropdown */}
            <AnimatePresence>
                {showDropdown && query.length >= 2 && (
                    <motion.div
                        key="hsn-autocomplete-menu"
                        initial={{ opacity: 0, y: -8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-black/[0.06] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.14),0_6px_18px_rgba(15,23,42,0.06)]"
                        style={{ transformOrigin: 'top center' }}
                    >
                        {(loading || results.length > 0) && (
                            <div className="flex items-center gap-2 border-b border-slate-100 bg-[#FAFAF7] px-4 py-2">
                                <Search className="size-3.5 text-slate-400" />
                                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                    {loading
                                        ? 'Searching…'
                                        : `${results.length} HSN match${results.length === 1 ? '' : 'es'}`}
                                </span>
                            </div>
                        )}

                        <div className="max-h-72 overflow-y-auto">
                            {results.map((hsn) => (
                                <button
                                    key={hsn.id}
                                    type="button"
                                    onClick={() => handleSelect(hsn)}
                                    className="group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F4F6F1]"
                                >
                                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF4EC] text-[#3F5A3A] transition-colors group-hover:bg-[#DEEAD9]">
                                        <Hash className="size-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-[0.93rem] font-semibold text-slate-900">
                                                {hsn.hsn_code}
                                            </span>
                                            {hsn.is_service && (
                                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide text-slate-600">
                                                    SAC
                                                </span>
                                            )}
                                            <span className="ml-auto rounded-full bg-[#EFF4EC] px-2 py-0.5 text-[0.7rem] font-semibold text-[#3F5A3A]">
                                                {hsn.gst_rate}%
                                            </span>
                                        </div>
                                        <p className="mt-0.5 truncate text-[0.83rem] text-slate-600">
                                            {hsn.description}
                                        </p>
                                        {hsn.chapter && (
                                            <p className="mt-0.5 truncate text-[0.7rem] text-slate-400">
                                                {hsn.chapter}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            ))}

                            {/* Empty state */}
                            {!loading && results.length === 0 && (
                                <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
                                    <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-slate-100">
                                        <Search className="size-4 text-slate-400" />
                                    </div>
                                    <p className="text-[0.92rem] font-semibold text-slate-700">
                                        No HSN codes match &ldquo;{query}&rdquo;
                                    </p>
                                    <p className="mt-1 text-[0.78rem] text-slate-500">
                                        Try a different keyword or 4-digit HSN
                                    </p>
                                </div>
                            )}

                            {/* Loading state */}
                            {loading && results.length === 0 && (
                                <div className="flex items-center justify-center gap-2 px-4 py-6 text-slate-400">
                                    <Loader2 className="size-4 animate-spin" />
                                    <span className="text-sm">Searching…</span>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
