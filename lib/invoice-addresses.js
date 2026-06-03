export function getAddressLabel(address, fallback = 'Address') {
  return address?.label?.trim() || fallback
}

export function formatAddressLines(address) {
  if (!address) return []

  const lines = [
    address.address_line1,
    address.address_line2,
    [address.city, address.state].filter(Boolean).join(', '),
    [address.pincode, address.country].filter(Boolean).join(' - ')
  ]

  return lines.map(line => line?.trim()).filter(Boolean)
}

export function formatAddressSummary(address) {
  return formatAddressLines(address).join(', ')
}

export function mapSnapshotToAddress(snapshot, fallbackLabel = 'Address') {
  if (!snapshot) return null

  const hasData = [
    snapshot.address_line1,
    snapshot.address_line2,
    snapshot.city,
    snapshot.state,
    snapshot.pincode,
    snapshot.country
  ].some(Boolean)

  if (!hasData) return null

  return {
    id: snapshot.id || null,
    label: snapshot.label || fallbackLabel,
    address_line1: snapshot.address_line1 || '',
    address_line2: snapshot.address_line2 || '',
    city: snapshot.city || '',
    state: snapshot.state || '',
    pincode: snapshot.pincode || '',
    country: snapshot.country || 'India'
  }
}

export function findAddressById(addresses, addressId) {
  if (!addressId) return null
  return addresses.find(address => String(address.id) === String(addressId)) || null
}

export function getPreferredAddress(addresses, addressId) {
  if (!addresses?.length) return null

  return (
    findAddressById(addresses, addressId) ||
    addresses.find(address => address.is_default) ||
    addresses[0]
  )
}
