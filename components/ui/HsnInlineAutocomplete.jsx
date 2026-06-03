'use client'
import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Input } from '@/components/ui/input'
import { Loader2, Hash, Search } from 'lucide-react'

// Compact HSN Autocomplete for inline table use
// Usage: <HsnInlineAutocomplete value="8481" onSelect={(hsn) => { hsn.hsn_code, hsn.gst_rate }} />
export default function HsnInlineAutocomplete({ value, onSelect, className, placeholder }) {
    const [query, setQuery] = useState(value || '')
    const [results, setResults] = useState([])
    const [loading, setLoading] = useState(false)
    const [showDropdown, setShowDropdown] = useState(false)
    const dropdownRef = useRef(null)

    // Sync external value
    useEffect(() => {
        setQuery(value || '')
    }, [value])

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

    // Handle click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const handleSelect = (hsn) => {
        setQuery(hsn.hsn_code)
        setShowDropdown(false)
        if (onSelect) {
            onSelect(hsn)
        }
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <div className="relative">
                <Input
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value)
                        setShowDropdown(e.target.value.length >= 2)
                    }}
                    onFocus={() => query.length >= 2 && setShowDropdown(true)}
                    placeholder={placeholder || "HSN"}
                    className={className || "w-28"}
                />
                {loading && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                        <Loader2 size={12} className="animate-spin text-slate-400" />
                    </div>
                )}
            </div>

            {/* Dropdown */}
            <AnimatePresence>
                {showDropdown && query.length >= 2 && (
                    <motion.div
                        key="hsn-inline-menu"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute z-50 mt-1 w-72 overflow-hidden rounded-xl border border-black/[0.06] bg-white shadow-[0_18px_42px_rgba(15,23,42,0.14),0_4px_12px_rgba(15,23,42,0.06)]"
                        style={{ transformOrigin: 'top left' }}
                    >
                        <div className="max-h-56 overflow-y-auto">
                            {results.map((hsn) => (
                                <button
                                    key={hsn.id}
                                    type="button"
                                    onClick={() => handleSelect(hsn)}
                                    className="group flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-[#F4F6F1]"
                                >
                                    <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-[#EFF4EC] text-[#3F5A3A] transition-colors group-hover:bg-[#DEEAD9]">
                                        <Hash className="size-3.5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-[0.85rem] font-semibold text-slate-900">
                                                {hsn.hsn_code}
                                            </span>
                                            <span className="ml-auto rounded-full bg-[#EFF4EC] px-1.5 py-0.5 text-[0.62rem] font-semibold text-[#3F5A3A]">
                                                {hsn.gst_rate}%
                                            </span>
                                        </div>
                                        <p className="mt-0.5 truncate text-[0.72rem] text-slate-500">
                                            {hsn.description}
                                        </p>
                                    </div>
                                </button>
                            ))}

                            {/* Empty state */}
                            {!loading && results.length === 0 && (
                                <div className="flex items-center justify-center gap-2 px-3 py-4 text-center">
                                    <Search className="size-3.5 text-slate-400" />
                                    <span className="text-xs text-slate-500">No HSN found</span>
                                </div>
                            )}

                            {/* Loading */}
                            {loading && results.length === 0 && (
                                <div className="flex items-center justify-center gap-2 px-3 py-4 text-slate-400">
                                    <Loader2 className="size-3.5 animate-spin" />
                                    <span className="text-xs">Searching…</span>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
