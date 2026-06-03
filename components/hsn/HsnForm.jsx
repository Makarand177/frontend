'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { toast, confirm } from '@/lib/feedback'

export default function HsnForm({ editingHsn, onClose }) {
    const [formData, setFormData] = useState({
        hsn_code: '',
        description: '',
        chapter: '',
        gst_rate: '',
        is_service: false
    })
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (editingHsn) {
            setFormData({
                hsn_code: editingHsn.hsn_code || '',
                description: editingHsn.description || '',
                chapter: editingHsn.chapter || '',
                gst_rate: editingHsn.gst_rate || '',
                is_service: editingHsn.is_service || false
            })
        }
    }, [editingHsn])

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (loading) return

        // Validation
        if (!formData.hsn_code || formData.hsn_code.length < 2) {
            toast.warning('HSN code must be at least 2 digits')
            return
        }
        if (!formData.description) {
            toast.warning('Description is required')
            return
        }
        if (!formData.gst_rate && formData.gst_rate !== 0) {
            toast.warning('GST rate is required')
            return
        }

        setLoading(true)

        try {
            const url = editingHsn
                ? `/api/hsn/${editingHsn.id}`
                : '/api/hsn'
            const method = editingHsn ? 'PUT' : 'POST'

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    gst_rate: parseFloat(formData.gst_rate),
                    
                })
            })

            const data = await response.json()

            if (data.success) {
                toast.success(editingHsn ? 'HSN code updated successfully!' : 'HSN code created successfully!')
                onClose()
            } else {
                toast.error(data.error || 'Unknown error')
            }
        } catch (error) {
            console.error('Error saving HSN:', error)
            toast.error(error.message)
        }
        setLoading(false)
    }

    const handleCancel = () => {
        if (typeof onClose === 'function') {
            onClose()
        } else {
            window.location.hash = 'hsn'
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>{editingHsn ? 'Edit HSN Code' : 'Add New HSN Code'}</CardTitle>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* HSN/SAC Code */}
                        <div>
                            <Label className="mb-2 block">HSN/SAC Code *</Label>
                            <Input
                                value={formData.hsn_code}
                                onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                                placeholder="e.g., 84213920 or 9988"
                                className="font-mono"
                                maxLength={8}
                                required
                            />
                            <p className="text-xs text-slate-500 mt-1">
                                2-8 digit code. HSN for goods, SAC for services.
                            </p>
                        </div>

                        {/* GST Rate */}
                        <div>
                            <Label className="mb-2 block">GST Rate (%) *</Label>
                            <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="28"
                                value={formData.gst_rate}
                                onChange={(e) => setFormData({ ...formData, gst_rate: e.target.value })}
                                placeholder="e.g., 18"
                                required
                            />
                            <p className="text-xs text-slate-500 mt-1">
                                Common rates: 0%, 5%, 12%, 18%, 28%
                            </p>
                        </div>
                    </div>

                    {/* Chapter */}
                    <div>
                        <Label className="mb-2 block">Chapter/Category</Label>
                        <Input
                            value={formData.chapter}
                            onChange={(e) => setFormData({ ...formData, chapter: e.target.value })}
                            placeholder="e.g., Chapter 84 - Machinery"
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <Label className="mb-2 block">Description *</Label>
                        <Textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Enter product/service description..."
                            rows={3}
                            required
                        />
                    </div>

                    {/* Is Service */}
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="is_service"
                            checked={formData.is_service}
                            onCheckedChange={(checked) => setFormData({ ...formData, is_service: checked })}
                        />
                        <Label htmlFor="is_service" className="cursor-pointer">
                            This is a Service (SAC code)
                        </Label>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-4 pt-4 border-t">
                        <Button type="button" variant="outline" onClick={handleCancel}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Saving...' : (editingHsn ? 'Update HSN' : 'Create HSN')}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}

