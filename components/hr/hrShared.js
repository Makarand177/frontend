'use client'

import { useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { parseDateInput, todayDateInput } from '@/lib/date-input'

export const API = '/api'
export const SHIFT_OPTIONS = [
    { value: 'M', label: 'Morning', shortLabel: 'M' },
    { value: 'AN', label: 'Afternoon', shortLabel: 'AN' },
    { value: 'N', label: 'Night', shortLabel: 'N' }
]
export const WEEKDAY_OPTIONS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const ATTENDANCE_DISPLAY_OPTIONS = [
    { value: 'M', label: 'Morning', shortLabel: 'M', group: 'Shift' },
    { value: 'AN', label: 'Afternoon', shortLabel: 'AN', group: 'Shift' },
    { value: 'N', label: 'Night', shortLabel: 'N', group: 'Shift' },
    { value: 'P', label: 'Present', shortLabel: 'P', group: 'Status' },
    { value: 'A', label: 'Absent', shortLabel: 'A', group: 'Status' },
    { value: 'PL', label: 'Paid Leave', shortLabel: 'PL', group: 'Status' },
    { value: 'LWP', label: 'Leave Without Pay', shortLabel: 'LWP', group: 'Status' },
    { value: 'H', label: 'Holiday', shortLabel: 'H', group: 'Status' },
    { value: 'WO', label: 'Weekly Off', shortLabel: 'WO', group: 'Status' },
    { value: 'HD', label: 'Half Day', shortLabel: 'HD', group: 'Status' }
]

export const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
]

function parseDateLike(value) {
    if (!value) return null
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
    return parseDateInput(value) || (() => {
        const parsed = new Date(String(value).trim())
        return Number.isNaN(parsed.getTime()) ? null : parsed
    })()
}

export function todayStr() {
    return todayDateInput()
}

export function currentMonth() {
    return new Date().getMonth() + 1
}

export function currentYear() {
    return new Date().getFullYear()
}

export function formatDate(value) {
    if (!value) return '-'
    const parsed = parseDateLike(value)
    return parsed ? parsed.toLocaleDateString('en-IN') : '-'
}

export function formatDateTime(value) {
    if (!value) return '-'
    return new Date(value).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    })
}

export function formatCurrency(value) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2
    }).format(Number(value || 0))
}

export function formatQty(value) {
    const numeric = Number(value || 0)
    return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2).replace(/\.?0+$/, '')
}

export function yearOptions() {
    const now = new Date().getFullYear()
    return Array.from({ length: 6 }, (_, index) => now - 2 + index)
}

export function splitCsv(value) {
    return String(value || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
}

export function joinCsv(values) {
    return Array.from(new Set((values || []).map((item) => String(item || '').trim()).filter(Boolean))).join(', ')
}

export function defaultShiftCode(value) {
    const selected = splitCsv(value)
    if (selected.includes('M')) return 'M'
    if (selected.includes('AN')) return 'AN'
    if (selected.includes('N')) return 'N'
    return 'M'
}

export function formatShiftLabel(value) {
    const selected = splitCsv(value)
    return SHIFT_OPTIONS
        .filter((item) => selected.includes(item.value))
        .map((item) => item.label)
        .join(', ')
}

export function ToggleChipGroup({
    title = '',
    helper = '',
    options = [],
    value = '',
    onChange,
    className = '',
    emptyLabel = ''
}) {
    const selectedValues = splitCsv(value)

    function toggle(nextValue) {
        const exists = selectedValues.includes(nextValue)
        const nextValues = exists
            ? selectedValues.filter((item) => item !== nextValue)
            : [...selectedValues, nextValue]
        onChange(joinCsv(nextValues))
    }

    return (
        <div className={className}>
            {title ? <div className="text-sm font-medium text-slate-900">{title}</div> : null}
            {helper ? <div className="mt-1 text-xs text-slate-500">{helper}</div> : null}
            <div className="mt-3 flex flex-wrap gap-2">
                {options.map((option) => {
                    const active = selectedValues.includes(option.value)
                    return (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => toggle(option.value)}
                            className={`rounded-full border px-3 py-2 text-sm font-medium transition ${
                                active
                                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            {option.label}
                        </button>
                    )
                })}
            </div>
            {emptyLabel ? <div className="mt-2 text-xs text-slate-500">{selectedValues.length ? selectedValues.join(', ') : emptyLabel}</div> : null}
        </div>
    )
}

export function SearchablePicker({
    items,
    value,
    placeholder,
    searchPlaceholder,
    onSelect,
    getLabel,
    getSearchText,
    getSubtext,
    allowClear = false,
    disabled = false,
    className = ''
}) {
    const [query, setQuery] = useState('')
    const [open, setOpen] = useState(false)
    const containerRef = useRef(null)
    const selectedItem = items.find((item) => String(item.id) === String(value))
    const normalizedQuery = query.trim().toLowerCase()
    const filteredItems = normalizedQuery
        ? items.filter((item) => getSearchText(item).toLowerCase().includes(normalizedQuery)).slice(0, 30)
        : items.slice(0, 30)
    const displayValue = open ? query : (selectedItem ? getLabel(selectedItem) : query)

    return (
        <div ref={containerRef} className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
                disabled={disabled}
                value={displayValue}
                onChange={(event) => {
                    setQuery(event.target.value)
                    setOpen(true)
                }}
                onFocus={() => {
                    if (disabled) return
                    setQuery(selectedItem ? getLabel(selectedItem) : query)
                    setOpen(true)
                }}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                placeholder={selectedItem ? getLabel(selectedItem) : placeholder}
                className={`bg-white pl-9 ${className}`.trim()}
            />
            {open && !disabled && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2 text-[11px] uppercase tracking-[0.18em] text-slate-400">
                        {searchPlaceholder}
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                        {allowClear && selectedItem && (
                            <button
                                type="button"
                                onMouseDown={() => {
                                    onSelect('', null)
                                    setQuery('')
                                    setOpen(false)
                                }}
                                className="w-full border-b border-slate-100 px-3 py-2.5 text-left text-sm text-slate-500 hover:bg-slate-50"
                            >
                                Clear selection
                            </button>
                        )}
                        {filteredItems.length > 0 ? filteredItems.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onMouseDown={() => {
                                    onSelect(String(item.id), item)
                                    setQuery(getLabel(item))
                                    setOpen(false)
                                }}
                                className="w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 last:border-b-0"
                            >
                                <div className="text-sm font-medium text-slate-800">{getLabel(item)}</div>
                                {getSubtext && getSubtext(item) && <div className="mt-0.5 text-xs text-slate-400">{getSubtext(item)}</div>}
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

export function StatCard({ title, value, helper, tone = 'slate' }) {
    const palette = {
        slate: 'border-slate-200 bg-white text-slate-900',
        blue: 'border-blue-200 bg-blue-50 text-blue-950',
        emerald: 'border-emerald-200 bg-emerald-50 text-emerald-950',
        amber: 'border-amber-200 bg-amber-50 text-amber-950',
        rose: 'border-rose-200 bg-rose-50 text-rose-950'
    }[tone] || 'border-slate-200 bg-white text-slate-900'

    return (
        <div className={`rounded-2xl border p-4 shadow-sm ${palette}`}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{title}</div>
            <div className="mt-2 text-2xl font-semibold">{value}</div>
            {helper ? <div className="mt-1 text-xs text-slate-500">{helper}</div> : null}
        </div>
    )
}
