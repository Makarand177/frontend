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
import { RefreshCw, Pencil, Eye, Package, Search, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import HsnForm from './HsnForm'
import HsnView from './HsnView'

const PAGE_SIZE = 50

export default function HsnList() {
    const [hsnCodes, setHsnCodes] = useState([])
    const [loading, setLoading] = useState(false)
    const [showForm, setShowForm] = useState(false)
    const [showView, setShowView] = useState(false)
    const [editingHsn, setEditingHsn] = useState(null)
    const [viewingHsn, setViewingHsn] = useState(null)
    const [searchQuery, setSearchQuery] = useState('')
    const [currentPage, setCurrentPage] = useState(1)

    useEffect(() => {
        fetchHsnCodes()
    }, [])

    // Reset page when search changes
    useEffect(() => {
        setCurrentPage(1)
    }, [searchQuery])

    // Handle hash-based routing
    useEffect(() => {
        const handleHashChange = () => {
            const hash = window.location.hash
            if (hash.startsWith('#hsn/')) {
                const parts = hash.replace('#hsn/', '').split('/')
                const id = parts[0]
                const action = parts[1]

                if (id === 'new') {
                    setEditingHsn(null)
                    setShowForm(true)
                    setShowView(false)
                } else if (action === 'edit') {
                    fetchHsnForEdit(id)
                } else if (id) {
                    fetchHsnForView(id)
                }
            } else if (hash === '#hsn' || hash === '') {
                setShowForm(false)
                setShowView(false)
                setEditingHsn(null)
                setViewingHsn(null)
            }
        }

        handleHashChange()
        window.addEventListener('hashchange', handleHashChange)
        return () => window.removeEventListener('hashchange', handleHashChange)
    }, [])

    const fetchHsnForEdit = async (id) => {
        try {
            const response = await fetch(`/api/hsn/${id}`)
            const data = await response.json()
            if (data.success) {
                setEditingHsn(data.data)
                setShowForm(true)
                setShowView(false)
            }
        } catch (error) {
            console.error('Error fetching HSN:', error)
        }
    }

    const fetchHsnForView = async (id) => {
        try {
            const response = await fetch(`/api/hsn/${id}`)
            const data = await response.json()
            if (data.success) {
                setViewingHsn(data.data)
                setShowView(true)
                setShowForm(false)
            }
        } catch (error) {
            console.error('Error fetching HSN:', error)
        }
    }

    const fetchHsnCodes = async () => {
        setLoading(true)
        try {
            const response = await fetch('/api/hsn/all')
            const data = await response.json()
            if (data.success) {
                setHsnCodes(data.data || [])
            }
        } catch (error) {
            console.error('Error fetching HSN codes:', error)
        }
        setLoading(false)
    }

    const handleNewHsn = () => {
        window.location.hash = 'hsn/new'
    }

    const handleView = (hsn) => {
        window.location.hash = `hsn/${hsn.id}`
    }

    const handleEdit = (hsn) => {
        window.location.hash = `hsn/${hsn.id}/edit`
    }

    const handleFormClose = () => {
        window.location.hash = 'hsn'
        fetchHsnCodes()
    }

    // Filter HSN codes
    const filteredHsnCodes = hsnCodes.filter(hsn => {
        if (!searchQuery) return true
        const query = searchQuery.toLowerCase()
        return (
            hsn.hsn_code?.toLowerCase().includes(query) ||
            hsn.description?.toLowerCase().includes(query) ||
            hsn.chapter?.toLowerCase().includes(query)
        )
    })

    // Pagination calculations
    const totalPages = Math.ceil(filteredHsnCodes.length / PAGE_SIZE)
    const startIndex = (currentPage - 1) * PAGE_SIZE
    const endIndex = startIndex + PAGE_SIZE
    const paginatedHsnCodes = filteredHsnCodes.slice(startIndex, endIndex)

    const goToPrevPage = () => {
        if (currentPage > 1) setCurrentPage(currentPage - 1)
    }

    const goToNextPage = () => {
        if (currentPage < totalPages) setCurrentPage(currentPage + 1)
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">HSN Master</h1>
                    <p className="text-slate-500 mt-1">Manage HSN/SAC codes for GST compliance</p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={fetchHsnCodes} variant="outline" disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="ml-2">Refresh</span>
                    </Button>
                    <Button onClick={handleNewHsn}>
                        <Plus size={16} className="mr-2" />
                        Add HSN Code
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
                        placeholder="Search by HSN code, description, or chapter..."
                        className="pl-10"
                    />
                </div>
            )}

            {/* Form */}
            {showForm && (
                <HsnForm editingHsn={editingHsn} onClose={handleFormClose} />
            )}

            {/* View */}
            {showView && viewingHsn && (
                <HsnView
                    hsn={viewingHsn}
                    onClose={handleFormClose}
                    onEdit={() => handleEdit(viewingHsn)}
                />
            )}

            {/* Table */}
            {!showForm && !showView && (
                loading ? (
                    <div className="text-center py-12 bg-white rounded-lg border">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                        <p className="text-slate-500 mt-4">Loading HSN codes...</p>
                    </div>
                ) : paginatedHsnCodes.length > 0 ? (
                    <>
                        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>HSN/SAC Code</TableHead>
                                        <TableHead className="w-1/2">Description</TableHead>
                                        <TableHead>Chapter</TableHead>
                                        <TableHead className="text-right">GST Rate</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginatedHsnCodes.map((hsn) => (
                                        <TableRow key={hsn.id} className="cursor-pointer hover:bg-slate-50" onClick={() => handleView(hsn)}>
                                            <TableCell className="font-mono text-sm font-semibold text-blue-600">
                                                {hsn.hsn_code}
                                            </TableCell>
                                            <TableCell className="max-w-md truncate" title={hsn.description}>
                                                {hsn.description}
                                            </TableCell>
                                            <TableCell className="text-sm text-slate-600">
                                                {hsn.chapter || '-'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Badge className="bg-green-100 text-green-800">
                                                    {hsn.gst_rate}%
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className={hsn.is_service ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}>
                                                    {hsn.is_service ? 'SAC (Service)' : 'HSN (Goods)'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex gap-2 justify-end">
                                                    <Button size="sm" variant="ghost" onClick={() => handleView(hsn)} title="View">
                                                        <Eye size={16} />
                                                    </Button>
                                                    <Button size="sm" variant="ghost" onClick={() => handleEdit(hsn)} title="Edit">
                                                        <Pencil size={16} />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        {/* Pagination */}
                        <div className="flex items-center justify-between">
                            <div className="text-sm text-slate-500">
                                Showing {startIndex + 1} - {Math.min(endIndex, filteredHsnCodes.length)} of {filteredHsnCodes.length} HSN codes
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    onClick={goToPrevPage}
                                    variant="outline"
                                    size="sm"
                                    disabled={currentPage === 1}
                                >
                                    <ChevronLeft size={16} className="mr-1" />
                                    Previous
                                </Button>
                                <span className="text-sm text-slate-600 px-3">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <Button
                                    onClick={goToNextPage}
                                    variant="outline"
                                    size="sm"
                                    disabled={currentPage === totalPages}
                                >
                                    Next
                                    <ChevronRight size={16} className="ml-1" />
                                </Button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="text-center py-12 bg-white rounded-lg border border-slate-200">
                        <Package className="mx-auto h-12 w-12 text-slate-400" />
                        <p className="text-slate-500 mt-4">
                            {searchQuery ? 'No HSN codes match your search.' : 'No HSN codes yet. Add your first one!'}
                        </p>
                        {!searchQuery && (
                            <Button onClick={handleNewHsn} className="mt-4">
                                <Plus size={16} className="mr-2" />
                                Add HSN Code
                            </Button>
                        )}
                    </div>
                )
            )}
        </div>
    )
}

