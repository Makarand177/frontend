'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Package, Search, Plus, Eye, Pencil, Filter, Info } from 'lucide-react'
import { buildApiUrl } from '@/lib/auth-url'

export default function MaterialList({ onNavigate }) {
    const [materials, setMaterials] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('all')
    const [statusFilter, setStatusFilter] = useState('active')

    const categories = ['Raw Material', 'Consumable', 'Hardware']

    async function fetchMaterials() {
        setLoading(true)
        try {
            const url = new URL(buildApiUrl('/api/materials'), window.location.origin)
            if (categoryFilter !== 'all') url.searchParams.set('category', categoryFilter)
            if (statusFilter !== 'all') url.searchParams.set('is_active', String(statusFilter === 'active'))

            const res = await fetch(url.toString())
            const data = await res.json()
            if (data.success) setMaterials(data.data || [])
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    useEffect(() => {
        queueMicrotask(() => {
            fetchMaterials()
        })
    }, [categoryFilter, statusFilter])

    const filteredMaterials = materials.filter(m =>
        search === '' ||
        m.name?.toLowerCase().includes(search.toLowerCase()) ||
        m.material_code?.toLowerCase().includes(search.toLowerCase()) ||
        m.hsn_code?.includes(search)
    )

    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-semibold">
                        <Package className="text-blue-600" /> Material Master
                        <div className="relative group">
                            <Info size={18} className="text-slate-400 cursor-help" />
                            <div className="absolute left-0 top-7 hidden group-hover:block bg-slate-900 text-white text-sm rounded p-3 w-72 z-10 font-normal">
                                <strong>Material Master</strong> is the central repository for all raw materials, consumables, and hardware items used in your operations.
                                <br /><br />
                                Materials added here will be available in BOM creation and other modules.
                            </div>
                        </div>
                    </h1>
                    <p className="text-sm text-muted-foreground">Manage raw materials, consumables and hardware items</p>
                </div>
                <Button onClick={() => onNavigate('material-create')} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Plus size={16} className="mr-2" /> New Material
                </Button>
                </div>
            </div>

            {/* Filters */}
            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-wrap gap-4 items-center">
                    <div className="relative flex-1 min-w-[250px]">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by name, code or HSN..."
                            className="pl-10"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <Filter size={16} className="text-slate-400" />
                        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                            <SelectTrigger className="w-40"><SelectValue placeholder="Category" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Categories</SelectItem>
                                {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                                <SelectItem value="all">All</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </Card>

            {/* Materials Table */}
            <Card className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-4">Code</th>
                                <th className="text-left p-4">Material Name</th>
                                <th className="text-left p-4">Category</th>
                                <th className="text-left p-4">HSN</th>
                                <th className="text-center p-4">UOM</th>
                                <th className="text-center p-4">GST %</th>
                                <th className="text-center p-4">Status</th>
                                <th className="text-center p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {loading ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : filteredMaterials.length === 0 ? (
                                <tr><td colSpan={8} className="p-8 text-center text-slate-500">No materials found</td></tr>
                            ) : filteredMaterials.map(m => (
                                <tr key={m.id} className="hover:bg-gray-50">
                                    <td className="p-4">
                                        <span className="font-mono text-blue-600">{m.material_code}</span>
                                    </td>
                                    <td className="p-4 font-medium">{m.name}</td>
                                    <td className="p-4">
                                        <Badge variant="outline" className={
                                            m.category === 'Raw Material' ? 'bg-blue-50 text-blue-700' :
                                                m.category === 'Consumable' ? 'bg-orange-50 text-orange-700' :
                                                    'bg-slate-100'
                                        }>{m.category}</Badge>
                                    </td>
                                    <td className="p-4 font-mono text-sm">{m.hsn_code}</td>
                                    <td className="p-4 text-center">
                                        <Badge className="bg-slate-100 text-slate-700">{m.uom}</Badge>
                                    </td>
                                    <td className="p-4 text-center text-green-600 font-medium">{m.gst_rate}%</td>
                                    <td className="p-4 text-center">
                                        {m.is_active ? (
                                            <Badge className="bg-green-100 text-green-800">Active</Badge>
                                        ) : (
                                            <Badge className="bg-red-100 text-red-800">Inactive</Badge>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <div className="flex justify-center gap-1">
                                            <Button variant="ghost" size="sm" onClick={() => onNavigate('material-view', m.id)}>
                                                <Eye size={14} />
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={() => onNavigate('material-edit', m.id)}>
                                                <Pencil size={14} />
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t text-sm text-slate-500">
                    Showing {filteredMaterials.length} of {materials.length} materials
                </div>
            </Card>
        </div>
    )
}
