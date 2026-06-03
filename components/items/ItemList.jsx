'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { RefreshCw, Pencil, Eye, Package, Search } from 'lucide-react'
import ItemForm from './ItemForm'
import ItemView from './ItemView'
import { toast, confirm } from '@/lib/feedback'

export default function ItemList() {
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(false)
    const [showForm, setShowForm] = useState(false)
    const [showView, setShowView] = useState(false)
    const [editingItem, setEditingItem] = useState(null)
    const [viewingItem, setViewingItem] = useState(null)
    const [searchQuery, setSearchQuery] = useState('')

    // Fetch items on mount only
    useEffect(() => {
        fetchItems()
    }, [])

    // Handle hash-based routing separately
    useEffect(() => {
        const handleHashChange = () => {
            const hash = window.location.hash
            if (hash.startsWith('#items/')) {
                const parts = hash.replace('#items/', '').split('/')
                const id = parts[0]
                const action = parts[1]

                if (id === 'new') {
                    setEditingItem(null)
                    setShowForm(true)
                    setShowView(false)
                } else if (action === 'edit') {
                    // Fetch item directly for edit
                    fetchItemForEdit(id)
                } else if (id) {
                    // Fetch item directly for view
                    fetchItemForView(id)
                }
            } else if (hash === '#items' || hash === '') {
                setShowForm(false)
                setShowView(false)
                setEditingItem(null)
                setViewingItem(null)
            }
        }

        handleHashChange()
        window.addEventListener('hashchange', handleHashChange)
        return () => window.removeEventListener('hashchange', handleHashChange)
    }, [])

    const fetchItemForEdit = async (id) => {
        try {
            const response = await fetch(`/api/items/${id}`)
            const data = await response.json()
            if (data.success) {
                setEditingItem(data.data)
                setShowForm(true)
                setShowView(false)
            }
        } catch (error) {
            console.error('Error fetching item:', error)
        }
    }

    const fetchItemForView = async (id) => {
        try {
            const response = await fetch(`/api/items/${id}`)
            const data = await response.json()
            if (data.success) {
                setViewingItem(data.data)
                setShowView(true)
                setShowForm(false)
            }
        } catch (error) {
            console.error('Error fetching item:', error)
        }
    }

    const fetchItems = async () => {
        setLoading(true)
        try {
            const response = await fetch('/api/items')
            const data = await response.json()
            if (data.success) {
                setItems(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching items:', error)
            toast.error('Error fetching items: ' + error.message)
        }
        setLoading(false)
    }

    const handleNewItem = () => {
        window.location.hash = 'items/new'
    }

    const handleView = (item) => {
        window.location.hash = `items/${item.id}`
    }

    const handleEdit = (item) => {
        window.location.hash = `items/${item.id}/edit`
    }

    const handleFormClose = () => {
        window.location.hash = 'items'
        fetchItems()
    }

    const filteredItems = items.filter(item => {
        if (!searchQuery) return true
        const query = searchQuery.toLowerCase()
        return (
            item.item_code?.toLowerCase().includes(query) ||
            item.item_name?.toLowerCase().includes(query) ||
            item.hsn_code?.toLowerCase().includes(query)
        )
    })

    const formatCurrency = (amount) => {
        if (!amount) return '-'
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount)
    }

    const getTypeColor = (type) => {
        switch (type) {
            case 'Product': return 'bg-blue-100 text-blue-800'
            case 'Service': return 'bg-purple-100 text-purple-800'
            case 'Raw Material': return 'bg-orange-100 text-orange-800'
            default: return 'bg-slate-100 text-slate-800'
        }
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Item Master</h1>
                    <p className="text-slate-500 mt-1">Manage your products, services, and raw materials with HSN codes</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchItems} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={handleNewItem}>
                        + New Item
                    </Button>
                </div>
            </div>

            {/* Search Bar */}
            {!showForm && !showView && (
                <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by item code, name, or HSN..."
                        className="pl-10"
                    />
                </div>
            )}

            {/* Form */}
            {showForm && (
                <ItemForm editingItem={editingItem} onClose={handleFormClose} />
            )}

            {/* View */}
            {showView && viewingItem && (
                <ItemView
                    item={viewingItem}
                    onClose={handleFormClose}
                    onEdit={() => handleEdit(viewingItem)}
                />
            )}

            {/* Table */}
            {!showForm && !showView && (
                loading ? (
                    <div className="text-center py-12 bg-white rounded-lg border">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                        <p className="text-slate-500 mt-4">Loading items...</p>
                    </div>
                ) : filteredItems.length > 0 ? (
                    <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Item Code</TableHead>
                                    <TableHead>Item Name</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>HSN/SAC</TableHead>
                                    <TableHead>UOM</TableHead>
                                    <TableHead className="text-right">Rate</TableHead>
                                    <TableHead className="text-right">GST %</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredItems.map((item) => (
                                    <TableRow key={item.id} className="cursor-pointer hover:bg-slate-50" onClick={() => handleView(item)}>
                                        <TableCell className="font-mono text-sm font-semibold text-blue-600">
                                            {item.item_code}
                                        </TableCell>
                                        <TableCell className="font-medium">{item.item_name}</TableCell>
                                        <TableCell>
                                            <Badge className={getTypeColor(item.item_type)}>{item.item_type}</Badge>
                                        </TableCell>
                                        <TableCell className="font-mono text-sm">{item.hsn_code || '-'}</TableCell>
                                        <TableCell>{item.default_uom}</TableCell>
                                        <TableCell className="text-right font-mono">{formatCurrency(item.default_rate)}</TableCell>
                                        <TableCell className="text-right">
                                            {item.gst_rate ? `${item.gst_rate}%` : '-'}
                                        </TableCell>
                                        <TableCell>
                                            <Badge className={item.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                                                {item.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex gap-2 justify-end">
                                                <Button size="sm" variant="ghost" onClick={() => handleView(item)} title="View">
                                                    <Eye size={16} />
                                                </Button>
                                                <Button size="sm" variant="ghost" onClick={() => handleEdit(item)} title="Edit">
                                                    <Pencil size={16} />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                ) : (
                    <div className="text-center py-12 bg-white rounded-lg border border-slate-200">
                        <Package className="mx-auto h-12 w-12 text-slate-400" />
                        <p className="text-slate-500 mt-4">No items yet. Create your first one!</p>
                        <Button onClick={handleNewItem} className="mt-4">
                            + New Item
                        </Button>
                    </div>
                )
            )}
        </div>
    )
}
