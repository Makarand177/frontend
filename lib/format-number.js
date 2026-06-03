function normalizeNumericString(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return ''

  const [whole, fraction] = raw.split('.')
  if (!fraction) return whole

  const trimmedFraction = fraction.replace(/0+$/, '')
  return trimmedFraction ? `${whole}.${trimmedFraction}` : whole
}

export function formatSmartQuantity(value, maximumFractionDigits = 3) {
  const normalized = normalizeNumericString(value)
  if (normalized) return normalized

  const numeric = Number(value || 0)
  if (!Number.isFinite(numeric)) return '0'
  if (Math.abs(numeric - Math.round(numeric)) < 1e-9) return String(Math.round(numeric))

  return numeric
    .toFixed(maximumFractionDigits)
    .replace(/0+$/, '')
    .replace(/\.$/, '')
}

export function formatDecimalInputValue(value, fallback = '') {
  if (value === null || value === undefined || value === '') return fallback
  return formatSmartQuantity(value, 6)
}

export function formatSmartCurrency(value, options = {}) {
  const { trimZeroCents = false } = options
  const numeric = Number(value || 0)
  if (!Number.isFinite(numeric)) return '\u20b90.00'

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: trimZeroCents && Math.abs(numeric - Math.round(numeric)) < 1e-9 ? 0 : 2,
    maximumFractionDigits: 2
  }).format(numeric)
}
