'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowLeft, Save, Package } from 'lucide-react'
import HsnAutocomplete from '@/components/ui/HsnAutocomplete'
import { toast, confirm } from '@/lib/feedback'

export default function MaterialCreate({ editingId, onBack }) {
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [formData, setFormData] = useState({
        name: '',
        hsn_code: '',
        category: 'Raw Material',
        uom: 'NOS',
        gst_rate: 18,
        description: '',
        is_stockable: true,
        min_stock_level: 0
    })

    const categories = ['Raw Material', 'Consumable', 'Hardware']
    const uomOptions = ['KGS', 'NOS', 'MTR', 'LTR', 'SQM', 'CFT', 'SET', 'PKT', 'BOX', 'PCS', 'TONS']

    useEffect(() => {
        if (editingId) loadMaterial()
    }, [editingId])

    const loadMaterial = async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/materials/${editingId}`)
            const data = await res.json()
            if (data.success) {
                setFormData({
                    name: data.data.name || '',
                    hsn_code: data.data.hsn_code || '',
                    category: data.data.category || 'Raw Material',
                    uom: data.data.uom || 'NOS',
                    gst_rate: data.data.gst_rate || 18,
                    description: data.data.description || '',
                    is_stockable: data.data.is_stockable !== false,
                    min_stock_level: data.data.min_stock_level || 0
                })
            }
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    const handleHsnSelect = (hsn) => {
        if (hsn) {
            setFormData(prev => ({
                ...prev,
                hsn_code: hsn.hsn_code,
                gst_rate: hsn.gst_rate || prev.gst_rate
            }))
        }
    }

    const handleSave = async () => {
        if (!formData.name || !formData.uom) {
            toast.warning('Name and UOM are required')
            return
        }

        setSaving(true)
        try {
            const url = editingId
                ? `/api/materials/${editingId}`
                : '/api/materials'

            const res = await fetch(url, {
                method: editingId ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData
                })
            })

            const data = await res.json()
            if (data.success) {
                toast.success(editingId ? 'Material updated successfully!' : 'Material created successfully!')
                onBack()
            } else {
                toast.error(data.error || 'Error saving material')
            }
        } catch (error) {
            console.error('Error:', error)
            toast.error('Error saving material')
        }
        setSaving(false)
    }

    if (loading) return <div className="p-8 text-center">Loading...</div>

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold">
                        <Package className="text-blue-600" />
                        {editingId ? 'Edit Material' : 'Create New Material'}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {editingId ? 'Update material details' : 'Add a new material to the master list'}
                    </p>
                </div>
                <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <ArrowLeft size={16} className="mr-2" /> Back
                </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Basic Information */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg">Basic Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <Label className="mb-2 block">Material Name *</Label>
                            <Input
                                value={formData.name}
                                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                placeholder="e.g., MS Plate 5mm"
                            />
                        </div>

                        <div>
                            <Label className="mb-2 block">HSN Code</Label>
                            <HsnAutocomplete
                                value={formData.hsn_code}
                                onSelect={handleHsnSelect}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className="mb-2 block">Category</Label>
                                <Select
                                    value={formData.category}
                                    onValueChange={(v) => setFormData(prev => ({ ...prev, category: v }))}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label className="mb-2 block">Unit of Measure *</Label>
                                <Select
                                    value={formData.uom}
                                    onValueChange={(v) => setFormData(prev => ({ ...prev, uom: v }))}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {uomOptions.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div>
                            <Label className="mb-2 block">GST Rate (%)</Label>
                            <Input
                                type="number"
                                value={formData.gst_rate}
                                onChange={(e) => setFormData(prev => ({ ...prev, gst_rate: parseFloat(e.target.value) || 0 }))}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Additional Details */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg">Additional Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <Label className="mb-2 block">Description</Label>
                            <Textarea
                                value={formData.description}
                                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                placeholder="Optional description or specifications..."
                                rows={3}
                            />
                        </div>

                        <div>
                            <Label className="mb-2 block">Minimum Stock Level</Label>
                            <Input
                                type="number"
                                value={formData.min_stock_level}
                                onChange={(e) => setFormData(prev => ({ ...prev, min_stock_level: parseFloat(e.target.value) || 0 }))}
                                placeholder="0"
                            />
                            <p className="text-xs text-slate-500 mt-1">Alert when stock falls below this level</p>
                        </div>

                        <div className="flex items-center gap-3 pt-2">
                            <Checkbox
                                id="is_stockable"
                                checked={formData.is_stockable}
                                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_stockable: checked }))}
                            />
                            <Label htmlFor="is_stockable" className="cursor-pointer">
                                Track Inventory Stock
                                <span className="block text-xs text-slate-500">Enable to track stock levels for this material</span>
                            </Label>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Actions */}
            <div className="flex justify-start gap-3 rounded-xl bg-white p-6 shadow-sm">
                <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                <Button onClick={handleSave} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Save size={16} className="mr-2" />
                    {saving ? 'Saving...' : (editingId ? 'Update Material' : 'Create Material')}
                </Button>
            </div>
        </div>
    )
}

