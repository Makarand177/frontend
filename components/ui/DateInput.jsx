'use client'

import * as React from 'react'
import DatePicker from 'react-datepicker'
import { Calendar } from 'lucide-react'
import 'react-datepicker/dist/react-datepicker.css'

import { cn } from '@/lib/utils'

function isoToDate(iso) {
    if (!iso) return null
    const match = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!match) return null
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
    const date = new Date(year, month - 1, day)
    return Number.isNaN(date.getTime()) ? null : date
}

function dateToIso(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

export function formatDateDDMMYYYY(value, fallback = '-') {
    if (!value) return fallback
    if (typeof value === 'string') {
        const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
        if (match) return `${match[3]}-${match[2]}-${match[1]}`
    }
    const parsed = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(parsed.getTime())) return fallback
    const day = String(parsed.getDate()).padStart(2, '0')
    const month = String(parsed.getMonth() + 1).padStart(2, '0')
    const year = parsed.getFullYear()
    return `${day}-${month}-${year}`
}

export default function DateInput({ value, onChange, className = '', disabled = false, placeholder = 'DD-MM-YYYY', ...rest }) {
    const selected = React.useMemo(() => isoToDate(value), [value])

    const handleChange = (date) => {
        if (typeof onChange !== 'function') return
        onChange(date instanceof Date ? dateToIso(date) : '')
    }

    return (
        <DatePicker
            selected={selected}
            onChange={handleChange}
            disabled={disabled}
            placeholderText={placeholder}
            dateFormat="dd-MM-yyyy"
            autoComplete="off"
            showPopperArrow={false}
            isClearable={!disabled}
            showIcon
            icon={<Calendar size={16} className="text-slate-500" />}
            wrapperClassName="w-full"
            className={cn(
                'flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent py-1 pl-9 pr-8 text-base shadow-xs transition-[color,box-shadow] outline-none',
                'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground',
                'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
                'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
                'disabled:cursor-not-allowed disabled:opacity-50',
                'md:text-sm',
                className
            )}
            {...rest}
        />
    )
}
