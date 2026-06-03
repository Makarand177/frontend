'use client'
import { Fragment, useState, useEffect, useRef } from 'react'
import { toast, confirm } from '@/lib/feedback'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Save, FileText, Upload, X, Plus, Download, HelpCircle, Truck } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { findAddressById, formatAddressSummary, getAddressLabel, getPreferredAddress, mapSnapshotToAddress } from '@/lib/invoice-addresses'
import { fetchDefaultTerms, DOCUMENT_TERM_LABELS } from '@/lib/document-terms'
import { formatSmartCurrency, formatSmartQuantity } from '@/lib/format-number'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import DocumentPageHeader from '@/components/ui/document-page-header'

const getVendorInvoiceAllowedQty = (item, restrictToReceived = item?.restrict_to_received_qty !== false) => {
    const receivedLimitedMax = parseFloat(item?.received_limited_max || item?.balance_to_bill || 0) || 0
    const unrestrictedMax = parseFloat(item?.unrestricted_max || item?.ordered_qty || 0) || 0
    return restrictToReceived ? Math.max(0, receivedLimitedMax) : Math.max(0, unrestrictedMax)
}

const buildVendorInvoiceClampMessage = (item, maxQty, restrictToReceived = item?.restrict_to_received_qty !== false) => {
    if (!restrictToReceived) {
        return `Max quantity is ${formatSmartQuantity(maxQty)} because that is the remaining ordered quantity available to bill.`
    }

    const receivedQty = parseFloat(item?.received_qty || 0)
    const billedQty = parseFloat(item?.already_billed || 0)
    return `Max quantity is ${formatSmartQuantity(maxQty)} because only ${formatSmartQuantity(receivedQty)} quantity is received and ${formatSmartQuantity(billedQty)} is already billed. Uncheck "Restrict Qty" to allow up to the ordered quantity.`
}

const recalculateVendorInvoiceAmounts = (item, qtyValue = item?.qty_billed) => {
    const qty = parseFloat(qtyValue) || 0
    const rate = parseFloat(item?.rate) || 0
    const gstPercent = parseFloat(item?.gst_percent) || 0
    const amount = qty * rate
    const gstAmount = (amount * gstPercent) / 100

    return {
        ...item,
        qty_billed: qty,
        amount,
        gst_amount: gstAmount,
        total_amount: amount + gstAmount
    }
}

