'use client'

import { useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

export default function SearchablePicker({
  items = [],
  value,
  placeholder = 'Search...',
  searchPlaceholder = 'Search',
  onSelect,
  getLabel,
  getSearchText,
  getSubtext,
  getValue = (item) => item?.id,
  getKey = (item) => getValue(item),
  allowClear = false,
  clearLabel = 'Clear selection',
  requireSelection = false,
  autoSelectExactMatch = true,
  onInvalidSelection,
  disabled = false,
  className = '',
  dropdownClassName = '',
  maxResults = 30
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  const selectedItem = useMemo(
    () => items.find((item) => String(getValue(item)) === String(value)),
    [getValue, items, value]
  )

  const normalizedQuery = query.trim().toLowerCase()
  const filteredItems = useMemo(() => {
    const baseItems = normalizedQuery
      ? items.filter((item) => String(getSearchText ? getSearchText(item) : getLabel(item)).toLowerCase().includes(normalizedQuery))
      : items

    return baseItems.slice(0, maxResults)
  }, [getLabel, getSearchText, items, maxResults, normalizedQuery])

  const displayValue = open ? query : (selectedItem ? getLabel(selectedItem) : query)

  const clearSelection = (typedValue = '') => {
    if (value !== '' && value !== null && value !== undefined) {
      onSelect?.('', null)
    }
    setQuery('')
    if (typedValue) {
      onInvalidSelection?.(typedValue)
    }
  }

  const handleBlur = () => {
    const typedValue = query.trim()

    setTimeout(() => {
      if (requireSelection) {
        if (!typedValue) {
          clearSelection()
          setOpen(false)
          return
        }

        const currentSelectedLabel = selectedItem ? String(getLabel(selectedItem)).trim() : ''
        if (selectedItem && typedValue.toLowerCase() === currentSelectedLabel.toLowerCase()) {
          setQuery(currentSelectedLabel)
          setOpen(false)
          return
        }

        if (autoSelectExactMatch) {
          const exactMatches = items.filter((item) => (
            String(getLabel(item)).trim().toLowerCase() === typedValue.toLowerCase()
          ))

          if (exactMatches.length === 1) {
            const exactItem = exactMatches[0]
            onSelect?.(String(getValue(exactItem)), exactItem)
            setQuery(getLabel(exactItem))
            setOpen(false)
            return
          }
        }

        clearSelection(typedValue)
      }

      setOpen(false)
    }, 150)
  }

  return (
    <div ref={containerRef} className="relative">
      <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <Input
        disabled={disabled}
        value={displayValue}
        onChange={(event) => {
          const nextQuery = event.target.value
          if (requireSelection && selectedItem && nextQuery !== getLabel(selectedItem)) {
            onSelect?.('', null)
          }
          setQuery(nextQuery)
          setOpen(true)
        }}
        onFocus={() => {
          if (disabled) return
          setQuery(selectedItem ? getLabel(selectedItem) : query)
          setOpen(true)
        }}
        onBlur={handleBlur}
        placeholder={selectedItem ? getLabel(selectedItem) : placeholder}
        className={`bg-white pl-10 ${className}`.trim()}
      />
      {open && !disabled && (
        <div className={`absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-xl shadow-slate-950/10 ${dropdownClassName}`.trim()}>
          <div className="border-b border-slate-100 px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            {searchPlaceholder}
          </div>
          <div className="max-h-64 overflow-y-auto">
            {allowClear && selectedItem ? (
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault()
                  onSelect?.('', null)
                  setQuery('')
                  setOpen(false)
                }}
                className="w-full border-b border-slate-100 px-3.5 py-3 text-left text-sm text-slate-500 hover:bg-slate-50"
              >
                {clearLabel}
              </button>
            ) : null}
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => (
                <button
                  key={String(getKey(item))}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault()
                    onSelect?.(String(getValue(item)), item)
                    setQuery(getLabel(item))
                    setOpen(false)
                  }}
                  className="w-full border-b border-slate-100 px-3.5 py-3 text-left hover:bg-slate-50 last:border-b-0"
                >
                  <div className="text-sm font-semibold text-slate-800">{getLabel(item)}</div>
                  {getSubtext && getSubtext(item) ? (
                    <div className="mt-0.5 text-xs text-slate-500">{getSubtext(item)}</div>
                  ) : null}
                </button>
              ))
            ) : (
              <div className="px-3 py-3 text-sm text-slate-400">No matches found</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
