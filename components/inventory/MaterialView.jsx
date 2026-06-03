'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Pencil, Package, Hash, Box, Percent, Layers, AlertTriangle } from 'lucide-react'

export default function MaterialView({ materialId, onBack, onEdit }) {
    const [material, setMaterial] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (materialId) fetchMaterial()
    }, [materialId])

    const fetchMaterial = async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/materials/${materialId}`)
            const data = await res.json()
            if (data.success) setMaterial(data.data)
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    if (loading) return <div className="p-8 text-center">Loading...</div>
    if (!material) return <div className="p-8 text-center text-red-500">Material not found</div>

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold">
                            <Package className="text-blue-600" />
                            {material.name}
                        </h1>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="font-mono text-blue-600">{material.material_code}</span>
                            {material.is_active ? (
                                <Badge className="bg-green-100 text-green-800">Active</Badge>
                            ) : (
                                <Badge className="bg-red-100 text-red-800">Inactive</Badge>
                            )}
                        </div>
                    </div>
                </div>
                <Button onClick={() => onEdit(material.id)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Pencil size={16} className="mr-2" /> Edit Material
                </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Basic Info */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Package size={18} className="text-blue-600" /> Basic Info
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Material Code</span>
                            <span className="font-mono font-medium">{material.material_code}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Name</span>
                            <span className="font-medium">{material.name}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Category</span>
                            <Badge variant="outline" className={
                                material.category === 'Raw Material' ? 'bg-blue-50 text-blue-700' :
                                    material.category === 'Consumable' ? 'bg-orange-50 text-orange-700' :
                                        'bg-slate-100'
                            }>{material.category}</Badge>
                        </div>
                    </CardContent>
                </Card>

                {/* Tax & Compliance */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Hash size={18} className="text-green-600" /> Tax & Compliance
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <div className="flex justify-between">
                            <span className="text-slate-500">HSN Code</span>
                            <span className="font-mono font-medium">{material.hsn_code}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">GST Rate</span>
                            <span className="font-medium text-green-600">{material.gst_rate}%</span>
                        </div>
                    </CardContent>
                </Card>

                {/* Unit & Stock */}
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Box size={18} className="text-orange-600" /> Unit & Stock
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Unit of Measure</span>
                            <Badge className="bg-slate-100 text-slate-700">{material.uom}</Badge>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Stockable</span>
                            <span className={material.is_stockable ? 'text-green-600' : 'text-slate-500'}>
                                {material.is_stockable ? 'Yes' : 'No'}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Min Stock Level</span>
                            <span className="font-medium">{material.min_stock_level || 0} {material.uom}</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Description */}
            {material.description && (
                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg">Description / Notes</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-slate-600">{material.description}</p>
                    </CardContent>
                </Card>
            )}

            {/* Metadata */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="py-3">
                    <div className="flex justify-between text-sm text-slate-500">
                        <span>Created: {new Date(material.created_at).toLocaleString('en-IN')}</span>
                        <span>Last Updated: {new Date(material.updated_at).toLocaleString('en-IN')}</span>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
