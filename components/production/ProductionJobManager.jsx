'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, Search, Calendar, Clock, Activity, Users, Settings, Play, CheckCircle } from 'lucide-react'
import { MultiSelectDropdown } from '@/components/ui/MultiSelectDropdown'
import { formatDateDisplay, todayDateInput, toDateInputValue } from '@/lib/date-input'
import { toast, confirm } from '@/lib/feedback'

export default function ProductionJobManager() {
    const [activeTab, setActiveTab] = useState('start')
    const [loading, setLoading] = useState(false)

    // Data lists
    const [jobs, setJobs] = useState([])
    const [pendingItems, setPendingItems] = useState([])
    const [machines, setMachines] = useState([])
    const [employees, setEmployees] = useState([])
    const [customers, setCustomers] = useState([])

    // Planning State
    const [planData, setPlanData] = useState({
        customer_id: '',
        job_date: todayDateInput(),
        start_time: '', // "10:00"
        notes: '',
        selectedItemIds: [], // array of wo_item_id
        selectedMachineIds: [],
        selectedEmployeeIds: []
    })

    // EOD / Finalize State
    const [selectedJob, setSelectedJob] = useState(null)
    const [finalizeData, setFinalizeData] = useState({
        end_time: '18:00',
        quantities: {} // { pji_id: val }
    })
    const [showFinalizeModal, setShowFinalizeModal] = useState(false)
    const [showEditModal, setShowEditModal] = useState(false)
    const [editData, setEditData] = useState({})

    useEffect(() => {
        fetchInitialData()
        fetchJobs()
    }, [])

    useEffect(() => {
        if (planData?.customer_id || activeTab === 'start') {
            // We could fetch pending items whenever start tab or customer changes
            // Implemented in fetchPendingItems
            fetchPendingItems()
        }
    }, [planData.customer_id, activeTab])

    // Helpers
    const toLocalTime = (iso) => {
        if (!iso) return '';
        const d = new Date(iso);
        return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    };
    const toLocalDate = (isoOrString) => toDateInputValue(isoOrString)

    const fetchInitialData = async () => {
        try {
            const [mRes, eRes, cRes] = await Promise.all([
                fetch('/api/machines'),
                fetch('/api/employees?status=Active'), // Fetch Active Employees
                fetch('/api/customers')
            ])
            const mData = await mRes.json()
            const eData = await eRes.json()
            const cData = await cRes.json()

            if (mData.success) {
                // Force IDs to be Numbers ensures compatibility with editData (which uses Numbers)
                const machinesNum = mData.data.map(m => ({ ...m, id: Number(m.id) }));
                setMachines(machinesNum)
            }
            if (eData.success) {
                const employeesNum = eData.data.map(e => ({ ...e, id: Number(e.id) }));
                setEmployees(employeesNum)
            }
            if (cData.success) setCustomers(cData.data)

            fetchPendingItems()
        } catch (e) {
            console.error(e)
        }
    }

    const fetchPendingItems = async () => {
        try {
            let url = '/api/production-jobs/pending-items'
            if (planData.customer_id) url += `&customer_id=${planData.customer_id}`

            const res = await fetch(url)
            const data = await res.json()
            if (data.success) setPendingItems(data.data)
        } catch (e) { console.error(e) }
    }

    const fetchJobs = async () => {
        try {
            const res = await fetch('/api/production-jobs')
            const data = await res.json()
            if (data.success) setJobs(data.data)
        } catch (e) { console.error(e) }
    }

    // DEBUG: Monitor machineIds state
    useEffect(() => {
        if (showEditModal) {
            console.log('DEBUG: editData.machineIds changed:', editData.machineIds);
        }
    }, [editData.machineIds, showEditModal]);

    // Planning Handlers
    const toggleItemSelection = (id) => {
        setPlanData(prev => {
            const newIds = prev.selectedItemIds.includes(id)
                ? prev.selectedItemIds.filter(x => x !== id)
                : [...prev.selectedItemIds, id]
            return { ...prev, selectedItemIds: newIds }
        })
    }

    const toggleMachineSelection = (id) => {
        setPlanData(prev => {
            const newIds = prev.selectedMachineIds.includes(id)
                ? prev.selectedMachineIds.filter(x => x !== id)
                : [...prev.selectedMachineIds, id]
            return { ...prev, selectedMachineIds: newIds }
        })
    }

    const toggleEmployeeSelection = (id) => {
        setPlanData(prev => {
            const newIds = prev.selectedEmployeeIds.includes(id)
                ? prev.selectedEmployeeIds.filter(x => x !== id)
                : [...prev.selectedEmployeeIds, id]
            return { ...prev, selectedEmployeeIds: newIds }
        })
    }

    const handleStartJob = async () => {
        if (planData.selectedItemIds.length === 0) { toast.warning('Select at least one Line Item'); return; }
        // if(planData.selectedEmployeeIds.length === 0) { toast.warning('Select at least one Employee'); return; }

        setLoading(true)
        try {
            // Prepare Payload
            const itemsPayload = pendingItems
                .filter(i => planData.selectedItemIds.includes(i.wo_item_id))
                .map(i => ({
                    work_order_id: i.work_order_id,
                    wo_item_id: i.wo_item_id,
                    item_description: i.operation || i.item_code,

                    planned_quantity: i.pending_qty // Pass the pending quantity as the target/planned quantity
                }))

            // Format start_time to ISO if provided
            let startIso = null;
            if (planData.start_time) {
                startIso = `${planData.job_date}T${planData.start_time}:00`;
            }

            const payload = {
                job_date: planData.job_date,
                start_time: startIso,
                notes: planData.notes,
                status: 'WIP',
                items: itemsPayload,
                employees: planData.selectedEmployeeIds,
                machines: planData.selectedMachineIds,
                supervisor_id: 1
            }

            const res = await fetch('/api/production-jobs', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()

            if (data.success) {
                toast.success('Production Started! Job is now WIP.')
                setPlanData({ ...planData, selectedItemIds: [], selectedMachineIds: [], selectedEmployeeIds: [], notes: '' })
                fetchJobs()
                fetchPendingItems()
                setActiveTab('wip')
            } else {
                toast.error(data.error)
            }

        } catch (e) {
            console.error(e)
            toast.error('Error starting job')
        }
        setLoading(false)
    }

    // Finalize Handlers
    const openFinalizeModal = async (job) => {
        // Fetch full job details
        const res = await fetch(`/api/production-jobs/${job.id}`, { cache: 'no-store' }) // Prevent caching
        const data = await res.json()
        if (data.success) {
            setSelectedJob(data.data)
            // Init quantities
            const qtyMap = {}
            data.data.items.forEach(i => qtyMap[i.id] = '') // empty initially

            // Pre-fill times
            const sTime = toLocalTime(data.data.start_time) || '09:00';

            setFinalizeData({
                job_date: toLocalDate(data.data.job_date) || todayDateInput(),
                start_time: sTime,
                end_time: '18:00',
                quantities: qtyMap
            })
            setShowFinalizeModal(true)
        }
    }

    // Auto-calculate Machine Hours
    const calculateMachineHours = () => {
        if (!finalizeData.start_time || !finalizeData.end_time || !selectedJob?.machines) return '0.00'
        try {
            const start = new Date(`${finalizeData.job_date}T${finalizeData.start_time}:00`)
            const end = new Date(`${finalizeData.job_date}T${finalizeData.end_time}:00`)
            let diff = (end - start) / (1000 * 60 * 60) // hours
            if (diff < 0) diff += 24; // Handle overnight? Assuming same day for now or user manual adjustment

            const total = diff * selectedJob.machines.length
            return total.toFixed(2)
        } catch (e) { return 'Error' }
    }

    // Edit Handlers
    const openEditModal = async (job) => {
        const res = await fetch(`/api/production-jobs/${job.id}`, { cache: 'no-store' }) // Prevent caching
        const data = await res.json()
        if (data.success) {
            setSelectedJob(data.data)
            // Pre-fill edit data
            setEditData({
                notes: data.data.notes,
                job_date: toLocalDate(data.data.job_date),
                start_time: toLocalTime(data.data.start_time),
                machineIds: data.data.machines.map(m => Number(m.machine_id)),
                employeeIds: data.data.employees.map(e => Number(e.employee_id))
            })
            setShowEditModal(true)
        }
    }
    const handleEditSave = async () => {
        setLoading(true)
        try {
            // Combine Date and Time for Timestamp
            let startIso = null;
            if (editData.job_date && editData.start_time) {
                startIso = `${editData.job_date}T${editData.start_time}:00`;
            } else if (editData.start_time && selectedJob?.job_date) {
                // Fallback if user cleared date but kept time? Or just use existing date
                const baseDate = editData.job_date || toLocalDate(selectedJob.job_date)
                startIso = `${baseDate}T${editData.start_time}:00`;
            }

            console.log('Frontend Edit Payload:', { // Debug Log
                notes: editData.notes,
                job_date: editData.job_date,
                start_time: startIso,
                machines: editData.machineIds
            });

            const payload = {
                action: 'update_details',
                notes: editData.notes,
                job_date: editData.job_date,
                start_time: startIso,
                machines: editData.machineIds,
                employees: editData.employeeIds
            }

            const res = await fetch(`/api/production-jobs/${selectedJob.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Job Details Updated!')
                setShowEditModal(false)
                fetchJobs() // refresh list
            } else {
                toast.error(data.error)
            }
        } catch (e) {
            console.error(e)
            toast.error('Error updating job')
        }
        setLoading(false)
    }


    const handleFinalize = async () => {
        setLoading(true)
        try {
            // Build updates
            const itemsUpdate = Object.keys(finalizeData.quantities).map(pji_id => ({
                id: pji_id,
                produced_quantity: parseFloat(finalizeData.quantities[pji_id] || 0)
            }))

            // Format Times to ISO
            let endIso = null;
            let startIso = null;
            if (finalizeData.end_time && selectedJob) {
                // Use job date from state (in case it matters, mostly using passed date)
                endIso = `${finalizeData.job_date}T${finalizeData.end_time}:00`;
            }
            if (finalizeData.start_time) {
                startIso = `${finalizeData.job_date}T${finalizeData.start_time}:00`;
            }

            const payload = {
                action: 'final_log',
                status: 'Completed',
                end_time: endIso,
                start_time: startIso,
                items_update: itemsUpdate
            }

            const res = await fetch(`/api/production-jobs/${selectedJob.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            const data = await res.json()
            if (data.success) {
                toast.success('Job Finalized & Stock Posted!')
                setShowFinalizeModal(false)
                fetchJobs()
                fetchPendingItems() // Update pending counts
            } else {
                toast.error(data.error)
            }
        } catch (e) {
            console.error(e)
            toast.error('Error finalizing')
        }
        setLoading(false)
    }


    return (
        <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <h1 className="flex items-center gap-2 text-2xl font-semibold"><Settings className="text-blue-600" /> Production Planning & Execution</h1>
                <p className="mt-1 text-sm text-muted-foreground">Plan jobs, assign resources, and track active production work.</p>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                    <TabsTrigger value="start">Plan New Job</TabsTrigger>
                    <TabsTrigger value="wip">Active Jobs (WIP)</TabsTrigger>
                    <TabsTrigger value="history">Job History</TabsTrigger>
                </TabsList>

                {/* TAB 1: START NEW JOB */}
                <TabsContent value="start" className="space-y-4">
                    <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                        <CardHeader><CardTitle>1. Job Setup</CardTitle></CardHeader>
                        <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="space-y-2">
                                <Label>Select Customer (Optional Filter)</Label>
                                <MultiSelectDropdown
                                    options={[
                                        { label: 'All Customers', value: 'all' },
                                        ...customers.map(c => ({ label: c.customer_name, value: String(c.id) }))
                                    ]}
                                    selected={Array.isArray(planData.customer_id) ? planData.customer_id : (planData.customer_id ? [planData.customer_id] : ['all'])}
                                    onChange={(val) => {
                                        // If 'all' is selected/deselected logic is handled by component mostly, but if array comes back empty we set to 'all' or empty?
                                        // Let's standardise: empty array = all, or ['all'] = all.
                                        // Our Service expects single ID currently, we need to update Service first?
                                        // No, let's update Frontend State first.
                                        setPlanData({ ...planData, customer_id: val.includes('all') ? ['all'] : val })
                                    }}
                                    placeholder="Select Customers..."
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Job Date</Label>
                                <Input type="date" value={planData.job_date} onChange={e => setPlanData({ ...planData, job_date: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label>Start Time</Label>
                                <Input type="time" value={planData.start_time} onChange={e => setPlanData({ ...planData, start_time: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label>Notes</Label>
                                <Input placeholder="Shift notes..." value={planData.notes} onChange={e => setPlanData({ ...planData, notes: e.target.value })} />
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* COLUMN 1: SELECT ITEMS */}
                        <Card className="rounded-xl border-0 bg-white p-6 shadow-sm md:col-span-2">
                            <CardHeader><CardTitle className="text-base flex justify-between">2. Select Pending Items <Badge variant="secondary">{planData.selectedItemIds.length} selected</Badge></CardTitle></CardHeader>
                            <CardContent className="h-96 overflow-y-auto">
                                <table className="w-full text-sm">
                                    <thead className="sticky top-0 bg-gray-50">
                                        <tr>
                                            <th className="p-2 w-8"></th>
                                            <th className="p-2 text-left whitespace-nowrap w-[150px]">WO #</th>
                                            <th className="p-2 text-left">Item</th>
                                            <th className="p-2 text-center">Status</th>
                                            <th className="p-2 text-right">Ordered</th>
                                            <th className="p-2 text-right text-orange-600">Pending</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {pendingItems.map(item => (
                                            <tr key={item.wo_item_id} className="cursor-pointer hover:bg-gray-50" onClick={() => toggleItemSelection(item.wo_item_id)}>
                                                <td className="p-2"><Checkbox checked={planData.selectedItemIds.includes(item.wo_item_id)} /></td>
                                                <td className="p-2 font-medium whitespace-nowrap">{item.wo_number}</td>
                                                <td className="p-2">
                                                    <div className="bg-white border rounded p-2 max-w-[250px] shadow-sm">
                                                        <div className="font-medium text-sm text-wrap" title={item.item_code}>{item.item_code}</div>
                                                        <div className="text-xs text-slate-500 mt-1">{item.operation}</div>
                                                    </div>
                                                </td>
                                                <td className="p-2 text-center">
                                                    {item.in_progress && <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50">In Progress</Badge>}
                                                </td>
                                                <td className="p-2 text-right">{parseFloat(item.ordered_qty).toFixed(0)}</td>
                                                <td className="p-2 text-right font-bold text-orange-600">{parseFloat(item.pending_qty).toFixed(0)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>

                        {/* COLUMN 2: RESOURCES */}
                        <div className="space-y-6">
                            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                                <CardHeader><CardTitle className="text-base">3. Select Machines</CardTitle></CardHeader>
                                <CardContent className="max-h-48 overflow-y-auto space-y-2">
                                    {machines.map(m => (
                                        <div key={m.id} className="flex items-center space-x-2">
                                            <Checkbox id={`m-${m.id}`} checked={planData.selectedMachineIds.includes(m.id)} onCheckedChange={() => toggleMachineSelection(m.id)} />
                                            <label htmlFor={`m-${m.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">{m.machine_name}</label>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                            <Card className="rounded-xl border-0 bg-white p-6 shadow-sm">
                                <CardHeader><CardTitle className="text-base">4. Select Employees</CardTitle></CardHeader>
                                <CardContent className="max-h-48 overflow-y-auto space-y-2">
                                    {employees.map(e => (
                                        <div key={e.id} className="flex items-center space-x-2">
                                            <Checkbox id={`e-${e.id}`} checked={planData.selectedEmployeeIds.includes(e.id)} onCheckedChange={() => toggleEmployeeSelection(e.id)} />
                                            <label htmlFor={`e-${e.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">{e.employee_code} - {e.name}</label>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>

                            <Button className="w-full bg-slate-900 py-6 text-lg text-white transition-all hover:bg-slate-800" onClick={handleStartJob} disabled={loading}>
                                <Play className="mr-2 fill-white" /> Start Production
                            </Button>
                        </div>
                    </div>
                </TabsContent>

                {/* TAB 2 & 3: LISTS */}
                {['wip', 'history'].map(status => (
                    <TabsContent key={status} value={status}>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {jobs.filter(j => status === 'wip' ? ['Draft', 'WIP'].includes(j.status) : ['Completed', 'Cancelled'].includes(j.status)).map(job => (
                                <Card key={job.id} className="rounded-xl border-0 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                                    <CardHeader className="pb-2">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <CardTitle>{job.job_number}</CardTitle>
                                                <div className="text-sm text-slate-500">{formatDateDisplay(job.job_date)}</div>
                                            </div>
                                            <Badge className={job.status === 'WIP' ? 'bg-blue-100 text-blue-800' : (job.status === 'Completed' ? 'bg-green-100 text-green-800' : 'bg-slate-100')}>{job.status}</Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-sm space-y-2">
                                            {/* Show snapshot of items */}
                                            {/* We don't have items in list view unless we fetch deep or include in list query. Assuming we need to fetch individual to finalize. */}
                                            {/* For now just Actions */}
                                            <div className="flex justify-end pt-4">
                                                {status === 'wip' && (
                                                    <>
                                                        <Button size="sm" onClick={() => openFinalizeModal(job)} className="bg-green-600 hover:bg-green-700">
                                                            <CheckCircle size={16} className="mr-2" /> Finalize
                                                        </Button>
                                                        <Button size="sm" variant="outline" onClick={() => openEditModal(job)} className="ml-2">
                                                            <Settings size={16} className="mr-2" /> Edit
                                                        </Button>
                                                    </>
                                                )}
                                                {status === 'history' && (
                                                    <Button size="sm" variant="outline">View Report</Button>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </TabsContent>
                ))}
            </Tabs>

            {/* FINALIZE MODAL */}
            <Dialog open={showFinalizeModal} onOpenChange={setShowFinalizeModal}>
                <DialogContent className="max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Finalize Daily Production - {selectedJob?.job_number}</DialogTitle>
                    </DialogHeader>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-4">
                        <div className="space-y-2">
                            <Label>Start Time</Label>
                            <Input type="time" value={finalizeData.start_time || ''} onChange={e => setFinalizeData({ ...finalizeData, start_time: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label>End Time</Label>
                            <Input type="time" value={finalizeData.end_time} onChange={e => setFinalizeData({ ...finalizeData, end_time: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label>Total Machine Hours</Label>
                            <Input disabled value={calculateMachineHours()} className="bg-slate-100 font-bold" />
                        </div>
                    </div>

                    <div className="border rounded-md p-4 bg-slate-50">
                        <h4 className="font-semibold mb-4">Enter Produced Quantities</h4>
                        <table className="w-full text-sm">
                            <thead>
                                <tr>
                                    <th className="text-left pb-2">Item</th>
                                    <th className="text-right pb-2">Target</th>
                                    <th className="text-right pb-2">Produced Today</th>
                                </tr>
                            </thead>
                            <tbody>
                                {selectedJob?.items?.map(item => (
                                    <tr key={item.id} className="border-b">
                                        <td className="py-2">
                                            <div className="font-medium">{item.item_code}</div>
                                            <div className="text-xs text-slate-500">{item.wo_number}</div>
                                        </td>
                                        <td className="text-right py-2 text-slate-500">{parseFloat(item.planned_quantity || 0).toFixed(2)}</td>
                                        <td className="text-right py-2">
                                            <Input
                                                type="number"
                                                className="w-32 ml-auto text-right"
                                                placeholder="0.00"
                                                value={finalizeData.quantities[item.id] || ''}
                                                onChange={e => setFinalizeData({
                                                    ...finalizeData,
                                                    quantities: { ...finalizeData.quantities, [item.id]: e.target.value }
                                                })}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowFinalizeModal(false)}>Cancel</Button>
                        <Button onClick={handleFinalize} disabled={loading} className="bg-green-600 hover:bg-green-700">Finalize</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* EDIT JOB MODAL */}
            <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
                <DialogContent className="max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Edit Job Details - {selectedJob?.job_number}</DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Job Date</Label>
                                <Input type="date" value={editData.job_date || ''} onChange={e => setEditData({ ...editData, job_date: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label>Start Time</Label>
                                <Input type="time" value={editData.start_time || ''} onChange={e => setEditData({ ...editData, start_time: e.target.value })} />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Notes</Label>
                            <Input value={editData.notes || ''} onChange={e => setEditData({ ...editData, notes: e.target.value })} />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Card>
                                <CardHeader><CardTitle className="text-sm">Machines</CardTitle></CardHeader>
                                <CardContent className="h-48 overflow-y-auto space-y-2">
                                    {machines.map(m => {
                                        const isChecked = editData.machineIds?.includes(m.id);

                                        return (
                                            <div key={m.id} className="flex items-center space-x-2">
                                                <Checkbox
                                                    id={`edit-m-${m.id}`}
                                                    checked={isChecked}
                                                    onCheckedChange={(checked) => {
                                                        const current = editData.machineIds || []
                                                        let newIds = checked ? [...current, m.id] : current.filter(id => id !== m.id)
                                                        newIds = [...new Set(newIds)] // Deduplicate
                                                        setEditData({ ...editData, machineIds: newIds })
                                                    }}
                                                />
                                                <label htmlFor={`edit-m-${m.id}`} className="text-sm">{m.machine_name}</label>
                                            </div>
                                        )
                                    })}
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader><CardTitle className="text-sm">Employees</CardTitle></CardHeader>
                                <CardContent className="h-48 overflow-y-auto space-y-2">
                                    {employees.map(e => (
                                        <div key={e.id} className="flex items-center space-x-2">
                                            <Checkbox
                                                id={`edit-e-${e.id}`}
                                                checked={editData.employeeIds?.includes(e.id)}
                                                onCheckedChange={(checked) => {
                                                    const current = editData.employeeIds || []
                                                    let newIds = checked ? [...current, e.id] : current.filter(id => id !== e.id)
                                                    newIds = [...new Set(newIds)] // Deduplicate
                                                    setEditData({ ...editData, employeeIds: newIds })
                                                }}
                                            />
                                            <label htmlFor={`edit-e-${e.id}`} className="text-sm">{e.employee_code} - {e.name}</label>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowEditModal(false)}>Cancel</Button>
                        <Button onClick={handleEditSave} disabled={loading} className="bg-blue-600 hover:bg-blue-700">Save Changes</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}

