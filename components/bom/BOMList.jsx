'use client'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
    Plus, Search, Eye, Edit, FileText, Package, Filter,
    RefreshCw, CheckCircle, XCircle
} from 'lucide-react'
import BOMCreate from './BOMCreate'
import BOMView from './BOMView'
import SearchablePicker from '@/components/ui/SearchablePicker'
import { toast, confirm } from '@/lib/feedback'

export default function BOMList() {
    const [boms, setBoms] = useState([])
    const [customers, setCustomers] = useState([])
    const [loading, setLoading] = useState(true)
    const [view, setView] = useState('list') // 'list', 'create', 'edit', 'view'
    const [selectedBom, setSelectedBom] = useState(null)
    const [preselectedWO, setPreselectedWO] = useState(null)

    // Filters
    const [filters, setFilters] = useState({
        customer_id: '',
        status: '',
        wo_number: ''
    })

    useEffect(() => {
        fetchBOMs()
        fetchCustomers()

        // Check for URL params from Work Order page
        const hash = window.location.hash
        if (hash.includes('?')) {
            const params = new URLSearchParams(hash.split('?')[1])
            const wo_id = params.get('wo_id')
            const wo_number = params.get('wo_number')
            const customer_id = params.get('customer_id')

            if (wo_id) {
                setPreselectedWO({
                    id: parseInt(wo_id),
                    wo_number: wo_number,
                    customer_id: parseInt(customer_id)
                })
                setView('create')
                // Clear the URL params
                window.location.hash = 'bom'
            }
        }
    }, [])

    useEffect(() => {
        fetchBOMs()
    }, [filters])

    const fetchBOMs = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.customer_id) params.set('customer_id', filters.customer_id)
            if (filters.status) params.set('status', filters.status)
            if (filters.wo_number.trim()) params.set('wo_number', filters.wo_number.trim())

            const queryString = params.toString()
            const url = queryString ? `/api/boms?${queryString}` : '/api/boms'
            const res = await fetch(url)
            const contentType = res.headers.get('content-type') || ''

            if (!contentType.includes('application/json')) {
                throw new Error('BOM filter request returned an invalid response')
            }

            const data = await res.json()
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to fetch BOMs')
            }

            setBoms(data.data || [])
        } catch (error) {
            console.error('Error fetching BOMs:', error)
            toast.error(error.message || 'Failed to fetch BOMs')
        }
        setLoading(false)
    }

    const fetchCustomers = async () => {
        try {
            const res = await fetch('/api/customers')
            const data = await res.json()
            if (data.success) setCustomers(data.data || [])
        } catch (error) {
            console.error('Error fetching customers:', error)
        }
    }

    const handleView = (bom) => {
        setSelectedBom(bom)
        setView('view')
    }

    const handleEdit = (bom) => {
        if (bom.doc_status !== 0) {
            toast.info('Only Draft BOMs can be edited')
            return
        }
        setSelectedBom(bom)
        setView('edit')
    }

    const handleCreate = () => {
        setSelectedBom(null)
        setView('create')
    }

    const handleBack = () => {
        setView('list')
        setSelectedBom(null)
        setPreselectedWO(null)
        fetchBOMs()
    }

    const clearFilters = () => {
        setFilters({
            customer_id: '',
            status: '',
            wo_number: ''
        })
    }

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Draft':
                return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Draft</Badge>
            case 'Posted':
                return <Badge className="bg-green-100 text-green-800 border-green-200">Posted</Badge>
            case 'Cancelled':
                return <Badge className="bg-red-100 text-red-800 border-red-200">Cancelled</Badge>
            default:
                return <Badge variant="outline">{status}</Badge>
        }
    }

    // Render different views
    if (view === 'create') {
        return <BOMCreate onBack={handleBack} preselectedWO={preselectedWO} />
    }

    if (view === 'edit') {
        return <BOMCreate editingBom={selectedBom} onBack={handleBack} />
    }

    if (view === 'view') {
        return <BOMView bom={selectedBom} onBack={handleBack} onEdit={() => handleEdit(selectedBom)} />
    }

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <Package size={28} /> Bill of Materials (BOM)
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Manage material requirements for work orders
                    </p>
                </div>
                <Button onClick={handleCreate} className="bg-blue-600 hover:bg-blue-700">
                    <Plus size={18} className="mr-2" /> Create BOM
                </Button>
            </div>

            {/* Filters */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                        <Filter size={16} /> Filters
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-4 gap-4">
                        <div>
                            <SearchablePicker
                                items={customers}
                                value={filters.customer_id || ''}
                                placeholder="All Customers"
                                searchPlaceholder="Search customers"
                                onSelect={(value) => setFilters(prev => ({ ...prev, customer_id: value || '' }))}
                                getLabel={(item) => item.customer_name}
                                getSearchText={(item) => `${item.customer_name || ''} ${item.customer_code || ''}`}
                                getSubtext={(item) => item.customer_code || ''}
                                allowClear
                                clearLabel="Show all customers"
                            />
                        </div>

                        <div>
                            <Select
                                value={filters.status || undefined}
                                onValueChange={(v) => setFilters(prev => ({ ...prev, status: v || '' }))}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Draft">Draft</SelectItem>
                                    <SelectItem value="Posted">Posted</SelectItem>
                                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="relative">
                            <Input
                                value={filters.wo_number}
                                onChange={(e) => setFilters(prev => ({ ...prev, wo_number: e.target.value }))}
                                placeholder="Search WO Number..."
                            />
                            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        </div>

                        <div className="flex gap-2">
                            <Button variant="outline" onClick={clearFilters}>
                                Clear
                            </Button>
                            <Button variant="outline" onClick={fetchBOMs}>
                                <RefreshCw size={16} className="mr-1" /> Refresh
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* BOM List */}
            <Card>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <RefreshCw className="animate-spin text-slate-400" size={24} />
                        </div>
                    ) : boms.length === 0 ? (
                        <div className="text-center py-12 text-slate-500">
                            <Package size={48} className="mx-auto mb-4 text-slate-300" />
                            <p>No BOMs found</p>
                            <Button variant="link" onClick={handleCreate}>
                                Create your first BOM
                            </Button>
                        </div>
                    ) : (
                        <table className="w-full">
                            <thead>
                                <tr className="bg-slate-50 border-b">
                                    <th className="text-left p-4 font-medium text-slate-600">BOM Number</th>
                                    <th className="text-left p-4 font-medium text-slate-600">Work Order</th>
                                    <th className="text-left p-4 font-medium text-slate-600">Customer</th>
                                    <th className="text-center p-4 font-medium text-slate-600">Status</th>
                                    <th className="text-right p-4 font-medium text-slate-600">Total Est. Cost</th>
                                    <th className="text-left p-4 font-medium text-slate-600">Created</th>
                                    <th className="text-center p-4 font-medium text-slate-600">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {boms.map((bom) => (
                                    <tr key={bom.id} className="border-b hover:bg-slate-50 transition-colors">
                                        <td className="p-4">
                                            <div className="font-medium text-blue-600">{bom.bom_number}</div>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-medium">{bom.wo_number}</div>
                                        </td>
                                        <td className="p-4">
                                            <div>{bom.customer_name}</div>
                                        </td>
                                        <td className="p-4 text-center">
                                            {getStatusBadge(bom.status)}
                                        </td>
                                        <td className="p-4 text-right">
                                            {bom.total_with_gst > 0 ? (
                                                <span className="font-medium">
                                                    Rs. {parseFloat(bom.total_with_gst).toLocaleString()}
                                                </span>
                                            ) : (
                                                <span className="text-slate-400">-</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-sm text-slate-500">
                                            {new Date(bom.created_at).toLocaleDateString()}
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center justify-center gap-2">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleView(bom)}
                                                    title="View"
                                                >
                                                    <Eye size={16} />
                                                </Button>
                                                {bom.doc_status === 0 && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleEdit(bom)}
                                                        title="Edit"
                                                    >
                                                        <Edit size={16} />
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </CardContent>
            </Card>

        </div>
    )
}
