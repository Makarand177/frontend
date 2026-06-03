export function normalizeVehicleNumber(value = '') {
  return String(value || '')
    .toUpperCase()
    .replace(/\s+/g, '')
}
