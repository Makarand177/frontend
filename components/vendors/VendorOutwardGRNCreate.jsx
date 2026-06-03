'use client'
import { useState, useEffect } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Search, Truck, FileText } from 'lucide-react'
import { findAddressById, formatAddressSummary, getAddressLabel, getPreferredAddress, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import { normalizeVehicleNumber } from '@/lib/vehicle-number'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { formatDecimalInputValue, formatSmartQuantity } from '@/lib/format-number'
import DocumentPageHeader from '@/components/ui/document-page-header'

export default function VendorOutwardGRNCreate({ onSave, onCancel, editMode = false, editingGRN = null }) {
    const [loading, setLoading] = useState(false)
    const [vendors, setVendors] = useState([])
    const [vendorAddresses, setVendorAddresses] = useState([])
    const [loadingVendorAddresses, setLoadingVendorAddresses] = useState(false)
    const [pos, setPos] = useState([])
    const [poSearch, setPoSearch] = useState('')
    const [showPoDropdown, setShowPoDropdown] = useState(false)
    const [formData, setFormData] = useState({
        vendor_id: '', vendor_name: '', po_id: '', po_number: '',
        delivery_address_id: '',
        grn_date: todayDateInput(),
        challan_number: '', vehicle_number: '', eway_bill_number: '', terms_conditions: '', notes: ''
    })
    const [items, setItems] = useState([])

    const buildEditItems = (sourceItems = []) => (
        (sourceItems || []).map(item => ({
            ...item,
            id: item.po_material_item_id || item.po_item_id,
            po_material_item_id: item.po_material_item_id,
            quantity: item.quantity_ordered,
            pending_qty: item.quantity_ordered,
            specifications: item.line_item_description || item.specifications || '',
            quantity_sent: formatDecimalInputValue(item.quantity_sent, '')
        }))
    )

    useEffect(() => {
        fetchVendors()
        if (!editMode) {
            fetchDefaultTerms('vendor_outward_grn').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching vendor outward GRN default terms:', error))
        }
    }, [editMode])

    const loadEditData = () => {
        setFormData({
            vendor_id: String(editingGRN.vendor_id),
            vendor_name: editingGRN.vendor_name,
            po_id: String(editingGRN.po_id),
            po_number: editingGRN.po_number || '',
            delivery_address_id: editingGRN.delivery_address_id ? String(editingGRN.delivery_address_id) : '',
            grn_date: toDateInputValue(editingGRN.grn_date),
            challan_number: editingGRN.challan_number || '',
            vehicle_number: normalizeVehicleNumber(editingGRN.vehicle_number || ''),
            eway_bill_number: editingGRN.eway_bill_number || '',
            terms_conditions: editingGRN.terms_conditions || '',
            notes: editingGRN.notes || ''
        })
        setItems(buildEditItems(editingGRN.items || []))
    }

    useEffect(() => {
        if (!editMode || !editingGRN) return
        loadEditData()
    }, [editMode, editingGRN])

    const fetchVendors = async () => {
        try {
            const res = await fetch('/api/vendors')
            const data = await res.json()
            if (data.success) setVendors(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const fetchVendorAddresses = async (vendorId) => {
        setLoadingVendorAddresses(true)
        try {
            const res = await fetch(`/api/entity-addresses?entity_type=vendor&entity_id=${vendorId}`)
            const data = await res.json()
            const addresses = data.success ? (data.data || []) : []
            setVendorAddresses(addresses)
            setFormData(prev => {
                const defaultAddress = getPreferredAddress(addresses, prev.delivery_address_id)
                return {
                    ...prev,
                    delivery_address_id: prev.delivery_address_id || (defaultAddress?.id ? String(defaultAddress.id) : '')
                }
            })
        } catch (error) {
            console.error('Error fetching vendor addresses:', error)
            setVendorAddresses([])
        } finally {
            setLoadingVendorAddresses(false)
        }
    }

    const searchPOs = async () => {
        if (!formData.vendor_id) return
        try {
            const res = await fetch(`/api/vendor-pos-for-outward-grn?vendor_id=${formData.vendor_id}&search=${poSearch}`)
            const data = await res.json()
            if (data.success) { setPos(data.data || []); setShowPoDropdown(true) }
        } catch (error) { console.error('Error:', error) }
    }

    useEffect(() => { if (poSearch && formData.vendor_id && !editMode) searchPOs() }, [poSearch])

    useEffect(() => {
        if (formData.vendor_id) {
            fetchVendorAddresses(formData.vendor_id)
        }
    }, [formData.vendor_id])

    const handleVendorChange = (vendorId) => {
        const vendor = vendors.find(v => String(v.id) === vendorId)
        setFormData({ ...formData, vendor_id: vendorId, vendor_name: vendor?.vendor_name || '', po_id: '', po_number: '', delivery_address_id: '' })
        setItems([])
        setPoSearch('')
        setVendorAddresses([])
    }

    const handlePOSelect = async (po) => {
        setFormData({ ...formData, po_id: String(po.id), po_number: po.po_number })
        setPoSearch(po.po_number)
        setShowPoDropdown(false)
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/items-for-outward-grn`)
            const data = await res.json()
            if (data.success) setItems(data.data.filter(i => parseFloat(i.pending_qty) > 0).map(i => ({ ...i, quantity_sent: formatDecimalInputValue(i.pending_qty, '') })))
        } catch (error) { console.error('Error:', error) }
    }

    const updateItemQty = (idx, qty) => {
        const newItems = [...items]
        newItems[idx].quantity_sent = Math.min(parseFloat(qty) || 0, parseFloat(newItems[idx].pending_qty))
        setItems(newItems)
    }

    const sendAll = () => {
        setItems(displayedItems.map(i => ({ ...i, quantity_sent: parseFloat(i.pending_qty) })))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!formData.vendor_id || !formData.po_id) { toast.info('Select vendor and PO'); return }
        if (displayedItems.length === 0) { toast.info('No items to send'); return }
        setLoading(true)
        try {
            const url = editMode
                ? `/api/vendor-outward-grn/${editingGRN.id}`
                : '/api/vendor-outward-grn'
            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    items: displayedItems.map(i => ({
                        po_material_item_id: i.po_material_item_id || i.id,
                        item_description: i.item_description,
                        line_item_description: i.line_item_description || i.specifications || '',
                        unit: i.unit,
                        quantity_ordered: i.quantity || i.quantity_ordered,
                        quantity_sent: i.quantity_sent,
                        row_type: i.row_type || 'plain_text',
                        material_id: i.material_id || null,
                        material_code: i.material_code || null,
                        warehouse_id: i.warehouse_id || null
                    }))
                })
            })
            const data = await res.json()
            if (data.success) { toast.success(data.message); onSave() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { console.error('Error:', error); toast.error(error.message || 'Error saving') }
        setLoading(false)
    }

    const currentVendor = vendors.find(v => String(v.id) === String(formData.vendor_id))
    const storedDeliveryAddress = mapSnapshotToAddress(editingGRN ? {
        id: editingGRN.delivery_address_id,
        label: editingGRN.delivery_address_label,
        address_line1: editingGRN.delivery_address_line1,
        address_line2: editingGRN.delivery_address_line2,
        city: editingGRN.delivery_city,
        state: editingGRN.delivery_state,
        pincode: editingGRN.delivery_pincode,
        country: editingGRN.delivery_country
    } : null, 'Delivery Address')
    const fallbackVendorAddress = currentVendor ? mapSnapshotToAddress({
        label: 'Address 1',
        address_line1: currentVendor.address,
        address_line2: '',
        city: currentVendor.city,
        state: currentVendor.state,
        pincode: currentVendor.pincode,
        country: currentVendor.country
    }, 'Address 1') : null
    const vendorAddressOptions = vendorAddresses.length > 0 ? vendorAddresses : [fallbackVendorAddress].filter(Boolean)
    const normalizedVendorAddressOptions = [...vendorAddressOptions]
    if (storedDeliveryAddress && formData.delivery_address_id && !findAddressById(normalizedVendorAddressOptions, formData.delivery_address_id)) {
        normalizedVendorAddressOptions.push({ ...storedDeliveryAddress, id: formData.delivery_address_id })
    }
    const selectedDeliveryAddress =
        findAddressById(normalizedVendorAddressOptions, formData.delivery_address_id) ||
        storedDeliveryAddress ||
        getPreferredAddress(normalizedVendorAddressOptions, formData.delivery_address_id)
    const displayedItems = items.length > 0 ? items : (editMode ? buildEditItems(editingGRN?.items || []) : [])
    const vendorOptions = [...vendors]
    if (editMode && editingGRN?.vendor_id && !vendorOptions.some(v => String(v.id) === String(editingGRN.vendor_id))) {
        vendorOptions.push({ id: editingGRN.vendor_id, vendor_name: editingGRN.vendor_name || `Vendor ${editingGRN.vendor_id}` })
    }

    const renderAddressCard = (address) => (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 min-h-[150px]">
            <div className="flex items-center justify-between gap-3">
                <h4 className="font-semibold text-slate-800">Delivery Address Preview</h4>
                {address?.label && <span className="rounded-md border bg-white px-2 py-1 text-xs">{getAddressLabel(address, 'Delivery Address')}</span>}
            </div>
            {address && formatAddressSummary(address) ? (
                <div className="space-y-1 text-sm text-slate-700">
                    <div className="font-medium text-slate-900">{formData.vendor_name || currentVendor?.vendor_name}</div>
                    <div className="whitespace-pre-line">{formatAddressSummary(address).split(', ').join('\n')}</div>
                    <div>GSTIN: {currentVendor?.gstin || editingGRN?.vendor_gstin || 'N/A'}</div>
                </div>
            ) : (
                <div className="text-sm text-slate-500">Select a delivery address to preview it here.</div>
            )}
        </div>
    )

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <DocumentPageHeader
                onBack={onCancel}
                kicker="Vendor Outward GRN"
                kickerIcon={Truck}
                title={editMode ? `Edit ${editingGRN?.grn_number}` : 'Create Outward GRN'}
                subtitle="Dispatch material to vendors against job-work purchase orders with a cleaner shipping summary, delivery address preview, and draft-first review."
                metrics={[
                    { label: 'Vendor', value: formData.vendor_name || currentVendor?.vendor_name || 'Not selected' },
                    { label: 'Vendor PO', value: formData.po_number || editingGRN?.po_number || 'Not selected' },
                    { label: 'Items to Send', value: `${displayedItems.length}` },
                    { label: 'GRN Date', value: formData.grn_date || 'Not set' }
                ]}
            />

            {/* Vendor & PO Selection */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2"><Truck size={20} /> GRN Details</CardTitle></CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <Label>Vendor *</Label>
                            <div className="mt-1">
                                <SearchablePicker
                                    items={vendorOptions}
                                    value={formData.vendor_id || (editMode && editingGRN?.vendor_id ? String(editingGRN.vendor_id) : '')}
                                    placeholder="Search vendor"
                                    searchPlaceholder="Search vendors"
                                    onSelect={(value) => handleVendorChange(value)}
                                    getLabel={(item) => item.vendor_name}
                                    getSearchText={(item) => `${item.vendor_name || ''} ${item.vendor_code || ''}`}
                                    getSubtext={(item) => item.vendor_code || ''}
                                    disabled={editMode}
                                />
                            </div>
                        </div>
                        <div>
                            <Label>Delivery Address</Label>
                            <Select
                                value={formData.delivery_address_id || (editMode && editingGRN?.delivery_address_id ? String(editingGRN.delivery_address_id) : '')}
                                onValueChange={(value) => setFormData(prev => ({ ...prev, delivery_address_id: value }))}
                                disabled={!(formData.vendor_id || (editMode && editingGRN?.vendor_id))}
                            >
                                <SelectTrigger className="mt-1"><SelectValue placeholder={loadingVendorAddresses ? 'Loading addresses...' : 'Select Delivery Address'} /></SelectTrigger>
                                <SelectContent>
                                    {normalizedVendorAddressOptions.map(address => (
                                        <SelectItem key={address.id || `${address.label}-${address.address_line1 || 'delivery'}`} value={String(address.id || address.label)}>
                                            {getAddressLabel(address, 'Delivery Address')}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="relative">
                            <Label>Select Vendor PO *</Label>
                            {editMode ? (
                                <Input value={formData.po_number || editingGRN?.po_number || ''} disabled className="mt-1" />
                            ) : (
                                <>
                                    <div className="relative mt-1">
                                        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                                        <Input value={poSearch} onChange={(e) => setPoSearch(e.target.value)} placeholder="Search PO..." className="pl-10"
                                            disabled={!formData.vendor_id} onFocus={() => poSearch && setShowPoDropdown(true)} onBlur={() => setTimeout(() => setShowPoDropdown(false), 200)} />
                                    </div>
                                    {showPoDropdown && pos.length > 0 && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                            {pos.map(po => (<div key={po.id} className="p-3 hover:bg-slate-100 cursor-pointer border-b" onClick={() => handlePOSelect(po)}>
                                                <div className="font-medium text-blue-600">{po.po_number}</div>
                                                <div className="text-sm text-slate-500">{po.status} - Job Work with Our Material</div>
                                            </div>))}
                                        </div>
                                    )}
                                    {showPoDropdown && pos.length === 0 && poSearch && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg p-3 text-slate-500 text-sm">
                                            No outward-eligible Vendor POs found. Only job-work POs with pending material to send are available here.
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                        <div>
                            <Label>GRN Date *</Label>
                            <Input type="date" value={formData.grn_date} onChange={(e) => setFormData({ ...formData, grn_date: e.target.value })} className="mt-1" />
                        </div>
                        <div className="md:col-span-3">
                            {renderAddressCard(selectedDeliveryAddress)}
                        </div>
                    </div>
                    {formData.po_id && (
                        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                            Job Work with Our Material: use this outward challan to send material to the vendor before inward receipt.
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Challan & E-Way Bill Details */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2"><FileText size={20} /> Challan & E-Way Bill</CardTitle></CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <Label>Challan Number</Label>
                            <Input value={formData.challan_number} onChange={(e) => setFormData({ ...formData, challan_number: e.target.value })} className="mt-1" placeholder="Enter challan number" />
                        </div>
                        <div>
                            <Label>Vehicle Number</Label>
                            <Input value={formData.vehicle_number} onChange={(e) => setFormData({ ...formData, vehicle_number: normalizeVehicleNumber(e.target.value) })} className="mt-1" placeholder="e.g., MH12AB1234" />
                        </div>
                        <div>
                            <Label>E-Way Bill Number</Label>
                            <Input value={formData.eway_bill_number} onChange={(e) => setFormData({ ...formData, eway_bill_number: e.target.value })} className="mt-1" placeholder="E-Way Bill #" />
                        </div>
                        <div className="md:col-span-3 grid grid-cols-1 xl:grid-cols-2 gap-4">
                            <div>
                                <Label>{DOCUMENT_TERM_LABELS.vendor_outward_grn}</Label>
                                <Textarea value={formData.terms_conditions} onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })} className="mt-1 min-h-[160px]" placeholder="Standard dispatch and accountability terms for material sent to vendor..." />
                            </div>
                            <div>
                                <Label>Internal Notes</Label>
                                <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="mt-1 min-h-[160px]" rows={2} placeholder="Any additional notes..." />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Items to Send */}
            {displayedItems.length > 0 && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Items to Send ({displayedItems.length} items)</CardTitle>
                        <Button type="button" variant="outline" size="sm" onClick={sendAll}>Send All</Button>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-3 text-center w-12">#</th>
                                        <th className="p-3 text-left">Item Code</th>
                                        <th className="p-3 text-left">Description</th>
                                        <th className="p-3 text-center w-20">Unit</th>
                                        <th className="p-3 text-right w-24">Ordered</th>
                                        <th className="p-3 text-right w-24">Already Sent</th>
                                        <th className="p-3 text-right w-24">Pending</th>
                                        <th className="p-3 text-right w-32">Qty to Send *</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {displayedItems.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-gray-50">
                                            <td className="p-3 text-center text-slate-500">{idx + 1}</td>
                                            <td className="p-3 font-medium">{item.item_description}</td>
                                            <td className="p-3 text-slate-600">{item.line_item_description || item.specifications || '-'}</td>
                                            <td className="p-3 text-center">{item.unit}</td>
                                            <td className="p-3 text-right">{formatSmartQuantity(item.quantity || item.quantity_ordered || 0)}</td>
                                            <td className="p-3 text-right text-orange-600">{formatSmartQuantity(item.sent_qty || 0)}</td>
                                            <td className="p-3 text-right text-blue-600 font-semibold">{formatSmartQuantity(item.pending_qty || 0)}</td>
                                            <td className="p-3 text-right">
                                                <Input type="number" step="0.001" value={item.quantity_sent} onChange={(e) => updateItemQty(idx, e.target.value)}
                                                    className="w-28 text-right ml-auto" max={item.pending_qty} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">* GRN will be saved as Draft. You can edit and finalize later.</p>
                    </CardContent>
                </Card>
            )}

            <div className="flex justify-start gap-4 rounded-xl bg-white p-6 shadow-sm">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button type="submit" disabled={loading || displayedItems.length === 0} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{loading ? 'Saving...' : (editMode ? 'Update GRN' : 'Save GRN (Draft)')}</Button>
            </div>
        </form>
    )
}

