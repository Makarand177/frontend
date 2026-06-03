'use client'
import { Fragment, useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Truck, FileText, AlertTriangle, X, Search, Plus } from 'lucide-react'
import { findAddressById, formatAddressSummary, getAddressLabel, getPreferredAddress, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import { formatDecimalInputValue, formatSmartQuantity } from '@/lib/format-number'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { normalizeVehicleNumber } from '@/lib/vehicle-number'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

const getOutwardAllowedQty = (item, restrictToReceived = item?.restrict_to_received_qty) => {
    const orderedPending = parseFloat(item?.quantity_pending || 0)
    const receivedPending = parseFloat(item?.quantity_received_pending || ((parseFloat(item?.quantity_received_total || 0)) - (parseFloat(item?.quantity_delivered_history || 0)))) || 0
    const safeReceivedPending = Math.max(0, receivedPending)
    if (item?.job_type === 'labour_only' && restrictToReceived) {
        return Math.max(0, Math.min(orderedPending, safeReceivedPending))
    }
    return Math.max(0, orderedPending)
}

const buildOutwardClampMessage = (item, maxQty) => {
    const orderedQty = parseFloat(item?.quantity_ordered || 0)
    const totalReceived = parseFloat(item?.quantity_received_total || 0)
    if (item?.job_type === 'labour_only' && item?.restrict_to_received_qty) {
        return `Max quantity is ${formatSmartQuantity(maxQty)} as total ${formatSmartQuantity(totalReceived)} quantity is received from the customer. If you want to ignore this validation uncheck "Restrict to Received Qty" in the right.`
    }
    return `Max quantity is ${formatSmartQuantity(maxQty)} as total line item quantity ordered by customer is ${formatSmartQuantity(orderedQty)}. You cannot exceed it.`
}

export default function CustomerOutwardGRNCreate({ onSave, onCancel, editMode = false, editingGRN = null }) {
    const [loading, setLoading] = useState(false)
    const [customers, setCustomers] = useState([])
    const [customerAddresses, setCustomerAddresses] = useState([])
    const [loadingCustomerAddresses, setLoadingCustomerAddresses] = useState(false)

    // WO Search State
    const [allWorkOrders, setAllWorkOrders] = useState([])
    const [woSearch, setWoSearch] = useState('')
    const [woResults, setWoResults] = useState([])
    const [showWoDropdown, setShowWoDropdown] = useState(false)

    const [selectedWOs, setSelectedWOs] = useState([])
    const [items, setItems] = useState([])

    const [formData, setFormData] = useState({
        customer_id: '', customer_name: '',
        delivery_address_id: '',
        challan_date: todayDateInput(),
        challan_number: '', vehicle_number: '', transporter_name: '', driver_name: '', driver_phone: '', eway_bill_number: '', terms_conditions: '', remarks: ''
    })

    useEffect(() => {
        fetchCustomers()
        if (!editMode) {
            fetchDefaultTerms('customer_outward_grn').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching customer outward GRN default terms:', error))
        }
        if (editMode && editingGRN) loadEditData()
    }, [editMode, editingGRN])

    useEffect(() => {
        if (formData.customer_id) {
            fetchCustomerAddresses(formData.customer_id)
        }
    }, [formData.customer_id])

    const loadEditData = () => {
        setFormData({
            ...formData,
            customer_id: String(editingGRN.customer_id),
            customer_name: editingGRN.customer_name,
            delivery_address_id: editingGRN.delivery_address_id ? String(editingGRN.delivery_address_id) : '',
            challan_date: toDateInputValue(editingGRN.challan_date),
            challan_number: editingGRN.challan_number,
            vehicle_number: normalizeVehicleNumber(editingGRN.vehicle_number || ''),
            transporter_name: editingGRN.transporter_name || '',
            driver_name: editingGRN.driver_name || '',
            driver_phone: editingGRN.driver_phone || '',
            eway_bill_number: editingGRN.e_way_bill_number || '',
            terms_conditions: editingGRN.terms_conditions || '',
            remarks: editingGRN.remarks || ''
        })

        const loadedItems = (editingGRN.items || []).map(i => ({
            ...i,
            id: i.wo_item_id,
            quantity_sent: formatDecimalInputValue(i.sent_quantity, ''),
            quantity_ordered: parseFloat(i.quantity_ordered || 0),
            quantity_received_total: parseFloat(i.quantity_received_total || 0),
            quantity_delivered_history: parseFloat(i.quantity_delivered_history || 0),
            quantity_pending: parseFloat(i.quantity_pending || 0),
            quantity_received_pending: parseFloat(i.quantity_received_pending || 0),
            restrict_to_received_qty: Boolean(i.restrict_to_received_qty),
            clamp_message: ''
        }))
        setItems(loadedItems)

        const uniqueWOs = [...new Set(loadedItems.map(i => i.work_order_id))]
        const woChips = []
        uniqueWOs.forEach(woId => {
            const item = loadedItems.find(i => i.work_order_id === woId)
            if (item) woChips.push({ id: woId, wo_number: item.wo_number, wo_date: item.wo_date || todayDateInput() })
        })
        setSelectedWOs(woChips)
    }

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers?is_active=true')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    const fetchCustomerAddresses = async (customerId) => {
        setLoadingCustomerAddresses(true)
        try {
            const res = await fetch(`/api/entity-addresses?entity_type=customer&entity_id=${customerId}`)
            const data = await res.json()
            const addresses = data.success ? (data.data || []) : []
            setCustomerAddresses(addresses)
            setFormData(prev => {
                const defaultAddress = getPreferredAddress(addresses, prev.delivery_address_id)
                return {
                    ...prev,
                    delivery_address_id: prev.delivery_address_id || (defaultAddress?.id ? String(defaultAddress.id) : '')
                }
            })
        } catch (error) {
            console.error('Error fetching customer addresses:', error)
            setCustomerAddresses([])
        } finally {
            setLoadingCustomerAddresses(false)
        }
    }

    const handleCustomerChange = async (customerId) => {
        const customer = customers.find(c => String(c.id) === customerId)
        setFormData({ ...formData, customer_id: customerId, customer_name: customer?.customer_name || '', delivery_address_id: '' })

        // Reset selections only if NOT in edit mode
        if (!editMode) {
            setSelectedWOs([])
            setItems([])
            setWoSearch('')
            setWoResults([])
        }
        setCustomerAddresses([])

        try {
            const res = await fetch(`/api/workorders?customer_id=${customerId}`)
            const data = await res.json()
            if (data.success) {
                const eligible = data.data.filter(wo => wo.wo_status === 'Posted' && wo.work_status !== 'Fully Delivered')
                setAllWorkOrders(eligible)
            }
        } catch (error) { console.error('Error fetching WOs:', error) }
    }

    const currentCustomer = customers.find(c => String(c.id) === String(formData.customer_id))
    const visibleItems = editMode ? items : items.filter(item => getOutwardAllowedQty(item) > 0.001)
    const selectedCustomerLabel = currentCustomer?.customer_name || formData.customer_name || editingGRN?.customer_name || ''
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
    const fallbackCustomerAddress = currentCustomer ? mapSnapshotToAddress({
        label: 'Address 1',
        address_line1: currentCustomer.address,
        address_line2: '',
        city: currentCustomer.city,
        state: currentCustomer.state,
        pincode: currentCustomer.pincode,
        country: currentCustomer.country
    }, 'Address 1') : null
    const customerAddressOptions = customerAddresses.length > 0 ? customerAddresses : [fallbackCustomerAddress].filter(Boolean)
    const normalizedCustomerAddressOptions = [...customerAddressOptions]
    if (storedDeliveryAddress && formData.delivery_address_id && !findAddressById(normalizedCustomerAddressOptions, formData.delivery_address_id)) {
        normalizedCustomerAddressOptions.push({ ...storedDeliveryAddress, id: formData.delivery_address_id })
    }
    const selectedDeliveryAddress =
        findAddressById(normalizedCustomerAddressOptions, formData.delivery_address_id) ||
        storedDeliveryAddress ||
        getPreferredAddress(normalizedCustomerAddressOptions, formData.delivery_address_id)
    const selectedDeliveryAddressLabel = selectedDeliveryAddress
        ? getAddressLabel(selectedDeliveryAddress, 'Delivery Address')
        : (storedDeliveryAddress ? getAddressLabel(storedDeliveryAddress, 'Delivery Address') : '')

    const renderAddressCard = (address) => (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 min-h-[150px]">
            <div className="flex items-center justify-between gap-3">
                <h4 className="font-semibold text-slate-800">Delivery Address Preview</h4>
                {address?.label && <Badge variant="outline" className="bg-white">{getAddressLabel(address, 'Delivery Address')}</Badge>}
            </div>
            {address && formatAddressSummary(address) ? (
                <div className="space-y-1 text-sm text-slate-700">
                    <div className="font-medium text-slate-900">{formData.customer_name || currentCustomer?.customer_name}</div>
                    <div className="whitespace-pre-line">{formatAddressSummary(address).split(', ').join('\n')}</div>
                    <div>GSTIN: {currentCustomer?.gstin || editingGRN?.customer_gstin || 'N/A'}</div>
                </div>
            ) : (
                <div className="text-sm text-slate-500">Select a delivery address to preview it here.</div>
            )}
        </div>
    )

    const handleSearchWO = (query) => {
        setWoSearch(query)
        if (query.length < 1) {
            setWoResults([])
            setShowWoDropdown(false)
            return
        }

        const lowerQ = query.toLowerCase()
        const results = allWorkOrders.filter(wo =>
            !selectedWOs.find(s => s.id === wo.id) &&
            (wo.wo_number.toLowerCase().includes(lowerQ))
        )
        setWoResults(results)
        setShowWoDropdown(true)
    }

    const selectWO = async (wo) => {
        setWoSearch('')
        setShowWoDropdown(false)

        try {
            const res = await fetch(`/api/customer-outward-grn/wo-status/${wo.id}`)
            const data = await res.json()
            if (data.success) {
                const newItems = data.data.map(item => ({
                    ...item,
                    id: item.id,
                    work_order_id: wo.id,
                    wo_number: wo.wo_number, // Store WO Number
                    quantity_delivered_history: item.quantity_sent,
                    quantity_sent: getOutwardAllowedQty(item),
                    restrict_to_received_qty: item.job_type === 'labour_only',
                    clamp_message: ''
                }))
                const eligibleItems = newItems.filter(item => getOutwardAllowedQty(item) > 0.001)
                if (eligibleItems.length === 0) {
                    toast.info(`All line items in ${wo.wo_number} are already fully sent or have no pending quantity to dispatch.`)
                    return
                }

                setSelectedWOs(prev => [...prev, wo])
                setItems(prev => [...prev, ...eligibleItems])
            }
        } catch (err) { console.error("Error fetching WO status", err) }
    }

    const removeWO = (woId) => {
        setSelectedWOs(prev => prev.filter(w => w.id !== woId))
        setItems(prev => prev.filter(i => i.work_order_id !== woId))
    }

    const removeLineItem = (index) => {
        setItems(prev => prev.filter((_, i) => i !== index))
    }

    const updateItemQty = (idx, qty) => {
        const newItems = [...items]
        const max = getOutwardAllowedQty(newItems[idx])
        const requestedQty = parseFloat(qty) || 0
        const val = Math.min(requestedQty, max)
        newItems[idx].quantity_sent = val
        newItems[idx].clamp_message = requestedQty > max + 0.001
            ? buildOutwardClampMessage(newItems[idx], max)
            : ''
        setItems(newItems)
    }

    const toggleReceivedRestriction = (idx, checked) => {
        const newItems = [...items]
        newItems[idx].restrict_to_received_qty = checked
        const currentQty = parseFloat(newItems[idx].quantity_sent || 0)
        const max = getOutwardAllowedQty(newItems[idx], checked)
        if (currentQty > max + 0.001) {
            newItems[idx].quantity_sent = max
            newItems[idx].clamp_message = checked ? buildOutwardClampMessage(newItems[idx], max) : ''
        } else {
            newItems[idx].clamp_message = ''
        }
        setItems(newItems)
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!formData.customer_id) { toast.info('Select customer'); return }
        const validItems = items.filter(i => i.quantity_sent > 0)
        if (validItems.length === 0) { toast.info('Enter quantity for at least one item'); return }

        // Client-side validation skipped in edit mode if pending not hydrated
        if (!editMode) {
            for (const item of validItems) {
                if (item.quantity_sent > getOutwardAllowedQty(item)) {
                    toast.error(`Cannot send more than allowed quantity for Item ${item.item_code || item.item_description}. Max: ${getOutwardAllowedQty(item)}`)
                    return
                }
            }
        }

        setLoading(true)
        try {
            const url = editMode
                ? `/api/customer-outward-grn/${editingGRN.id}`
                : '/api/customer-outward-grn';

            const method = editMode ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData, items: validItems.map(i => ({
                        work_order_id: i.work_order_id,
                        wo_item_id: i.id || i.wo_item_id,
                        item_id: i.item_id,
                        item_description: i.item_name || i.description || i.item_code || i.item_description,
                        hsn_sac_code: i.hsn_code || i.hsn_sac_code,
                        sent_quantity: i.quantity_sent,
                        restrict_to_received_qty: Boolean(i.restrict_to_received_qty)
                    }))
                })
            })
            const data = await res.json()
            if (data.success) { toast.success(editMode ? 'Challan Updated (Draft)!' : 'Challan Created (Draft)!'); onSave() }
            else toast.error(data.error || 'Something went wrong')
        } catch (error) { console.error('Error:', error); toast.error(error.message || 'Error saving') }
        setLoading(false)
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-6">
                <h1 className="text-2xl font-semibold">{editMode ? `Edit Challan ${editingGRN?.challan_number}` : 'Create Delivery Challan'}</h1>
                <div className="flex gap-3">
                    <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{loading ? 'Saving...' : (editMode ? 'Update Draft' : 'Save Draft')}</Button>
                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><ArrowLeft size={16} className="mr-2" /> Back</Button>
                </div>
            </div>
            </div>

            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2"><Truck size={20} /> Challan Details</CardTitle></CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <Label>Customer *</Label>
                            {editMode ? (
                                <Input
                                    value={selectedCustomerLabel}
                                    disabled
                                    className="bg-slate-50 text-slate-700"
                                />
                            ) : (
                                <SearchablePicker
                                    items={customers}
                                    value={formData.customer_id}
                                    placeholder="Search customer"
                                    searchPlaceholder="Search customers"
                                    onSelect={(value) => handleCustomerChange(value)}
                                    getLabel={(item) => item.customer_name}
                                    getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                                    getSubtext={(item) => item.customer_code || ''}
                                />
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label>Delivery Address</Label>
                            {editMode ? (
                                <Input
                                    value={selectedDeliveryAddressLabel}
                                    disabled
                                    className="bg-slate-50 text-slate-700"
                                    placeholder="Select Delivery Address"
                                />
                            ) : (
                                <SearchablePicker
                                    items={normalizedCustomerAddressOptions}
                                    value={formData.delivery_address_id}
                                    placeholder={loadingCustomerAddresses ? 'Loading addresses...' : 'Search delivery address'}
                                    searchPlaceholder="Search delivery addresses"
                                    onSelect={(value) => setFormData(prev => ({ ...prev, delivery_address_id: value }))}
                                    getValue={(item) => String(item.id || item.label)}
                                    getKey={(item) => String(item.id || `${item.label}-${item.address_line1 || 'delivery'}`)}
                                    getLabel={(item) => getAddressLabel(item, 'Delivery Address')}
                                    getSearchText={(item) => `${item.label || ''} ${item.address_line1 || ''} ${item.city || ''} ${item.state || ''} ${item.pincode || ''}`}
                                    getSubtext={(item) => [item.address_line1, item.city, item.state, item.pincode].filter(Boolean).join(', ')}
                                    disabled={!formData.customer_id || loadingCustomerAddresses}
                                />
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label>Challan Date *</Label>
                            <Input type="date" value={formData.challan_date} onChange={e => setFormData({ ...formData, challan_date: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label>Vehicle No.</Label>
                            <Input value={formData.vehicle_number} onChange={e => setFormData({ ...formData, vehicle_number: normalizeVehicleNumber(e.target.value) })} placeholder="MH12XX1234" />
                        </div>
                        <div className="space-y-2">
                            <Label>Transporter Name</Label>
                            <Input value={formData.transporter_name} onChange={e => setFormData({ ...formData, transporter_name: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label>Driver Name</Label>
                            <Input value={formData.driver_name} onChange={e => setFormData({ ...formData, driver_name: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label>E-Way Bill No.</Label>
                            <Input value={formData.eway_bill_number} onChange={e => setFormData({ ...formData, eway_bill_number: e.target.value })} />
                        </div>
                        <div className="md:col-span-3 grid grid-cols-1 xl:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>{DOCUMENT_TERM_LABELS.customer_outward_grn}</Label>
                                <Textarea value={formData.terms_conditions} onChange={e => setFormData({ ...formData, terms_conditions: e.target.value })} className="min-h-[160px]" placeholder="Standard delivery and receipt terms for customer challans..." />
                            </div>
                            <div className="space-y-2">
                                <Label>Remarks</Label>
                                <Textarea value={formData.remarks} onChange={e => setFormData({ ...formData, remarks: e.target.value })} className="min-h-[160px]" placeholder="Any additional delivery notes..." />
                            </div>
                        </div>
                        <div className="md:col-span-3">
                            {renderAddressCard(selectedDeliveryAddress)}
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2 text-blue-800"><FileText size={20} /> Select Work Orders</CardTitle></CardHeader>
                <CardContent>
                    {selectedWOs.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-4">
                            {selectedWOs.map(wo => (
                                <div key={wo.id} className="bg-blue-100 border border-blue-200 px-3 py-2 rounded-lg flex items-center gap-3">
                                    <div>
                                        <div className="font-bold text-blue-700 text-sm">{wo.wo_number}</div>
                                        <div className="text-xs text-blue-600">{formatDateDisplay(wo.wo_date)}</div>
                                    </div>
                                    {!editMode && <X size={14} className="cursor-pointer text-blue-400 hover:text-red-600" onClick={() => removeWO(wo.id)} />}
                                </div>
                            ))}
                        </div>
                    )}

                    {!editMode && formData.customer_id && (
                        <div className="relative max-w-xl">
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                                <Input
                                    placeholder="Search Work Order Number..."
                                    className="pl-10 bg-white"
                                    value={woSearch}
                                    onChange={(e) => handleSearchWO(e.target.value)}
                                    disabled={allWorkOrders.length === 0}
                                />
                            </div>

                            {showWoDropdown && woResults.length > 0 && (
                                <div className="absolute z-10 w-full bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto mt-1">
                                    {woResults.map(wo => (
                                        <div
                                            key={wo.id}
                                            className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b flex justify-between items-center group"
                                            onClick={() => selectWO(wo)}
                                        >
                                            <div>
                                                <div className="font-medium text-slate-700 group-hover:text-blue-700">{wo.wo_number}</div>
                                                <div className="text-xs text-slate-500">{formatDateDisplay(wo.wo_date)}</div>
                                            </div>
                                            <Plus size={16} className="text-slate-300 group-hover:text-blue-500" />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>

            {visibleItems.length > 0 && (
                <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Items to Deliver ({visibleItems.length} items)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-3 text-left">WO #</th>
                                        <th className="p-3 text-left">Item Details</th>
                                        <th className="p-3 text-right">Ordered</th>
                                        <th className="p-3 text-right text-cyan-700">Total Received</th>
                                        <th className="p-3 text-right text-orange-600">Prev. Sent</th>
                                        <th className="p-3 text-right text-green-600">Pending</th>
                                        <th className="p-3 text-right w-40">Qty to Send</th>
                                        <th className="p-3 text-center w-36">Restrict to Received</th>
                                        <th className="p-3 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {visibleItems.map((item, idx) => {
                                        const actualIndex = items.findIndex((candidate) => candidate === item)
                                        const isOver = !editMode && item.quantity_sent > item.quantity_pending;
                                        return (
                                            <Fragment key={idx}>
                                                <tr className={`hover:bg-gray-50 ${isOver ? 'bg-red-50' : ''}`}>
                                                    <td className="p-3 font-medium text-slate-600 align-top">
                                                        <Badge variant="outline" className="bg-white">{item.wo_number || item.work_order_id}</Badge>
                                                    </td>
                                                    <td className="p-3 align-top">
                                                        <div className="font-medium">{item.item_code || item.item_description}</div>
                                                    </td>
                                                    <td className="p-3 text-right font-medium align-top">{formatSmartQuantity(item.quantity_ordered || 0)}</td>
                                                    <td className="p-3 text-right text-cyan-700 font-medium align-top">
                                                        {formatSmartQuantity(item.quantity_received_total || 0)}
                                                    </td>
                                                    <td className="p-3 text-right text-orange-600 align-top">
                                                        {formatSmartQuantity(item.quantity_delivered_history || 0)}
                                                    </td>
                                                    <td className="p-3 text-right text-green-600 font-bold align-top">{formatSmartQuantity(item.quantity_pending || 0)}</td>
                                                    <td className="p-3 text-right align-top">
                                                        <Input
                                                            type="number"
                                                            step="0.001"
                                                            min="0"
                                                            max={getOutwardAllowedQty(item)}
                                                            value={item.quantity_sent}
                                                            onChange={(e) => updateItemQty(actualIndex, e.target.value)}
                                                            className="w-32 ml-auto text-right"
                                                        />
                                                        <div className="text-xs text-slate-400 text-right mt-0.5">max {formatSmartQuantity(getOutwardAllowedQty(item))}</div>
                                                    </td>
                                                    <td className="p-3 text-center align-top">
                                                        {item.job_type === 'labour_only' ? (
                                                            <label className="inline-flex items-center justify-center gap-2 text-xs text-slate-600">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={Boolean(item.restrict_to_received_qty)}
                                                                    onChange={(e) => toggleReceivedRestriction(actualIndex, e.target.checked)}
                                                                />
                                                                <span>Restrict Qty</span>
                                                            </label>
                                                        ) : (
                                                            <span className="text-xs text-slate-400">-</span>
                                                        )}
                                                    </td>
                                                    <td className="p-3 align-top">
                                                        <button type="button" onClick={() => removeLineItem(actualIndex)} className="text-slate-400 hover:text-red-600">
                                                            <X size={16} />
                                                        </button>
                                                    </td>
                                                </tr>
                                                {item.clamp_message && (
                                                    <tr className="border-b border-t-0">
                                                        <td colSpan={9} className="px-3 pb-3 pt-0">
                                                            <div className="text-xs text-red-600 leading-relaxed">
                                                                {item.clamp_message}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            <div className="flex justify-start gap-4 rounded-xl bg-white p-6 shadow-sm">
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{loading ? 'Saving...' : (editMode ? 'Update Draft' : 'Save Draft')}</Button>
            </div>
        </form>
    )
}

