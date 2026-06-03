import { parseDateInput, toDateInputValue as normalizeDateInputValue } from '@/lib/date-input'

export function toDateInputValue(value) {
  return normalizeDateInputValue(value)
}

function toLocalDate(value) {
  return parseDateInput(value)
}

export function formatDateLabel(value, options = { day: '2-digit', month: 'short', year: 'numeric' }) {
  const localDate = toLocalDate(value)
  if (!localDate) return '-'
  return localDate.toLocaleDateString('en-IN', options)
}

export function isDateOnOrBeforeToday(value) {
  const localDate = toLocalDate(value)
  if (!localDate) return false

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return localDate.getTime() <= today.getTime()
}

export function isDateBeforeToday(value) {
  const localDate = toLocalDate(value)
  if (!localDate) return false

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return localDate.getTime() < today.getTime()
}

export function isDateWithinNextDays(value, daysAhead) {
  const localDate = toLocalDate(value)
  if (!localDate) return false

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const endDate = new Date(today)
  endDate.setDate(endDate.getDate() + daysAhead)

  return localDate.getTime() >= today.getTime() && localDate.getTime() <= endDate.getTime()
}
