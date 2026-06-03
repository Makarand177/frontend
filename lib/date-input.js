const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DEFAULT_DATE_OPTIONS = { day: '2-digit', month: 'short', year: 'numeric' }
const DEFAULT_DATE_TIME_OPTIONS = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

export function formatLocalDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return ''
  }

  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayDateInput() {
  return formatLocalDate(new Date())
}

export function toDateInputValue(value) {
  if (!value) return ''

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return ''

    if (DATE_ONLY_PATTERN.test(trimmed)) {
      return trimmed
    }
  }

  const parsed = value instanceof Date ? value : new Date(value)
  return Number.isNaN(parsed.getTime()) ? '' : formatLocalDate(parsed)
}

export function parseDateInput(value) {
  const normalized = toDateInputValue(value)
  if (!normalized || !DATE_ONLY_PATTERN.test(normalized)) {
    return null
  }

  const [year, month, day] = normalized.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function addDaysToDateInput(value, days) {
  const parsed = parseDateInput(value)
  const normalizedDays = Number(days)

  if (!parsed || !Number.isFinite(normalizedDays)) {
    return ''
  }

  parsed.setDate(parsed.getDate() + normalizedDays)
  return formatLocalDate(parsed)
}

export function diffDateInputs(laterValue, earlierValue) {
  const later = parseDateInput(laterValue)
  const earlier = parseDateInput(earlierValue)

  if (!later || !earlier) {
    return null
  }

  const laterUtc = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate())
  const earlierUtc = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate())
  return Math.round((laterUtc - earlierUtc) / 86400000)
}

export function formatDateDisplay(value, locale = 'en-IN', options = DEFAULT_DATE_OPTIONS) {
  if (!value) return '-'

  const localDate = parseDateInput(value)
  if (localDate) {
    return localDate.toLocaleDateString(locale, options)
  }

  const parsed = value instanceof Date ? value : new Date(value)
  return Number.isNaN(parsed.getTime()) ? '-' : parsed.toLocaleDateString(locale, options)
}

export function formatDateTimeDisplay(value, locale = 'en-IN', options = DEFAULT_DATE_TIME_OPTIONS) {
  if (!value) return '-'

  const localDate = parseDateInput(value)
  if (localDate) {
    return localDate.toLocaleDateString(locale, DEFAULT_DATE_OPTIONS)
  }

  const parsed = value instanceof Date ? value : new Date(value)
  return Number.isNaN(parsed.getTime()) ? '-' : parsed.toLocaleString(locale, options)
}

export function isDateBeforeTodayValue(value) {
  const localDate = parseDateInput(value) || (value ? new Date(value) : null)
  if (!(localDate instanceof Date) || Number.isNaN(localDate.getTime())) {
    return false
  }

  localDate.setHours(0, 0, 0, 0)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return localDate.getTime() < today.getTime()
}
