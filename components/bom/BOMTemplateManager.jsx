'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CopyPlus, Edit3, Loader2, Package, Plus, RefreshCw, Save, Search, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import MaterialAutocomplete from './MaterialAutocomplete'
import { toast, confirm } from '@/lib/feedback'

const emptyItem = () => ({
    material_id: null,
    material_code: '',
    material_name: '',
    hsn_code: '',
    uom: '',
    required_qty: '',
    estimated_rate: '',
    gst_rate: '',
    new_material: null
})

const parseOptionalNumber = (value) => {
    if (value === null || value === undefined || value === '') return null
    const numericValue = Number(value)
    return Number.isFinite(numericValue) ? numericValue : null
}

const parsePositiveNumber = (value) => {
    const numericValue = Number(value)
    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : null
}

const parsePositiveInteger = (value) => {
    const numericValue = Number(value)
    return Number.isInteger(numericValue) && numericValue > 0 ? numericValue : null
}

const formatCurrency = (value) => `Rs. ${Number(value || 0).toLocaleString('en-IN')}`

const formatDate = (value) => {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '-'
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function BOMTemplateManager() {
    const [templates, setTemplates] = useState([])
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [mode, setMode] = useState('list')
    const [editingId, setEditingId] = useState(null)
    const [saving, setSaving] = useState(false)
    const [formData, setFormData] = useState({ template_name: '', description: '' })
    const [items, setItems] = useState([emptyItem()])

    const baseTotal = useMemo(() => (
        items.reduce((sum, item) => sum + ((Number(item.required_qty) || 0) * (Number(item.estimated_rate) || 0)), 0)
    ), [items])

    const filteredTemplates = useMemo(() => {
        const query = search.trim().toLowerCase()
        if (!query) return templates

        return templates.filter((template) => [
            template.template_name,
            template.description,
            template.item_count,
            template.estimated_base_total
        ].some((value) => String(value || '').toLowerCase().includes(query)))
    }, [search, templates])

    const loadTemplates = async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/bom-templates')
            const data = await res.json()
            if (data.success) setTemplates(data.data || [])
            else toast.error(data.error || 'Unable to load BOM templates')
        } catch (error) {
            toast.error(error.message || 'Unable to load BOM templates')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadTemplates()
    }, [])

    const startCreate = () => {
        setEditingId(null)
        setFormData({ template_name: '', description: '' })
        setItems([emptyItem()])
        setMode('form')
    }

    const startEdit = async (templateId) => {
        setLoading(true)
        try {
            const res = await fetch(`/api/bom-templates/${templateId}`)
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to load template')
                return
            }
            const template = data.data
            setEditingId(template.id)
            setFormData({
                template_name: template.template_name || '',
                description: template.description || ''
            })
            setItems((template.items || []).map((item) => ({
                material_id: item.material_id,
                material_code: item.material_code || '',
                material_name: item.material_name || '',
                hsn_code: item.hsn_code || '',
                uom: item.uom || '',
                required_qty: item.required_qty ? Number(item.required_qty).toString() : '',
                estimated_rate: item.estimated_rate ? Number(item.estimated_rate).toString() : '',
                gst_rate: item.gst_rate !== null && item.gst_rate !== undefined ? Number(item.gst_rate).toString() : '',
                new_material: null
            })))
            setMode('form')
        } catch (error) {
            toast.error(error.message || 'Unable to load template')
        } finally {
            setLoading(false)
        }
    }

    const updateItem = (index, field, value) => {
        setItems((prev) => {
            const next = [...prev]
            next[index] = { ...next[index], [field]: value }
            return next
        })
    }

    const handleMaterialSelect = (index, material) => {
        setItems((prev) => {
            const next = [...prev]
            if (!material) {
                next[index] = emptyItem()
                return next
            }
            next[index] = {
                ...next[index],
                material_id: material.material_id || material.id || null,
                material_code: material.material_code || '',
                material_name: material.material_name || material.name || '',
                hsn_code: material.hsn_code || '',
                uom: material.uom || '',
                gst_rate: material.gst_rate !== null && material.gst_rate !== undefined && material.gst_rate !== ''
                    ? String(material.gst_rate)
                    : '',
                new_material: material.new_material || null
            }
            return next
        })
    }

    const saveTemplate = async () => {
        if (!formData.template_name.trim()) {
            toast.info('Template name is required')
            return
        }
        const validItems = items.filter((item) => (parsePositiveInteger(item.material_id) || item.new_material) && parsePositiveNumber(item.required_qty))
        if (!validItems.length) {
            toast.info('Add at least one material with quantity')
            return
        }

        setSaving(true)
        try {
            const payload = {
                ...formData,
                items: validItems.map((item) => ({
                    material_id: parsePositiveInteger(item.material_id),
                    material_code: item.material_code,
                    material_name: item.material_name,
                    hsn_code: item.hsn_code,
                    uom: item.uom || 'Nos',
                    required_qty: parsePositiveNumber(item.required_qty),
                    estimated_rate: parseOptionalNumber(item.estimated_rate),
                    gst_rate: parseOptionalNumber(item.gst_rate),
                    new_material: item.new_material
                }))
            }
            const res = await fetch(editingId ? `/api/bom-templates/${editingId}` : '/api/bom-templates', {
                method: editingId ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to save template')
                return
            }
            toast.success(editingId ? 'BOM template updated' : 'BOM template created')
            setMode('list')
            await loadTemplates()
        } catch (error) {
            toast.error(error.message || 'Unable to save template')
        } finally {
            setSaving(false)
        }
    }

    const deleteTemplate = async (template) => {
        if (!(await confirm({
            title: 'Delete template?',
            message: `Remove "${template.template_name}" from BOM templates?`,
            confirmText: 'Delete'
        }))) return

        try {
            const res = await fetch(`/api/bom-templates/${template.id}`, { method: 'DELETE' })
            const data = await res.json()
            if (!data.success) {
                toast.error(data.error || 'Unable to delete template')
                return
            }
            toast.success('BOM template removed')
            loadTemplates()
        } catch (error) {
            toast.error(error.message || 'Unable to delete template')
        }
    }

    if (loading && mode === 'list') {
        return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin" /></div>
    }

    if (mode === 'form') {
        return (
            <div className="space-y-6 p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button type="button" onClick={() => setMode('list')} className="bg-slate-900 text-white hover:bg-slate-800">
                            <ArrowLeft size={16} className="mr-2" /> Back
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold">{editingId ? 'Edit BOM Template' : 'Create BOM Template'}</h1>
                            <p className="text-slate-500">Reusable material sets for repeated customer work.</p>
                        </div>
                    </div>
                    <Button onClick={saveTemplate} disabled={saving}>
                        {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Save size={16} className="mr-2" />}
                        Save Template
                    </Button>
                </div>

                <Card>
                    <CardContent className="grid gap-5 p-6 md:grid-cols-2">
                        <div>
                            <Label>Template Name *</Label>
                            <Input value={formData.template_name} onChange={(e) => setFormData((prev) => ({ ...prev, template_name: e.target.value }))} placeholder="e.g., Standard pump assembly BOM" />
                        </div>
                        <div className="md:col-span-2">
                            <Label>Description</Label>
                            <Textarea value={formData.description} onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))} placeholder="Where this template is normally used..." />
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-lg"><Package size={18} /> Template Materials</CardTitle>
                            <Button type="button" onClick={() => setItems((prev) => [...prev, emptyItem()])} size="sm">
                                <Plus size={16} className="mr-1" /> Add Material
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[980px] text-sm">
                                <thead>
                                    <tr className="border-b bg-slate-50">
                                        <th className="p-2 text-left w-8">#</th>
                                        <th className="p-2 text-left min-w-[300px]">Material</th>
                                        <th className="p-2 text-left w-28">HSN</th>
                                        <th className="p-2 text-left w-24">Unit</th>
                                        <th className="p-2 text-right w-28">Qty *</th>
                                        <th className="p-2 text-right w-28">Rate</th>
                                        <th className="p-2 text-right w-24">GST %</th>
                                        <th className="p-2 text-right w-32">Amount</th>
                                        <th className="p-2 w-12" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, index) => (
                                        <tr key={index} className="border-b">
                                            <td className="p-2 text-slate-500">{index + 1}</td>
                                            <td className="p-2">
                                                <MaterialAutocomplete
                                                    value={item.material_id ? {
                                                        id: item.material_id,
                                                        name: item.material_name,
                                                        material_code: item.material_code,
                                                        hsn_code: item.hsn_code,
                                                        uom: item.uom
                                                    } : item.material_name ? {
                                                        name: item.material_name,
                                                        material_code: item.material_code,
                                                        isNew: !!item.new_material
                                                    } : null}
                                                    onSelect={(material) => handleMaterialSelect(index, material)}
                                                    placeholder="Search material or create new..."
                                                />
                                            </td>
                                            <td className="p-2 text-slate-600">{item.hsn_code || '-'}</td>
                                            <td className="p-2 text-slate-600">{item.uom || '-'}</td>
                                            <td className="p-2"><Input type="number" min="0" step="0.001" className="text-right" value={item.required_qty} onChange={(e) => updateItem(index, 'required_qty', e.target.value)} /></td>
                                            <td className="p-2"><Input type="number" min="0" step="0.01" className="text-right" value={item.estimated_rate} onChange={(e) => updateItem(index, 'estimated_rate', e.target.value)} placeholder="Optional" /></td>
                                            <td className="p-2"><Input type="number" min="0" step="0.01" className="text-right" value={item.gst_rate} onChange={(e) => updateItem(index, 'gst_rate', e.target.value)} placeholder="GST" /></td>
                                            <td className="p-2 text-right font-semibold">Rs. {((Number(item.required_qty) || 0) * (Number(item.estimated_rate) || 0)).toLocaleString()}</td>
                                            <td className="p-2 text-center">
                                                {items.length > 1 && (
                                                    <button type="button" className="text-red-500 hover:text-red-700" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}>
                                                        <Trash2 size={17} />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-right font-semibold">
                            Template base estimate: Rs. {baseTotal.toLocaleString()}
                        </div>
                    </CardContent>
                </Card>
            </div>
        )
    }

    return (
        <div className="space-y-6 p-6">
            <div className="flex items-center justify-between">
                <div>
                    <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#EEF5EA] px-4 py-2 text-sm font-semibold text-[#49683F]">
                        <CopyPlus size={16} /> Reusable BOM Library
                    </div>
                    <h1 className="text-3xl font-bold">BOM Templates</h1>
                    <p className="text-slate-500">Create standard material sets and load them into new BOMs.</p>
                </div>
                <Button onClick={startCreate}><Plus size={16} className="mr-2" /> New Template</Button>
            </div>

            <Card>
                <CardContent className="p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="relative w-full lg:max-w-xl">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <Input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search template name, description, items, or estimate..."
                                className="h-12 rounded-2xl bg-slate-50 pl-11"
                            />
                        </div>
                        <Button type="button" variant="outline" onClick={loadTemplates} disabled={loading} className="h-12">
                            <RefreshCw size={16} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="overflow-hidden">
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50">
                                    <TableHead className="min-w-[260px] px-6 py-4">Template</TableHead>
                                    <TableHead className="min-w-[360px] px-6 py-4">Description</TableHead>
                                    <TableHead className="px-6 py-4 text-center">Items</TableHead>
                                    <TableHead className="px-6 py-4 text-right">Base Estimate</TableHead>
                                    <TableHead className="px-6 py-4">Updated</TableHead>
                                    <TableHead className="px-6 py-4 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredTemplates.length ? filteredTemplates.map((template) => (
                                    <TableRow key={template.id} className="hover:bg-slate-50/80">
                                        <TableCell className="px-6 py-4">
                                            <div className="font-semibold text-slate-950">{template.template_name}</div>
                                            <div className="mt-1 font-mono text-xs text-[#5E7A56]">TPL-{String(template.id).padStart(4, '0')}</div>
                                        </TableCell>
                                        <TableCell className="px-6 py-4 text-slate-600">
                                            <span className="line-clamp-2">{template.description || 'No description added.'}</span>
                                        </TableCell>
                                        <TableCell className="px-6 py-4 text-center">
                                            <Badge className="bg-[#EEF5EA] text-[#49683F]">{template.item_count || 0} items</Badge>
                                        </TableCell>
                                        <TableCell className="px-6 py-4 text-right font-semibold text-slate-900">
                                            {formatCurrency(template.estimated_base_total)}
                                        </TableCell>
                                        <TableCell className="px-6 py-4 text-slate-600">
                                            {formatDate(template.updated_at || template.created_at)}
                                        </TableCell>
                                        <TableCell className="px-6 py-4">
                                            <div className="flex justify-end gap-2">
                                                <Button type="button" variant="outline" size="sm" onClick={() => startEdit(template.id)}>
                                                    <Edit3 size={14} className="mr-1" /> Edit
                                                </Button>
                                                <Button type="button" variant="outline" size="sm" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => deleteTemplate(template)}>
                                                    <Trash2 size={14} className="mr-1" /> Delete
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={6} className="px-6 py-12 text-center text-slate-500">
                                            {templates.length ? 'No BOM templates match your search.' : 'No BOM templates yet. Create one for repeated customer builds.'}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
