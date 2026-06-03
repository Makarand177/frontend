'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip'
import { Info, ArrowLeft } from 'lucide-react'
import HsnAutocomplete from '@/components/ui/HsnAutocomplete'
import { toast, confirm } from '@/lib/feedback'

export default function ItemForm({ editingItem, onClose }) {
    const [formData, setFormData] = useState({
        item_code: '',
        item_name: '',
        item_type: 'Product',
        hsn_id: '',
        hsn_code: '',
        description: '',
        default_uom: 'Nos',
        default_rate: '',
        gst_rate: ''
    })

    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (editingItem) {
            fetchItemDetails()
        } else {
            // Generate next item code for new items
            generateItemCode()
        }
    }, [editingItem])

    const fetchItemDetails = async () => {
        try {
            const response = await fetch(`/api/items/${editingItem.id}`)
            const data = await response.json()
            if (data.success) {
                const item = data.data
                setFormData({
                    item_code: item.item_code || '',
                    item_name: item.item_name || '',
                    item_type: item.item_type || 'Product',
                    hsn_id: item.hsn_id || '',
                    hsn_code: item.hsn_code || '',
                    description: item.description || '',
                    default_uom: item.default_uom || 'Nos',
                    default_rate: item.default_rate || '',
                    gst_rate: item.gst_rate || ''
                })
            }
        } catch (error) {
            console.error('Error fetching item:', error)
        }
    }

    const generateItemCode = async () => {
        try {
            // Just let backend generate it on save
            setFormData(prev => ({ ...prev, item_code: '(Auto-generated)' }))
        } catch (error) {
            console.error('Error generating code:', error)
        }
    }

    const handleHsnSelect = (hsn) => {
        if (hsn) {
            setFormData(prev => ({
                ...prev,
                hsn_id: hsn.id,
                hsn_code: hsn.hsn_code,
                gst_rate: hsn.gst_rate
            }))
        } else {
            setFormData(prev => ({
                ...prev,
                hsn_id: '',
                hsn_code: '',
                gst_rate: ''
            }))
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (loading) return

        if (!formData.item_name) {
            toast.warning('Item Name is required')
            return
        }

        setLoading(true)

        try {
            const url = editingItem
                ? `/api/items/${editingItem.id}`
                : '/api/items'

            const method = editingItem ? 'PUT' : 'POST'

            const dataToSend = {
                item_code: formData.item_code === '(Auto-generated)' ? null : formData.item_code,
                item_name: formData.item_name,
                item_type: formData.item_type,
                hsn_id: formData.hsn_id || null,
                hsn_code: formData.hsn_code || null,
                description: formData.description || null,
                default_uom: formData.default_uom || 'Nos',
                default_rate: formData.default_rate ? parseFloat(formData.default_rate) : null,
                gst_rate: formData.gst_rate ? parseFloat(formData.gst_rate) : null,
                
            }

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dataToSend)
            })

            const data = await response.json()

            if (response.ok && data.success) {
                toast.success(data.message || 'Item saved successfully!')
                onClose()
            } else {
                toast.error(data.error || 'Failed to save item')
            }
        } catch (error) {
            console.error('Error saving item:', error)
            toast.error(error.message)
        }

        setLoading(false)
    }

    const FieldLabel = ({ label, tooltip, required }) => (
        <Label className="flex items-center gap-2 mb-2">
            {label}
            {required && <span className="text-red-500">*</span>}
            {tooltip && (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Info size={14} className="text-slate-400 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                            <p>{tooltip}</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )}
        </Label>
    )

    const uomOptions = ['Nos', 'Pcs', 'Kg', 'Gm', 'Mtr', 'Cm', 'Mm', 'Ltr', 'Ml', 'Set', 'Box', 'Pair', 'Sqm', 'Hour']

    return (
        <Card className="max-h-[90vh] overflow-y-auto">
            <CardHeader>
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={onClose}>
                        <ArrowLeft size={20} />
                    </Button>
                    <CardTitle>{editingItem ? 'Edit Item' : 'Create New Item'}</CardTitle>
                </div>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">

                    {/* Basic Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <FieldLabel
                                label="Item Code"
                                tooltip="Unique code for this item. Auto-generated if left blank."
                            />
                            <Input
                                value={formData.item_code}
                                onChange={(e) => setFormData({ ...formData, item_code: e.target.value })}
                                placeholder="e.g., BUSH-001"
                                disabled={formData.item_code === '(Auto-generated)'}
                                className={formData.item_code === '(Auto-generated)' ? 'bg-slate-100' : ''}
                            />
                        </div>
                        <div>
                            <FieldLabel label="Item Type" />
                            <Select
                                value={formData.item_type}
                                onValueChange={(value) => setFormData({ ...formData, item_type: value })}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Product">Product</SelectItem>
                                    <SelectItem value="Service">Service</SelectItem>
                                    <SelectItem value="Raw Material">Raw Material</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div>
                        <FieldLabel
                            label="Item Name"
                            required
                            tooltip="Full descriptive name of the item."
                        />
                        <Input
                            value={formData.item_name}
                            onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
                            placeholder="e.g., CNC Turned Steel Bush 25mm OD"
                            required
                        />
                    </div>

                    {/* HSN Code Section */}
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                        <FieldLabel
                            label="HSN / SAC Code"
                            tooltip="Search by code (e.g., 8483) or description (e.g., machining). GST rate auto-fills."
                        />
                        <HsnAutocomplete
                            value={formData.hsn_code}
                            onSelect={handleHsnSelect}
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <FieldLabel
                            label="Description"
                            tooltip="Additional details, specifications, or notes about this item."
                        />
                        <Textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Enter item description, specifications..."
                            rows={3}
                        />
                    </div>

                    {/* Defaults */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <FieldLabel
                                label="Default UOM"
                                tooltip="Unit of Measurement used when this item is selected."
                            />
                            <Select
                                value={formData.default_uom}
                                onValueChange={(value) => setFormData({ ...formData, default_uom: value })}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select UOM" />
                                </SelectTrigger>
                                <SelectContent>
                                    {uomOptions.map(uom => (
                                        <SelectItem key={uom} value={uom}>{uom}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <FieldLabel
                                label="Default Rate (Rs.)"
                                tooltip="Default selling price. Can be overridden in Work Order."
                            />
                            <Input
                                type="number"
                                step="0.01"
                                value={formData.default_rate}
                                onChange={(e) => setFormData({ ...formData, default_rate: e.target.value })}
                                placeholder="0.00"
                            />
                        </div>
                        <div>
                            <FieldLabel
                                label="GST Rate (%)"
                                tooltip="Auto-filled from HSN code. Can be manually overridden."
                            />
                            <Input
                                type="number"
                                step="0.01"
                                value={formData.gst_rate}
                                onChange={(e) => setFormData({ ...formData, gst_rate: e.target.value })}
                                placeholder="18"
                                className={formData.hsn_id ? 'bg-green-50 border-green-200' : ''}
                            />
                            {formData.hsn_id && (
                                <p className="text-xs text-green-600 mt-1">Auto-filled from HSN code</p>
                            )}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-4 pt-4 border-t">
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Saving...' : (editingItem ? 'Update Item' : 'Create Item')}
                        </Button>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Cancel
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}