export default function VendorInvoiceCreate({ onSave, onCancel, editMode = false, editingInvoice = null }) {
    const [loading, setLoading] = useState(false)
    const [poSearch, setPoSearch] = useState('')
    const [poResults, setPoResults] = useState([])
    const [selectedPOs, setSelectedPOs] = useState([])
    const [items, setItems] = useState([])
    const [vendor, setVendor] = useState(null)
    const [vendorAddresses, setVendorAddresses] = useState([])
    const [loadingVendorAddresses, setLoadingVendorAddresses] = useState(false)
    const [eligiblePIs, setEligiblePIs] = useState([])
    const [proformaDeductions, setProformaDeductions] = useState([])
    const [excludedProformaIds, setExcludedProformaIds] = useState([])

    const [formData, setFormData] = useState({
        invoice_date: todayDateInput(),
        vendor_invoice_no: '',
        vendor_invoice_date: '',
        due_date: '',
        billing_address_id: '',
        delivery_address_id: '',
        terms_conditions: '',
        notes: ''
    })

    const [invoiceFile, setInvoiceFile] = useState(null)
    const invoiceInputRef = useRef(null)
    const selectedPoIdsKey = selectedPOs.map(po => po.id).join(',')

    // Linked GRN search state
    const [grnSearch, setGrnSearch] = useState('')
    const [grnResults, setGrnResults] = useState([])
    const [selectedGRNs, setSelectedGRNs] = useState([])

    useEffect(() => {
        if (editMode && editingInvoice) {
            loadEditData()
        }
    }, [editMode, editingInvoice])

    useEffect(() => {
        if (!editMode) {
            fetchDefaultTerms('vendor_invoice').then((terms) => {
                setFormData(prev => ({ ...prev, terms_conditions: prev.terms_conditions || terms }))
            }).catch(error => console.error('Error fetching vendor invoice default terms:', error))
        }
    }, [editMode])

    useEffect(() => {
        if (!vendor?.id) {
            setVendorAddresses([])
            return
        }

        fetchVendorAddresses(vendor.id)
    }, [vendor?.id])

    useEffect(() => {
        fetchEligibleProformaInvoices()
    }, [selectedPoIdsKey, vendor?.id])

    const isPoFullyBilledByThisInvoice = (poId) => {
        const poItems = items.filter(item => Number(item.po_id) === Number(poId))
        const billableItems = poItems.filter(item => getVendorInvoiceAllowedQty(item, true) > 0.001)
        return billableItems.length > 0 && billableItems.every(item => {
            const currentQty = parseFloat(item.qty_billed || 0)
            const allowedQty = getVendorInvoiceAllowedQty(item, true)
            return currentQty >= allowedQty - 0.001
        })
    }

    const isLockedProforma = (pi) => isPoFullyBilledByThisInvoice(pi.linked_id)

    useEffect(() => {
        if (!eligiblePIs.length && proformaDeductions.length === 0) {
            return
        }

        setProformaDeductions(prev => {
            const next = [...prev]
            const getIndex = (piId) => next.findIndex(deduction => Number(deduction.pi_id) === Number(piId))

            eligiblePIs.forEach(pi => {
                const index = getIndex(pi.id)
                const isLocked = isLockedProforma(pi)
                const remainingAmount = parseFloat(pi.balance_amount || pi.total_amount || 0)

                if (index === -1) {
                    if (excludedProformaIds.includes(Number(pi.id)) && !isLocked) return

                    next.push({
                        pi_id: pi.id,
                        pi_number: pi.pi_number,
                        pi_date: pi.pi_date,
                        pi_total_amount: parseFloat(pi.total_amount || 0),
                        pi_balance_amount: remainingAmount,
                        original_deduction_amount: 0,
                        linked_ref: pi.linked_ref || '-',
                        linked_id: pi.linked_id,
                        deduction_amount: remainingAmount,
                        locked_by_full_invoice: isLocked
                    })
                    return
                }

                const current = next[index]
                const lockedFullAmount = remainingAmount + (parseFloat(current.original_deduction_amount) || 0)
                next[index] = {
                    ...current,
                    pi_total_amount: parseFloat(pi.total_amount || current.pi_total_amount || 0),
                    pi_balance_amount: remainingAmount,
                    original_deduction_amount: parseFloat(current.original_deduction_amount || current.deduction_amount || 0),
                    linked_ref: pi.linked_ref || current.linked_ref || '-',
                    linked_id: pi.linked_id || current.linked_id,
                    locked_by_full_invoice: isLocked,
                    deduction_amount: isLocked ? lockedFullAmount : current.deduction_amount
                }
            })

            return next
        })
    }, [eligiblePIs, excludedProformaIds, items, selectedPoIdsKey])

    const loadEditData = async () => {
        setFormData({
            invoice_date: toDateInputValue(editingInvoice.invoice_date),
            vendor_invoice_no: editingInvoice.vendor_invoice_no || '',
            vendor_invoice_date: toDateInputValue(editingInvoice.vendor_invoice_date),
            due_date: toDateInputValue(editingInvoice.due_date),
            billing_address_id: editingInvoice.billing_address_id ? String(editingInvoice.billing_address_id) : '',
            delivery_address_id: editingInvoice.delivery_address_id ? String(editingInvoice.delivery_address_id) : '',
            linked_grn_numbers: editingInvoice.linked_grn_numbers || '',
            terms_conditions: editingInvoice.terms_conditions || '',
            notes: editingInvoice.notes || ''
        })
        setVendor({
            id: editingInvoice.vendor_id,
            vendor_name: editingInvoice.vendor_name,
            gstin: editingInvoice.vendor_gstin
        })
        setSelectedPOs(
            Array.from(
                new Map(
                    (editingInvoice.items || [])
                        .filter(item => item.po_id)
                        .map(item => [item.po_id, {
                            id: item.po_id,
                            po_number: item.po_number,
                            vendor_name: editingInvoice.vendor_name
                        }])
                ).values()
            )
        )
        // Parse linked GRNs from comma-separated string
        if (editingInvoice.linked_grn_numbers) {
            setSelectedGRNs(editingInvoice.linked_grn_numbers.split(',').map(g => ({ grn_number: g.trim() })))
        }
        // Load items
        setItems(editingInvoice.items?.map(item => ({
            ...recalculateVendorInvoiceAmounts({
                ...item,
                received_qty: parseFloat(item.received_qty || 0),
                ordered_qty: parseFloat(item.ordered_qty || 0),
                already_billed: parseFloat(item.already_billed || 0),
                received_limited_max: parseFloat(item.received_limited_max || item.balance_to_bill || 0) || 0,
                unrestricted_max: parseFloat(item.unrestricted_max || (parseFloat(item.ordered_qty || 0) - parseFloat(item.already_billed || 0) + parseFloat(item.qty_billed || 0)) || 0) || 0,
                restrict_to_received_qty: item.restrict_to_received_qty !== false,
                clamp_message: ''
            }, item.qty_billed),
            balance_to_bill: getVendorInvoiceAllowedQty(item, item.restrict_to_received_qty !== false)
        })) || [])
        setProformaDeductions(
            (editingInvoice.proforma_deductions || []).map(deduction => ({
                ...deduction,
                pi_id: deduction.pi_id,
                pi_number: deduction.pi_number,
                pi_date: deduction.pi_date,
                pi_total_amount: parseFloat(deduction.pi_total_amount || deduction.deduction_amount || 0),
                pi_balance_amount: parseFloat(deduction.pi_balance || deduction.remaining_amount || deduction.deduction_amount || 0),
                original_deduction_amount: parseFloat(deduction.deduction_amount || 0),
                deduction_amount: parseFloat(deduction.deduction_amount || 0),
                linked_ref: deduction.linked_ref || '-',
                locked_by_full_invoice: false
            }))
        )
    }

    const fetchEligibleProformaInvoices = async () => {
        const selectedPO = selectedPOs[0]
        if (!selectedPO?.id || !vendor?.id) {
            setEligiblePIs([])
            return
        }

        try {
            const res = await fetch(`/api/proforma-invoices/eligible-for-vendor-po?po_id=${selectedPO.id}&entity_id=${vendor.id}`)
            const data = await res.json()
            setEligiblePIs(data.success ? (data.data || []) : [])
        } catch (error) {
            console.error('Error fetching vendor proforma invoices:', error)
            setEligiblePIs([])
        }
    }

    const fetchVendorAddresses = async (vendorId) => {
        setLoadingVendorAddresses(true)
        try {
            const res = await fetch(`/api/entity-addresses?entity_type=vendor&entity_id=${vendorId}`)
            const data = await res.json()
            const addresses = data.success ? (data.data || []) : []
            setVendorAddresses(addresses)
            setFormData(prev => {
                const defaultAddress = getPreferredAddress(addresses, prev.billing_address_id)
                return {
                    ...prev,
                    billing_address_id: prev.billing_address_id || (defaultAddress?.id ? String(defaultAddress.id) : ''),
                    delivery_address_id: prev.delivery_address_id || (defaultAddress?.id ? String(defaultAddress.id) : '')
                }
            })
        } catch (error) {
            console.error('Error fetching vendor addresses:', error)
            setVendorAddresses([])
        } finally {
            setLoadingVendorAddresses(false)
        }
    }

    const searchPOs = async (q) => {
        if (selectedPOs.length > 0) {
            setPoSearch('')
            setPoResults([])
            return
        }

        setPoSearch(q)
        if (q.length < 2) {
            setPoResults([])
            return
        }
        try {
            let url = `/api/vendor-pos-for-invoice?q=${encodeURIComponent(q)}`
            if (vendor) url += `&vendor_id=${vendor.id}`

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) {
                const filtered = data.data.filter(po => !selectedPOs.find(s => s.id === po.id))
                setPoResults(filtered || [])
            }
        } catch (error) {
            console.error('Error searching POs:', error)
        }
    }

    const selectPO = async (po) => {
        if (selectedPOs.length > 0) return

        setPoSearch('')
        setPoResults([])

        // Set vendor from first PO
        if (!vendor) {
            setVendor({
                id: po.vendor_id,
                vendor_name: po.vendor_name,
                gstin: po.vendor_gstin
            })
        }

        // Fetch PO items with balance to bill
        try {
            const res = await fetch(`/api/vendor-purchase-orders/${po.id}/items-for-invoice`)
            const data = await res.json()
            if (data.success) {
                const loadedItems = data.data.items.map(item => {
                    const nextItem = {
                        ...item,
                        po_item_id: item.id,
                        po_id: po.id,
                        po_number: po.po_number,
                        received_qty: parseFloat(item.received_qty || 0),
                        ordered_qty: parseFloat(item.ordered_qty || 0),
                        already_billed: parseFloat(item.already_billed || 0),
                        received_limited_max: parseFloat(item.received_limited_max || item.balance_to_bill || 0) || 0,
                        unrestricted_max: parseFloat(item.unrestricted_max || item.ordered_qty || 0) || 0,
                        restrict_to_received_qty: true,
                        clamp_message: ''
                    }

                    return {
                        ...recalculateVendorInvoiceAmounts(nextItem, getVendorInvoiceAllowedQty(nextItem, true)),
                        balance_to_bill: getVendorInvoiceAllowedQty(nextItem, true)
                    }
                })

                setSelectedPOs([po])
                setItems(loadedItems)
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error fetching PO items:', error)
        }
    }

    const removePO = (poId) => {
        setSelectedPOs(prev => prev.filter(p => p.id !== poId))
        setItems(prev => prev.filter(item => item.po_id !== poId))

        // Clear vendor if no POs left
        if (selectedPOs.length === 1) {
            setVendor(null)
            setVendorAddresses([])
            setEligiblePIs([])
            setProformaDeductions([])
            setExcludedProformaIds([])
            setFormData(prev => ({
                ...prev,
                billing_address_id: '',
                delivery_address_id: ''
            }))
        }
    }

    const updateItemQty = (index, qty) => {
        const item = items[index]
        const maxQty = getVendorInvoiceAllowedQty(item)
        const requestedQty = Math.max(0, parseFloat(qty) || 0)
        const nextQty = Math.min(requestedQty, maxQty)

        const updated = [...items]
        updated[index] = {
            ...recalculateVendorInvoiceAmounts(item, nextQty),
            balance_to_bill: maxQty,
            clamp_message: requestedQty > maxQty + 0.001
                ? buildVendorInvoiceClampMessage(item, maxQty)
                : ''
        }
        setItems(updated)
    }

    const toggleQtyRestriction = (index, checked) => {
        const currentItem = items[index]
        const updated = [...items]
        const maxQty = getVendorInvoiceAllowedQty(currentItem, checked)
        const currentQty = parseFloat(currentItem.qty_billed) || 0
        const nextQty = Math.min(currentQty, maxQty)

        updated[index] = {
            ...recalculateVendorInvoiceAmounts({
                ...currentItem,
                restrict_to_received_qty: checked
            }, nextQty),
            balance_to_bill: maxQty,
            clamp_message: currentQty > maxQty + 0.001
                ? buildVendorInvoiceClampMessage(currentItem, maxQty, checked)
                : ''
        }

        setItems(updated)
    }

    const billAll = () => {
        const updated = items.map(item => ({
            ...recalculateVendorInvoiceAmounts(item, getVendorInvoiceAllowedQty(item)),
            balance_to_bill: getVendorInvoiceAllowedQty(item),
            clamp_message: ''
        }))
        setItems(updated)
    }

    // Search for posted Inward GRNs by vendor
    const searchGRNs = async (q) => {
        setGrnSearch(q)
        if (q.length < 2 || !vendor) {
            setGrnResults([])
            return
        }
        try {
            const res = await fetch(`/api/vendor-inward-grn?vendor_id=${vendor.id}&status=Posted&search=${encodeURIComponent(q)}`)
            const data = await res.json()
            if (data.success) {
                const filtered = data.data.filter(grn => !selectedGRNs.find(s => s.grn_number === grn.grn_number))
                setGrnResults(filtered || [])
            }
        } catch (error) {
            console.error('Error searching GRNs:', error)
        }
    }

    const selectGRN = (grn) => {
        setSelectedGRNs(prev => [...prev, grn])
        setGrnSearch('')
        setGrnResults([])
    }

    const removeGRN = (grnNumber) => {
        setSelectedGRNs(prev => prev.filter(g => g.grn_number !== grnNumber))
    }

    const calculateTotals = () => {
        const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0)
        const totalGst = items.reduce((sum, item) => sum + (parseFloat(item.gst_amount) || 0), 0)
        const proformaDeductionTotal = proformaDeductions.reduce((sum, deduction) => sum + (parseFloat(deduction.deduction_amount) || 0), 0)
        const grandTotal = Math.max(0, subtotal + totalGst)

        return { subtotal, cgst: totalGst / 2, sgst: totalGst / 2, igst: 0, totalGst, proformaDeductionTotal, grandTotal }
    }

    const handleFileUpload = async (file) => {
        if (!file) return null

        const formDataUpload = new FormData()
        formDataUpload.append('file', file)
        formDataUpload.append('folder', 'vendor-invoices')

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: formDataUpload
            })
            const data = await res.json()
            if (data.success) return data.filePath
        } catch (error) {
            console.error('Error uploading file:', error)
        }
        return null
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!vendor) {
            toast.info('Please select at least one Vendor PO')
            return
        }

        const validItems = items.filter(item => parseFloat(item.qty_billed) > 0)
        if (validItems.length === 0) {
            toast.info('Please enter quantity for at least one item')
            return
        }

        setLoading(true)
        try {
            let attachmentUrl = editingInvoice?.invoice_attachment_url || null
            if (invoiceFile) {
                attachmentUrl = await handleFileUpload(invoiceFile)
            }

            const totals = calculateTotals()
            if (totals.proformaDeductionTotal > totals.subtotal + totals.totalGst + 0.001) {
                toast.warning('Proforma deduction cannot exceed the invoice gross total')
                setLoading(false)
                return
            }

            const payload = {
                vendor_id: vendor.id,
                vendor_name: vendor.vendor_name,
                vendor_gstin: vendor.gstin,
                ...formData,
                linked_grn_numbers: selectedGRNs.map(g => g.grn_number).join(', '),
                subtotal: totals.subtotal,
                cgst_amount: totals.cgst,
                sgst_amount: totals.sgst,
                igst_amount: totals.igst,
                total_gst: totals.totalGst,
                grand_total: totals.grandTotal,
                invoice_attachment_url: attachmentUrl,
                items: validItems,
                proforma_deductions: proformaDeductions.map(d => ({
                    pi_id: d.pi_id,
                    deduction_amount: parseFloat(d.deduction_amount) || 0
                }))
            }

            const url = editMode
                ? `/api/vendor-invoices/${editingInvoice.id}`
                : '/api/vendor-invoices'

            const res = await fetch(url, {
                method: editMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()

            if (data.success) {
                toast.success(data.message || 'Invoice saved successfully')
                onSave()
            } else {
                toast.error(data.error || 'Something went wrong')
            }
        } catch (error) {
            console.error('Error saving invoice:', error)
            toast.error(error.message || 'Error saving invoice')
        }
        setLoading(false)
    }

    const buildEntityFallbackAddress = (entity, label) => {
        if (!entity) return null

        return mapSnapshotToAddress({
            label,
            address_line1: entity.address,
            address_line2: '',
            city: entity.city,
            state: entity.state,
            pincode: entity.pincode,
            country: entity.country
        }, label)
    }

    const storedBillingAddress = mapSnapshotToAddress(editingInvoice ? {
        id: editingInvoice.billing_address_id,
        label: editingInvoice.billing_address_label,
        address_line1: editingInvoice.billing_address_line1,
        address_line2: editingInvoice.billing_address_line2,
        city: editingInvoice.billing_city,
        state: editingInvoice.billing_state,
        pincode: editingInvoice.billing_pincode,
        country: editingInvoice.billing_country
    } : null, 'Billing Address')

    const storedDeliveryAddress = mapSnapshotToAddress(editingInvoice ? {
        id: editingInvoice.delivery_address_id,
        label: editingInvoice.delivery_address_label,
        address_line1: editingInvoice.delivery_address_line1,
        address_line2: editingInvoice.delivery_address_line2,
        city: editingInvoice.delivery_city,
        state: editingInvoice.delivery_state,
        pincode: editingInvoice.delivery_pincode,
        country: editingInvoice.delivery_country
    } : null, 'Delivery Address')

    const vendorAddressOptions = vendorAddresses.length > 0
        ? vendorAddresses
        : (vendor ? [buildEntityFallbackAddress(vendor, 'Address 1')].filter(Boolean) : [])

    const normalizedVendorAddressOptions = [...vendorAddressOptions]
    if (storedBillingAddress && formData.billing_address_id && !findAddressById(normalizedVendorAddressOptions, formData.billing_address_id)) {
        normalizedVendorAddressOptions.push({ ...storedBillingAddress, id: formData.billing_address_id })
    }
    if (storedDeliveryAddress && formData.delivery_address_id && !findAddressById(normalizedVendorAddressOptions, formData.delivery_address_id)) {
        normalizedVendorAddressOptions.push({ ...storedDeliveryAddress, id: formData.delivery_address_id })
    }

    const selectedBillingAddress =
        findAddressById(normalizedVendorAddressOptions, formData.billing_address_id) ||
        storedBillingAddress ||
        getPreferredAddress(normalizedVendorAddressOptions, formData.billing_address_id)

    const selectedDeliveryAddress =
        findAddressById(normalizedVendorAddressOptions, formData.delivery_address_id) ||
        storedDeliveryAddress ||
        getPreferredAddress(normalizedVendorAddressOptions, formData.delivery_address_id) ||
        selectedBillingAddress

    const vendorName = vendor?.vendor_name || editingInvoice?.vendor_name
    const vendorGstin = vendor?.gstin || editingInvoice?.vendor_gstin

    const displayedProformaInvoices = [
        ...proformaDeductions.filter((deduction) => !eligiblePIs.some((pi) => Number(pi.id) === Number(deduction.pi_id))).map((deduction) => ({
            id: deduction.pi_id,
            pi_number: deduction.pi_number,
            pi_date: deduction.pi_date,
            total_amount: deduction.pi_total_amount || deduction.deduction_amount,
            balance_amount: deduction.pi_balance_amount || deduction.remaining_amount || deduction.deduction_amount,
            linked_ref: deduction.linked_ref || '-',
            linked_id: deduction.linked_id
        })),
        ...eligiblePIs
    ]

    const isProformaSelected = (piId) => proformaDeductions.some((deduction) => Number(deduction.pi_id) === Number(piId))

    const handleToggleProformaDeduction = (pi, checked) => {
        if (checked) {
            if (isProformaSelected(pi.id)) return
            setProformaDeductions(prev => [
                ...prev,
                {
                    pi_id: pi.id,
                    pi_number: pi.pi_number,
                    pi_date: pi.pi_date,
                    pi_total_amount: parseFloat(pi.total_amount || 0),
                    pi_balance_amount: parseFloat(pi.balance_amount || pi.total_amount || 0),
                    original_deduction_amount: 0,
                    linked_ref: pi.linked_ref || '-',
                    linked_id: pi.linked_id,
                    deduction_amount: parseFloat(pi.balance_amount || pi.total_amount || 0),
                    locked_by_full_invoice: isLockedProforma(pi)
                }
            ])
            setExcludedProformaIds(prev => prev.filter(id => Number(id) !== Number(pi.id)))
            return
        }

        if (isLockedProforma(pi)) {
            return
        }

        setExcludedProformaIds(prev => [...new Set([...prev, Number(pi.id)])])
        setProformaDeductions(prev => prev.filter((deduction) => Number(deduction.pi_id) !== Number(pi.id)))
    }

    const updateProformaDeductionAmount = (piId, value) => {
        setProformaDeductions(prev => prev.map((deduction) => {
            if (Number(deduction.pi_id) !== Number(piId)) return deduction
            if (deduction.locked_by_full_invoice) return deduction

            const maxAmount =
                parseFloat((deduction.pi_balance_amount || deduction.pi_total_amount) || 0) +
                (parseFloat(deduction.original_deduction_amount) || 0)
            const nextAmount = Math.max(0, Math.min(parseFloat(value) || 0, maxAmount))

            return {
                ...deduction,
                deduction_amount: nextAmount
            }
        }))
    }

    const renderAddressCard = (title, address) => (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 min-h-[160px]">
            <div className="flex items-center justify-between gap-3">
                <h4 className="font-semibold text-slate-800">{title}</h4>
                {address?.label && (
                    <Badge variant="outline" className="bg-white">
                        {getAddressLabel(address, title)}
                    </Badge>
                )}
            </div>
            {address && formatAddressSummary(address) ? (
                <div className="space-y-1 text-sm text-slate-700">
                    {vendorName && <div className="font-medium text-slate-900">{vendorName}</div>}
                    <div className="whitespace-pre-line">{formatAddressSummary(address).split(', ').join('\n')}</div>
                    <div>GSTIN: {vendorGstin || 'N/A'}</div>
                </div>
            ) : (
                <div className="text-sm text-slate-500">Select an address to preview its details.</div>
            )}
        </div>
    )

    const totals = calculateTotals()
    const formatCurrency = (amt) => formatSmartCurrency(amt)

    return (
        <TooltipProvider>
            <div className="space-y-6">
                <DocumentPageHeader
                    onBack={onCancel}
                    kicker="Vendor Invoice"
                    kickerIcon={FileText}
                    title={editMode ? `Edit Invoice ${editingInvoice?.invoice_number}` : 'Create Vendor Invoice'}
                    subtitle="Capture vendor billing against received material, link GRNs, and account for proforma deductions before posting."
                    metrics={[
                        { label: 'Vendor', value: vendorName || 'Not selected' },
                        { label: 'Linked PO', value: selectedPOs.map(po => po.po_number).join(', ') || 'Not selected' },
                        { label: 'Line Items', value: `${items.length}` },
                        { label: 'Grand Total', value: formatCurrency(totals.grandTotal), valueClassName: 'erp-numeric text-cyan-800' }
                    ]}
                />

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* PO Selection */}
                    <Card className="erp-document-section p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <FileText size={20} className="text-indigo-600" />
                            <h3 className="font-semibold text-indigo-800">Select Vendor PO *</h3>
                            <span className="text-sm text-indigo-600">(One invoice can be linked to one PO)</span>
                        </div>

                        {/* Vendor Info */}
                        {vendor && (
                            <div className="mb-4 p-3 bg-white rounded-lg border">
                                <div className="font-semibold">{vendor.vendor_name}</div>
                                <div className="text-sm text-slate-500">GSTIN: {vendor.gstin || 'N/A'}</div>
                            </div>
                        )}

                        {/* Selected POs */}
                        {selectedPOs.length > 0 && (
                            <div className="mb-4 space-y-2">
                                <div className="flex flex-wrap gap-2">
                                    {selectedPOs.map(po => (
                                        <div key={po.id} className="bg-indigo-100 px-3 py-2 rounded-lg flex items-center gap-2">
                                            <div>
                                                <div className="font-semibold text-indigo-800 text-sm">{po.po_number}</div>
                                                <div className="text-xs text-indigo-600">{po.payment_status}</div>
                                            </div>
                                            {!editMode && (
                                                <X size={14} className="cursor-pointer hover:text-red-600" onClick={() => removePO(po.id)} />
                                            )}
                                        </div>
                                    ))}
                                </div>
                                {!editMode && (
                                    <p className="text-xs text-indigo-600">Remove the selected PO to choose another one.</p>
                                )}
                            </div>
                        )}

                        {/* PO Search */}
                        {!editMode && selectedPOs.length === 0 && (
                            <div className="relative max-w-xl">
                                <Input
                                    value={poSearch}
                                    onChange={(e) => searchPOs(e.target.value)}
                                    placeholder="Search PO number or vendor name..."
                                    className="bg-white"
                                />
                                {poResults.length > 0 && (
                                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-64 overflow-y-auto">
                                        {poResults.map(po => (
                                            <div key={po.id} className="p-3 hover:bg-indigo-50 cursor-pointer border-b" onClick={() => selectPO(po)}>
                                                <div className="font-semibold text-indigo-700">{po.po_number}</div>
                                                <div className="text-sm text-slate-600">{po.vendor_name}</div>
                                                <div className="flex gap-4 text-xs text-slate-500 mt-1">
                                                    <span>Status: {po.status}</span>
                                                    <span>Pay Status: {po.payment_status}</span>
                                                    <span>{formatCurrency(po.grand_total)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </Card>

                    {/* Invoice Details */}
                    <Card className="erp-document-section p-6">
                        <h3 className="font-semibold mb-4">Invoice Details</h3>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label className="text-sm font-medium flex items-center gap-1">
                                    Invoice Date *
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Date you are recording this invoice</TooltipContent></Tooltip>
                                </label>
                                <Input type="date" value={formData.invoice_date}
                                    onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })} className="mt-1" />
                            </div>
                            <div>
                                <label className="text-sm font-medium flex items-center gap-1">
                                    Vendor Invoice No *
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Invoice number from the vendor invoice</TooltipContent></Tooltip>
                                </label>
                                <Input value={formData.vendor_invoice_no}
                                    onChange={(e) => setFormData({ ...formData, vendor_invoice_no: e.target.value })}
                                    className="mt-1" placeholder="Vendor invoice number" />
                            </div>
                            <div>
                                <label className="text-sm font-medium flex items-center gap-1">
                                    Vendor Invoice Date
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Date on the vendor invoice</TooltipContent></Tooltip>
                                </label>
                                <Input type="date" value={formData.vendor_invoice_date}
                                    onChange={(e) => setFormData({ ...formData, vendor_invoice_date: e.target.value })} className="mt-1" />
                            </div>
                            <div>
                                <label className="text-sm font-medium flex items-center gap-1">
                                    Due Date
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Payment due date</TooltipContent></Tooltip>
                                </label>
                                <Input type="date" value={formData.due_date}
                                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className="mt-1" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <div>
                                <label className="text-sm font-medium">Billing Address</label>
                                <select
                                    value={formData.billing_address_id}
                                    onChange={(e) => setFormData(prev => ({ ...prev, billing_address_id: e.target.value }))}
                                    disabled={!vendor}
                                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                                >
                                    <option value="">{loadingVendorAddresses ? 'Loading addresses...' : 'Select Billing Address'}</option>
                                    {normalizedVendorAddressOptions.map(address => (
                                        <option key={address.id || `${address.label}-${address.address_line1 || 'billing'}`} value={String(address.id || address.label)}>
                                            {getAddressLabel(address, 'Billing Address')}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-medium">Delivery Address</label>
                                <select
                                    value={formData.delivery_address_id}
                                    onChange={(e) => setFormData(prev => ({ ...prev, delivery_address_id: e.target.value }))}
                                    disabled={!vendor}
                                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                                >
                                    <option value="">{loadingVendorAddresses ? 'Loading addresses...' : 'Select Delivery Address'}</option>
                                    {normalizedVendorAddressOptions.map(address => (
                                        <option key={address.id || `${address.label}-${address.address_line1 || 'delivery'}-delivery`} value={String(address.id || address.label)}>
                                            {getAddressLabel(address, 'Delivery Address')}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {(selectedBillingAddress || selectedDeliveryAddress) && (
                                <>
                                    <div>{renderAddressCard('Billing Address Preview', selectedBillingAddress)}</div>
                                    <div>{renderAddressCard('Delivery Address Preview', selectedDeliveryAddress)}</div>
                                </>
                            )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <div className="relative">
                                <label className="text-sm font-medium flex items-center gap-1">
                                    <Truck size={14} /> Linked GRN Number(s)
                                    <Tooltip><TooltipTrigger><HelpCircle size={14} className="text-slate-400" /></TooltipTrigger>
                                        <TooltipContent>Search and link posted Inward GRNs from this vendor (optional)</TooltipContent></Tooltip>
                                </label>

                                {/* Selected GRNs */}
                                {selectedGRNs.length > 0 && (
                                    <div className="mt-1 mb-2 flex flex-wrap gap-2">
                                        {selectedGRNs.map(grn => (
                                            <div key={grn.grn_number} className="bg-green-100 px-2 py-1 rounded flex items-center gap-1 text-sm">
                                                <span className="text-green-800">{grn.grn_number}</span>
                                                {!editMode && <X size={12} className="cursor-pointer hover:text-red-600" onClick={() => removeGRN(grn.grn_number)} />}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* GRN Search */}
                                {!editMode && vendor && (
                                    <div className="relative">
                                        <Input
                                            value={grnSearch}
                                            onChange={(e) => searchGRNs(e.target.value)}
                                            placeholder="Search Posted Inward GRNs..."
                                            className="mt-1"
                                        />
                                        {grnResults.length > 0 && (
                                            <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                {grnResults.map(grn => (
                                                    <div key={grn.id} className="p-2 hover:bg-green-50 cursor-pointer border-b" onClick={() => selectGRN(grn)}>
                                                        <div className="font-medium text-green-700">{grn.grn_number}</div>
                                                        <div className="text-xs text-slate-500">{formatDateDisplay(grn.grn_date)}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                                {!vendor && !editMode && (
                                    <p className="text-xs text-slate-400 mt-1">Select a PO first to search GRNs</p>
                                )}
                            </div>
                            <div>
                                <label className="text-sm font-medium">Upload Invoice Copy (PDF/Image)</label>
                                <div className="mt-1 flex items-center gap-2">
                                    <Button type="button" variant="outline" onClick={() => invoiceInputRef.current?.click()}>
                                        <Upload size={14} className="mr-2" /> Choose File
                                    </Button>
                                    {invoiceFile && <span className="text-sm text-slate-600">{invoiceFile.name}</span>}
                                    <input type="file" ref={invoiceInputRef} className="hidden" accept=".pdf,.png,.jpg,.jpeg"
                                        onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)} />
                                </div>
                            </div>
                        </div>
                    </Card>

                    {/* Line Items */}
                    {items.length > 0 && (
                        <Card className="erp-document-section p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold">Billable Items ({items.length} items from {selectedPOs.length} PO(s))</h3>
                                <Button type="button" variant="outline" size="sm" onClick={billAll}>
                                    <Download size={14} className="mr-2" /> Bill All
                                </Button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-slate-100">
                                        <tr>
                                            <th className="p-3 text-left">PO Number</th>
                                            <th className="p-3 text-left">Item Code</th>
                                            <th className="p-3 text-left">Description</th>
                                            <th className="p-3 text-right">Ordered</th>
                                            <th className="p-3 text-right">Received</th>
                                            <th className="p-3 text-right">Already Billed</th>
                                            <th className="p-3 text-right text-indigo-600">Balance</th>
                                            <th className="p-3 text-right">Qty Billed *</th>
                                            <th className="p-3 text-center">Restrict</th>
                                            <th className="p-3 text-center">Unit</th>
                                            <th className="p-3 text-right">Rate</th>
                                            <th className="p-3 text-right">GST %</th>
                                            <th className="p-3 text-right">Tax</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((item, idx) => {
                                            const allowedQty = getVendorInvoiceAllowedQty(item)
                                            const isShortage = parseFloat(item.qty_billed) < allowedQty
                                            return (
                                                <Fragment key={idx}>
                                                    <tr className={`border-b ${isShortage ? 'bg-amber-50' : ''}`}>
                                                        <td className="p-3 text-indigo-600 font-medium">{item.po_number}</td>
                                                        <td className="p-3">{item.item_description}</td>
                                                        <td className="p-3 text-slate-600">{item.specifications || '-'}</td>
                                                        <td className="p-3 text-right">{formatSmartQuantity(item.ordered_qty)}</td>
                                                        <td className="p-3 text-right text-emerald-600">{formatSmartQuantity(item.received_qty)}</td>
                                                        <td className="p-3 text-right text-orange-600">{formatSmartQuantity(item.already_billed)}</td>
                                                        <td className="p-3 text-right text-indigo-600 font-semibold">{formatSmartQuantity(allowedQty)}</td>
                                                        <td className="p-3 text-right">
                                                            <Input
                                                                type="number"
                                                                step="0.001"
                                                                value={item.qty_billed}
                                                                onChange={(e) => updateItemQty(idx, e.target.value)}
                                                                className="w-28 text-right"
                                                                max={allowedQty}
                                                            />
                                                            <div className="mt-1 text-[11px] text-slate-500 whitespace-nowrap">
                                                                Max: {formatSmartQuantity(allowedQty)}
                                                            </div>
                                                        </td>
                                                        <td className="p-3 text-center">
                                                            <label className="inline-flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={Boolean(item.restrict_to_received_qty)}
                                                                    onChange={(e) => toggleQtyRestriction(idx, e.target.checked)}
                                                                />
                                                                <span>Restrict Qty</span>
                                                            </label>
                                                        </td>
                                                        <td className="p-3 text-center">{item.unit}</td>
                                                        <td className="p-3 text-right">{formatCurrency(item.rate)}</td>
                                                        <td className="p-3 text-right">{formatSmartQuantity(item.gst_percent || 0)}%</td>
                                                        <td className="p-3 text-right">{formatCurrency(item.gst_amount || 0)}</td>
                                                    </tr>
                                                    {item.clamp_message && (
                                                        <tr className="border-b border-t-0">
                                                            <td colSpan={13} className="px-3 pb-2 pt-0">
                                                                <div className="text-xs text-red-600 whitespace-nowrap overflow-x-auto">
                                                                    {item.clamp_message}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </Fragment>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-xs text-amber-600 mt-2">* Rows highlighted in amber indicate partial billing (qty billed &lt; balance)</p>
                        </Card>
                    )}

                    {(selectedPOs.length > 0 || displayedProformaInvoices.length > 0 || proformaDeductions.length > 0) && (
                        <Card className="erp-document-section p-6">
                            <h3 className="font-semibold mb-4">Vendor Proforma Invoice Deductions</h3>
                            {displayedProformaInvoices.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                                    No posted vendor proforma invoices are available for the selected Vendor PO.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {displayedProformaInvoices.map(pi => {
                                        const selectedDeduction = proformaDeductions.find(deduction => Number(deduction.pi_id) === Number(pi.id))
                                        const isSelected = Boolean(selectedDeduction)
                                        const isLocked = Boolean(selectedDeduction?.locked_by_full_invoice || isLockedProforma(pi))
                                        const maxDeduction =
                                            parseFloat((selectedDeduction?.pi_balance_amount || pi.balance_amount || selectedDeduction?.pi_total_amount || pi.total_amount) || 0) +
                                            (parseFloat(selectedDeduction?.original_deduction_amount) || 0)

                                        return (
                                            <div key={pi.id} className={`rounded-xl border p-4 ${isSelected ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200 bg-white'}`}>
                                                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                                    <div className="flex items-start gap-3">
                                                        <input
                                                            type="checkbox"
                                                            className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                            checked={isSelected}
                                                            disabled={isLocked}
                                                            onChange={(event) => handleToggleProformaDeduction(pi, event.target.checked)}
                                                        />
                                                        <div className="space-y-1">
                                                            <div className="font-mono text-sm font-semibold text-slate-900">{pi.pi_number}</div>
                                                            <div className="text-sm text-slate-600">
                                                                Linked to: {pi.linked_ref || '-'} | Date: {formatDateDisplay(pi.pi_date)}
                                                            </div>
                                                            <div className="text-sm text-slate-600">
                                                                Remaining Available: {formatCurrency(pi.balance_amount || selectedDeduction?.pi_balance_amount || pi.total_amount)}
                                                            </div>
                                                            {isLocked && (
                                                                <div className="text-sm font-medium text-amber-700">
                                                                    Locked because this invoice fully bills the received quantity for {pi.linked_ref || 'this Vendor PO'}.
                                                                </div>
                                                            )}
                                                            <div className="text-sm text-slate-600">
                                                                PI Total: {formatCurrency(pi.total_amount || selectedDeduction?.pi_total_amount || 0)}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="w-full md:w-52">
                                                        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-slate-500">Deduction Amount</label>
                                                        <Input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            max={maxDeduction || undefined}
                                                            value={isSelected ? selectedDeduction.deduction_amount : ''}
                                                            disabled={!isSelected || isLocked}
                                                            onChange={(event) => updateProformaDeductionAmount(pi.id, event.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </Card>
                    )}

                    {/* Terms & Notes */}
                    <Card className="erp-document-section p-6">
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                            <div>
                                <h3 className="font-semibold mb-4">{DOCUMENT_TERM_LABELS.vendor_invoice}</h3>
                                <textarea className="w-full border rounded-lg p-3 text-sm min-h-[150px]" value={formData.terms_conditions}
                                    onChange={(e) => setFormData({ ...formData, terms_conditions: e.target.value })}
                                    placeholder="Standard billing, verification, and payment terms..." />
                            </div>
                            <div>
                                <h3 className="font-semibold mb-4">Internal Notes</h3>
                                <textarea className="w-full border rounded-lg p-3 text-sm min-h-[150px]" value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    placeholder="Any additional notes..." />
                            </div>
                        </div>
                    </Card>

                    {/* Totals & Submit */}
                    {items.length > 0 && (
                        <Card className="erp-document-section p-6 bg-slate-50">
                            <div className="flex justify-between items-start">
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between gap-8"><span>Subtotal:</span><span className="font-medium">{formatCurrency(totals.subtotal)}</span></div>
                                    <div className="flex justify-between gap-8"><span>GST:</span><span className="font-medium">{formatCurrency(totals.totalGst)}</span></div>
                                    {totals.proformaDeductionTotal > 0 && (
                                        <div className="flex justify-between gap-8 border-t pt-2 text-red-600">
                                            <span>Proforma Deduction:</span><span className="font-medium">- {formatCurrency(totals.proformaDeductionTotal)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between gap-8 text-lg font-bold border-t pt-2">
                                        <span>Grand Total:</span><span className="text-green-600">{formatCurrency(totals.grandTotal)}</span>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                                    <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                                        <Save size={16} className="mr-2" /> {loading ? 'Saving...' : 'Save Invoice (Draft)'}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    )}
                </form>
            </div>
        </TooltipProvider>
    )
}

