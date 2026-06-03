'use client'

import { useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { formatDateDisplay, formatDateTimeDisplay, formatLocalDate, todayDateInput } from '@/lib/date-input'

export const API = '/api'

export function todayStr() {
  return todayDateInput()
}

export function daysAgoStr(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return formatLocalDate(date)
}

export function formatDate(value) {
  return formatDateDisplay(value)
}

export function formatDateTime(value) {
  return formatDateTimeDisplay(value)
}

export function formatCurrency(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2
  }).format(Number(value || 0))
}

export function formatQty(value) {
  const numeric = Number(value || 0)
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(3).replace(/\.?0+$/, '')
}

export function buildEmptyLine() {
  return {
    id: null,
    line_no: 0,
    part_name: '',
    item_description: '',
    drawing_no: '',
    material_grade: '',
    quantity: '',
    unit: '',
    estimated_unit_price: '',
    estimated_line_value: 0,
    notes: ''
  }
}

export function buildDraftRfq() {
  return {
    rfq_date: todayStr(),
    customer_id: '',
    customer_name: '',
    contact_person: '',
    phone: '',
    email: '',
    city: '',
    state: '',
    subject: '',
    reference_no: '',
    source: '',
    assigned_to: '',
    priority: 'Medium',
    status: 'RFQ Received',
    status_note: 'RFQ created',
    next_follow_up_date: '',
    quote_due_date: '',
    currency: 'INR',
    remarks: '',
    items: [buildEmptyLine()],
    history: []
  }
}

export function getStatusClasses(status) {
  switch (status) {
    case 'RFQ Received':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    case 'Under Review':
      return 'border-indigo-200 bg-indigo-50 text-indigo-700'
    case 'Quote Pending':
      return 'border-amber-200 bg-amber-50 text-amber-700'
    case 'Quote Sent':
      return 'border-blue-200 bg-blue-50 text-blue-700'
    case 'Follow-up Pending':
      return 'border-orange-200 bg-orange-50 text-orange-700'
    case 'Negotiation':
      return 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700'
    case 'Awaiting Customer Response':
      return 'border-violet-200 bg-violet-50 text-violet-700'
    case 'PO Received':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    case 'Lost':
      return 'border-rose-200 bg-rose-50 text-rose-700'
    case 'Not Feasible / Regret':
      return 'border-slate-200 bg-slate-100 text-slate-700'
    case 'Dropped':
      return 'border-zinc-200 bg-zinc-100 text-zinc-700'
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700'
  }
}

export function getPriorityClasses(priority) {
  switch (priority) {
    case 'Urgent':
      return 'border-red-200 bg-red-50 text-red-700'
    case 'High':
      return 'border-orange-200 bg-orange-50 text-orange-700'
    case 'Medium':
      return 'border-sky-200 bg-sky-50 text-sky-700'
    case 'Low':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700'
  }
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
  clearLabel = 'Clear selection',
  disabled = false,
  className = '',
  dropdownClassName = ''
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
        <div className={`absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg ${dropdownClassName}`.trim()}>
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
                {clearLabel}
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
