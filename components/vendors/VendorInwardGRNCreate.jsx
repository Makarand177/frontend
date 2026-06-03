'use client'
import { useState, useEffect, useRef } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Search, PackageCheck, FileText, Upload, Paperclip, Plus, Trash2 } from 'lucide-react'
import { normalizeVehicleNumber } from '@/lib/vehicle-number'
import { todayDateInput, toDateInputValue } from '@/lib/date-input'
import { openProtectedFile } from '@/lib/auth-url'
import MaterialAutocomplete from '@/components/bom/MaterialAutocomplete'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { formatDecimalInputValue, formatSmartQuantity } from '@/lib/format-number'
import DocumentPageHeader from '@/components/ui/document-page-header'

export default function VendorInwardGRNCreate({ onSave, onCancel, editMode = false, editingGRN = null }) {
    const [loading, setLoading] = useState(false)
    const [vendors, setVendors] = useState([])
    const [pos, setPos] = useState([])
    const [poSearch, setPoSearch] = useState('')
    const [showPoDropdown, setShowPoDropdown] = useState(false)
    const [formData, setFormData] = useState({
        vendor_id: '', vendor_name: '', po_id: '', po_number: '',
        grn_date: todayDateInput(),
        challan_number: '', vehicle_number: '', eway_bill_number: '', challan_attachment_url: '', notes: ''
    })
    const [items, setItems] = useState([])
    const [challanFile, setChallanFile] = useState(null)
    const challanInputRef = useRef(null)
    const [selectedPOType, setSelectedPOType] = useState('job_work_our_material')

    const buildEditItems = (sourceItems = []) => (
        (sourceItems || []).map(item => ({
            ...item,
            id: item.po_item_id,
            quantity: item.quantity_ordered,
            pending_qty: item.quantity_ordered,
            specifications: item.line_item_description || item.specifications || '',
            quantity_received: formatDecimalInputValue(item.quantity_received, ''),
            quantity_short_closed: item.quantity_short_closed || 0,
            shortfall_reason: item.shortfall_reason || ''
        }))
    )

    function loadEditData() {
        setFormData({
            vendor_id: String(editingGRN.vendor_id),
            vendor_name: editingGRN.vendor_name,
            po_id: String(editingGRN.po_id),
            po_number: editingGRN.po_number || '',
            grn_date: toDateInputValue(editingGRN.grn_date),
            challan_number: editingGRN.challan_number || '',
            vehicle_number: normalizeVehicleNumber(editingGRN.vehicle_number || ''),
            eway_bill_number: editingGRN.eway_bill_number || '',
            challan_attachment_url: editingGRN.challan_attachment_url || '',
            notes: editingGRN.notes || ''
        })
        setSelectedPOType(editingGRN.po_fulfillment_type || 'job_work_our_material')
        setItems(buildEditItems(editingGRN.items || []))
    }

    async function fetchVendors() {
        try {
            const res = await fetch('/api/vendors')
            const data = await res.json()
            if (data.success) setVendors(data.data || [])
        } catch (error) { console.error('Error:', error) }
    }

    useEffect(() => {
        queueMicrotask(() => {
            fetchVendors()
        })
    }, [])

    useEffect(() => {
        if (!editMode || !editingGRN) return
        queueMicrotask(() => {
            loadEditData()
        })
    }, [editMode, editingGRN])

    // Use the API that returns inward-eligible VPOs based on fulfillment type and remaining balance
    async function searchPOs() {
        if (!formData.vendor_id) return
        try {
            const res = await fetch(`/api/vendor-pos-for-inward-grn?vendor_id=${formData.vendor_id}&search=${poSearch}`)
            const data = await res.json()
            if (data.success) { setPos(data.data || []); setShowPoDropdown(true) }
        } catch (error) { console.error('Error:', error) }
    }

    useEffect(() => {
        if (poSearch && formData.vendor_id && !editMode) {
            queueMicrotask(() => {
                searchPOs()
            })
        }
    }, [poSearch])

    const handleVendorChange = (vendorId) => {
        const vendor = vendors.find(v => String(v.id) === vendorId)
        setFormData({ ...formData, vendor_id: vendorId, vendor_name: vendor?.vendor_name || '', po_id: '', po_number: '' })
        setItems([])
        setPoSearch('')
        setSelectedPOType('job_work_our_material')
    }

    const handlePOSelect = async (po) => {
        setFormData({ ...formData, po_id: String(po.id), po_number: po.po_number })
        setPoSearch(po.po_number)
        setShowPoDropdown(false)
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/items-for-inward-grn`)
            const data = await res.json()
            if (data.success) {
                setSelectedPOType(data.data?.po?.fulfillment_type || po.fulfillment_type || 'job_work_our_material')
                setItems((data.data?.items || []).filter(i => parseFloat(i.pending_qty) > 0).map(i => ({ ...i, quantity_received: formatDecimalInputValue(i.pending_qty, ''), quantity_short_closed: 0, shortfall_reason: '' })))
            }
        } catch (error) { console.error('Error:', error) }
    }

    const updateItemQty = (idx, qty) => {
        const newItems = [...items]
        const pending = parseFloat(newItems[idx].pending_qty) || 0
        const shortClosed = parseFloat(newItems[idx].quantity_short_closed) || 0
        newItems[idx].quantity_received = newItems[idx].is_unplanned
            ? (parseFloat(qty) || 0)
            : Math.min(parseFloat(qty) || 0, Math.max(0, pending - shortClosed))
        setItems(newItems)
    }

    const updateShortfallQty = (idx, qty) => {
        const newItems = [...items]
        const pending = parseFloat(newItems[idx].pending_qty) || 0
        const received = parseFloat(newItems[idx].quantity_received) || 0
        newItems[idx].quantity_short_closed = Math.min(parseFloat(qty) || 0, Math.max(0, pending - received))
        setItems(newItems)
    }

    const receiveAll = () => {
        setItems(displayedItems.map(i => i.is_unplanned ? i : ({ ...i, quantity_received: parseFloat(i.pending_qty), quantity_short_closed: 0 })))
    }

    const updateItemField = (idx, field, value) => {
        const newItems = [...items]
        newItems[idx][field] = value
        setItems(newItems)
    }

    const handleMaterialSelect = (idx, material) => {
        const newItems = [...items]
        if (!material) {
            newItems[idx] = { ...newItems[idx], row_type: 'plain_text', material_id: null, material_code: '' }
        } else {
            const hasMaterialId = !!material.material_id
            newItems[idx] = {
                ...newItems[idx],
                row_type: hasMaterialId ? 'item_master' : 'plain_text',
                material_id: material.material_id || null,
                material_code: material.material_code || '',
                item_description: material.material_code || material.material_name || '',
                specifications: material.material_name || newItems[idx].specifications || '',
                unit: material.uom || newItems[idx].unit || 'Nos'
            }
        }
        setItems(newItems)
    }

    const addUnplannedItem = () => {
        setItems([
            ...items,
            {
                id: `unplanned-${Date.now()}`,
                is_unplanned: true,
                row_type: 'plain_text',
                material_id: null,
                material_code: '',
                item_description: '',
                specifications: '',
                unit: 'Nos',
                quantity: 0,
                pending_qty: 0,
                received_qty: 0,
                quantity_received: 1,
                quantity_short_closed: 0,
                shortfall_reason: ''
            }
        ])
    }

    const removeItem = (idx) => {
        setItems(items.filter((_, index) => index !== idx))
    }

    const handleFileUpload = async (file) => {
        if (!file) return null

        const formDataUpload = new FormData()
        formDataUpload.append('file', file)
        formDataUpload.append('folder', 'vendor-inward-grn')

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: formDataUpload
            })
            const data = await res.json()
            if (data.success) return data.filePath
        } catch (error) {
            console.error('Error uploading challan file:', error)
        }
        return null
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!formData.vendor_id || !formData.po_id) { toast.info('Select vendor and PO'); return }
        if (displayedItems.length === 0) { toast.info('No items to receive'); return }
        setLoading(true)
        try {
            let challanAttachmentUrl = formData.challan_attachment_url || editingGRN?.challan_attachment_url || null
            if (challanFile) {
                challanAttachmentUrl = await handleFileUpload(challanFile)
            }

            const url = editMode
                ? `/api/vendor-inward-grn/${editingGRN.id}`
                : '/api/vendor-inward-grn'
            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData, challan_attachment_url: challanAttachmentUrl,
                    items: displayedItems.map(i => ({
                        po_item_id: i.is_unplanned ? null : (i.id || i.po_item_id),
                        item_description: i.item_description,
                        line_item_description: i.line_item_description || i.specifications || '',
                        unit: i.unit,
                        quantity_ordered: i.quantity || i.quantity_ordered,
                        quantity_received: i.quantity_received,
                        row_type: i.row_type || 'plain_text',
                        material_id: i.material_id || null,
                        material_code: i.material_code || null,
                        warehouse_id: i.warehouse_id || null,
                        is_unplanned: !!i.is_unplanned,
                        quantity_short_closed: i.quantity_short_closed || 0,
                        shortfall_reason: i.shortfall_reason || ''
                    }))
                })
            })
            const data = await res.json()
            if (data.success) { toast.success(data.message); onSave() } else toast.error(data.error || 'Something went wrong')
        } catch (error) { console.error('Error:', error); toast.error(error.message || 'Error saving') }
        setLoading(false)
    }
    const displayedItems = items.length > 0 ? items : (editMode ? buildEditItems(editingGRN?.items || []) : [])
    const vendorOptions = [...vendors]
    if (editMode && editingGRN?.vendor_id && !vendorOptions.some(v => String(v.id) === String(editingGRN.vendor_id))) {
        vendorOptions.push({ id: editingGRN.vendor_id, vendor_name: editingGRN.vendor_name || `Vendor ${editingGRN.vendor_id}` })
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <DocumentPageHeader
                onBack={onCancel}
                kicker="Vendor Inward GRN"
                kickerIcon={PackageCheck}
                title={editMode ? `Edit ${editingGRN?.grn_number}` : 'Create Inward GRN'}
                subtitle="Receive processed material or vendor-supplied goods with a clearer intake flow, challan capture, and shortfall handling before posting."
                metrics={[
                    { label: 'Vendor', value: formData.vendor_name || 'Not selected' },
                    { label: 'Vendor PO', value: formData.po_number || editingGRN?.po_number || 'Not selected' },
                    { label: 'Items to Receive', value: `${displayedItems.length}` },
                    { label: 'GRN Date', value: formData.grn_date || 'Not set' }
                ]}
            />

            {/* Vendor & PO Selection */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2"><PackageCheck size={20} /> GRN Details</CardTitle></CardHeader>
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
                        <div className="relative">
                            <Label>Select Vendor PO *</Label>
                            {editMode ? (
                                <Input value={formData.po_number || editingGRN?.po_number || ''} disabled className="mt-1" />
                            ) : (
                                <>
                                    <p className="text-xs text-slate-500 mb-1">Job-work POs appear after material is sent. Vendor-own-material POs can be received directly.</p>
                                    <div className="relative">
                                        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                                        <Input value={poSearch} onChange={(e) => setPoSearch(e.target.value)} placeholder="Search PO..." className="pl-10"
                                            disabled={!formData.vendor_id} onFocus={() => poSearch && setShowPoDropdown(true)} onBlur={() => setTimeout(() => setShowPoDropdown(false), 200)} />
                                    </div>
                                    {showPoDropdown && pos.length > 0 && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                            {pos.map(po => (<div key={po.id} className="p-3 hover:bg-slate-100 cursor-pointer border-b" onClick={() => handlePOSelect(po)}>
                                                <div className="font-medium text-blue-600">{po.po_number}</div>
                                                <div className="text-sm text-slate-500">{po.status}</div>
                                            </div>))}
                                        </div>
                                    )}
                                    {showPoDropdown && pos.length === 0 && poSearch && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg p-3 text-slate-500 text-sm">
                                            No inward-eligible Vendor POs found for this vendor.
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                        <div>
                            <Label>GRN Date *</Label>
                            <Input type="date" value={formData.grn_date} onChange={(e) => setFormData({ ...formData, grn_date: e.target.value })} className="mt-1" />
                        </div>
                    </div>
                    {formData.po_id && (
                        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                            {selectedPOType === 'vendor_own_material'
                                ? 'Vendor Own Material PO: Direct inward receipt is allowed without any outward challan from your side.'
                                : 'Job Work with Our Material: Inward receipt is allowed against the quantity already sent to the vendor.'}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Challan & E-Way Bill Details */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2"><FileText size={20} /> Vendor Challan & E-Way Bill</CardTitle></CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <Label>Vendor Challan #</Label>
                            <Input value={formData.challan_number} onChange={(e) => setFormData({ ...formData, challan_number: e.target.value })} className="mt-1" placeholder="Vendor's challan number" />
                        </div>
                        <div>
                            <Label>Vehicle Number</Label>
                            <Input value={formData.vehicle_number} onChange={(e) => setFormData({ ...formData, vehicle_number: normalizeVehicleNumber(e.target.value) })} className="mt-1" placeholder="e.g., MH12AB1234" />
                        </div>
                        <div>
                            <Label>E-Way Bill Number</Label>
                            <Input value={formData.eway_bill_number} onChange={(e) => setFormData({ ...formData, eway_bill_number: e.target.value })} className="mt-1" placeholder="E-Way Bill #" />
                        </div>
                        <div className="md:col-span-3">
                            <Label>Vendor Challan Attachment (PDF / Image)</Label>
                            <div className="mt-1 flex flex-wrap items-center gap-3">
                                <input
                                    type="file"
                                    ref={challanInputRef}
                                    className="hidden"
                                    accept="image/*,.pdf"
                                    onChange={(e) => setChallanFile(e.target.files?.[0] || null)}
                                />
                                <Button type="button" variant="outline" onClick={() => challanInputRef.current?.click()}>
                                    <Upload size={14} className="mr-2" />
                                    {challanFile ? challanFile.name : 'Upload Challan Copy'}
                                </Button>
                                {(formData.challan_attachment_url || editingGRN?.challan_attachment_url) && !challanFile && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            openProtectedFile('vendor-inward-grn', editingGRN.id, 'challan').catch((error) => {
                                                toast.error(`Unable to open challan attachment: ${error.message}`)
                                            })
                                        }}
                                        className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
                                    >
                                        <Paperclip size={14} />
                                        View current attachment
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="md:col-span-3">
                            <Label>Notes</Label>
                            <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="mt-1" rows={2} placeholder="Any additional notes..." />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Items to Receive */}
            {displayedItems.length > 0 && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>Items to Receive ({displayedItems.length} items)</CardTitle>
                        <div className="flex gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={addUnplannedItem}><Plus size={14} className="mr-1" /> Add Byproduct</Button>
                            <Button type="button" variant="outline" size="sm" onClick={receiveAll}>Receive All</Button>
                        </div>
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
                                        <th className="p-3 text-right w-24">Ordered Qty</th>
                                        <th className="p-3 text-right w-24">Already Received</th>
                                        <th className="p-3 text-right w-24">Pending</th>
                                        <th className="p-3 text-right w-32">Qty to Receive *</th>
                                        <th className="p-3 text-right w-32">Shortfall</th>
                                        <th className="p-3 text-left w-48">Reason</th>
                                        <th className="p-3 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {displayedItems.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-gray-50">
                                            <td className="p-3 text-center text-slate-500">{idx + 1}</td>
                                            <td className="p-3 font-medium min-w-[220px]">
                                                {item.is_unplanned ? (
                                                    <Input value={item.item_description} onChange={(e) => updateItemField(idx, 'item_description', e.target.value)} placeholder="Byproduct / item" />
                                                ) : item.item_description}
                                            </td>
                                            <td className="p-3 text-slate-600 min-w-[180px]">
                                                {item.is_unplanned ? (
                                                    <Input value={item.specifications || ''} onChange={(e) => updateItemField(idx, 'specifications', e.target.value)} placeholder="Description" />
                                                ) : (item.line_item_description || item.specifications || '-')}
                                            </td>
                                            <td className="p-3 text-center">
                                                {item.is_unplanned ? (
                                                    <Input value={item.unit || ''} onChange={(e) => updateItemField(idx, 'unit', e.target.value)} className="w-20 text-center" />
                                                ) : item.unit}
                                            </td>
                                            <td className="p-3 text-right text-orange-600">{item.is_unplanned ? '-' : formatSmartQuantity(item.quantity || item.quantity_ordered || 0)}</td>
                                            <td className="p-3 text-right text-green-600">{item.is_unplanned ? '-' : formatSmartQuantity(item.received_qty || 0)}</td>
                                            <td className="p-3 text-right text-blue-600 font-semibold">{item.is_unplanned ? '-' : formatSmartQuantity(item.pending_qty || 0)}</td>
                                            <td className="p-3 text-right">
                                                <Input type="number" step="0.001" value={item.quantity_received} onChange={(e) => updateItemQty(idx, e.target.value)}
                                                    className="w-28 text-right ml-auto" max={item.is_unplanned ? undefined : item.pending_qty} />
                                            </td>
                                            <td className="p-3 text-right">
                                                {item.is_unplanned ? '-' : (
                                                    <Input type="number" step="0.001" value={item.quantity_short_closed || 0} onChange={(e) => updateShortfallQty(idx, e.target.value)}
                                                        className="w-28 text-right ml-auto" max={item.pending_qty} />
                                                )}
                                            </td>
                                            <td className="p-3">
                                                {item.is_unplanned ? '-' : (
                                                    <Input value={item.shortfall_reason || ''} onChange={(e) => updateItemField(idx, 'shortfall_reason', e.target.value)} placeholder="Optional reason" />
                                                )}
                                            </td>
                                            <td className="p-3">
                                                {item.is_unplanned && <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(idx)}><Trash2 size={14} className="text-red-500" /></Button>}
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

