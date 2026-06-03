'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, Trash2, Calendar, Info, Save, History } from 'lucide-react'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

export default function HolidayCalendar() {
    const [holidays, setHolidays] = useState([])
    const [loading, setLoading] = useState(true)
    const [yearFilter, setYearFilter] = useState(new Date().getFullYear().toString())
    const [showAdd, setShowAdd] = useState(false)
    const [newHoliday, setNewHoliday] = useState({ holiday_date: '', holiday_name: '', holiday_type: 'Company' })
    const [weeklyOffDays, setWeeklyOffDays] = useState([])
    const [savingWeeklyOff, setSavingWeeklyOff] = useState(false)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)

    const allDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

    useEffect(() => {
        fetchHolidays()
        fetchWeeklyOffDays()
    }, [yearFilter])

    const fetchHolidays = async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/holidays?year=${yearFilter}`)
            const data = await res.json()
            if (data.success) setHolidays(data.data || [])
        } catch (error) { console.error('Error:', error) }
        setLoading(false)
    }

    const fetchWeeklyOffDays = async () => {
        try {
            const res = await fetch('/api/weekly-off-days')
            const data = await res.json()
            if (data.success) {
                const days = data.data ? data.data.split(',').map(d => d.trim()) : ['Sunday']
                setWeeklyOffDays(days)
            }
        } catch (error) { console.error('Error:', error) }
    }

    const toggleWeeklyOffDay = (day) => {
        setWeeklyOffDays(prev => {
            if (prev.includes(day)) {
                return prev.filter(d => d !== day)
            } else {
                return [...prev, day]
            }
        })
    }

    const saveWeeklyOffDays = async () => {
        if (weeklyOffDays.length === 0) {
            toast.warning('Please select at least one weekly off day')
            return
        }
        setSavingWeeklyOff(true)
        try {
            const res = await fetch('/api/weekly-off-days', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ weekly_off_days: weeklyOffDays.join(', ') })
            })
            const data = await res.json()
            if (data.success) toast.success('Weekly off days saved!')
            else toast.error(data.error)
        } catch (error) { console.error('Error:', error) }
        setSavingWeeklyOff(false)
    }

    const addHoliday = async () => {
        if (!newHoliday.holiday_date || !newHoliday.holiday_name) { toast.warning('Date and Name are required'); return }
        try {
            const res = await fetch('/api/holidays', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...newHoliday })
            })
            const data = await res.json()
            if (data.success) {
                setNewHoliday({ holiday_date: '', holiday_name: '', holiday_type: 'Company' })
                setShowAdd(false)
                fetchHolidays()
            } else toast.error(data.error)
        } catch (error) { console.error('Error:', error) }
    }

    const deleteHoliday = async (id) => {
        const ok = await confirm({
            title: 'Delete holiday?',
            message: 'This will permanently remove the holiday from the calendar.',
            danger: true,
            confirmText: 'Delete',
            cancelText: 'Cancel'
        })
        if (!ok) return
        try {
            const res = await fetch(`/api/holidays/${id}`, { method: 'DELETE' })
            const data = await res.json()
            if (data.success) fetchHolidays()
        } catch (error) { console.error('Error:', error) }
    }

    const openAuditTrail = async (holiday) => {
        if (!holiday?.id) return
        try {
            const res = await fetch(`/api/audit-log?table_name=holidays&record_id=${holiday.id}`)
            const data = await res.json()
            if (data.success) {
                setAuditTrail(data.data || [])
                setShowAuditTrail(true)
            }
        } catch (error) {
            console.error('Error loading holiday audit trail:', error)
        }
    }

    const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i)

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center gap-2"><Calendar className="text-amber-600" /> Holiday Calendar</h1>
                    <p className="text-slate-500">Manage company holidays and weekly off days</p>
                </div>
                <div className="flex gap-2">
                    <Select value={yearFilter} onValueChange={setYearFilter}>
                        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>{years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button onClick={() => setShowAdd(!showAdd)} className="bg-amber-600 hover:bg-amber-700">
                        <Plus size={16} className="mr-2" /> Add Holiday
                    </Button>
                </div>
            </div>

            {/* Weekly Off Days Section */}
            <Card className="p-4 bg-purple-50 border-purple-200">
                <div className="flex items-start justify-between">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold text-purple-800">Weekly Off Days</h3>
                            <div className="relative group">
                                <Info size={16} className="text-purple-600 cursor-help" />
                                <div className="absolute left-0 top-6 hidden group-hover:block bg-slate-900 text-white text-xs rounded p-2 w-64 z-10">
                                    Select the days your company is closed every week. These days will be auto-marked as 'H' (Holiday) in the Daily Attendance grid. Employees who work on these days can still override the status.
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-4">
                            {allDays.map(day => (
                                <label key={day} className="flex items-center gap-2 cursor-pointer">
                                    <Checkbox
                                        checked={weeklyOffDays.includes(day)}
                                        onCheckedChange={() => toggleWeeklyOffDay(day)}
                                    />
                                    <span className={`text-sm ${weeklyOffDays.includes(day) ? 'font-medium text-purple-700' : 'text-slate-600'}`}>{day}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                    <Button onClick={saveWeeklyOffDays} disabled={savingWeeklyOff} size="sm" className="bg-purple-600 hover:bg-purple-700">
                        <Save size={14} className="mr-1" /> {savingWeeklyOff ? 'Saving...' : 'Save'}
                    </Button>
                </div>
                <p className="text-xs text-purple-600 mt-2">
                    Currently: <span className="font-medium">{weeklyOffDays.length > 0 ? weeklyOffDays.join(', ') : 'None selected'}</span>
                </p>
            </Card>

            {showAdd && (
                <Card className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <div><label className="text-sm font-medium">Date *</label><Input type="date" value={newHoliday.holiday_date} onChange={(e) => setNewHoliday({ ...newHoliday, holiday_date: e.target.value })} className="mt-1" /></div>
                        <div><label className="text-sm font-medium">Holiday Name *</label><Input value={newHoliday.holiday_name} onChange={(e) => setNewHoliday({ ...newHoliday, holiday_name: e.target.value })} className="mt-1" placeholder="e.g., Diwali" /></div>
                        <div>
                            <label className="text-sm font-medium">Type</label>
                            <Select value={newHoliday.holiday_type} onValueChange={(v) => setNewHoliday({ ...newHoliday, holiday_type: v })}>
                                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                <SelectContent><SelectItem value="National">National</SelectItem><SelectItem value="State">State</SelectItem><SelectItem value="Company">Company</SelectItem></SelectContent>
                            </Select>
                        </div>
                        <Button onClick={addHoliday}>Add</Button>
                    </div>
                </Card>
            )}

            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="text-left p-4">Date</th>
                                <th className="text-left p-4">Holiday Name</th>
                                <th className="text-left p-4">Type</th>
                                <th className="text-center p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan={4} className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : holidays.length === 0 ? (
                                <tr><td colSpan={4} className="p-8 text-center text-slate-500">No holidays for {yearFilter}</td></tr>
                            ) : holidays.map(h => (
                                <tr key={h.id} className="hover:bg-gray-50">
                                    <td className="p-4 font-medium">{formatDate(h.holiday_date)}</td>
                                    <td className="p-4">{h.holiday_name}</td>
                                    <td className="p-4"><span className={`px-2 py-1 rounded text-xs ${h.holiday_type === 'National' ? 'bg-red-100 text-red-800' : h.holiday_type === 'State' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100'}`}>{h.holiday_type}</span></td>
                                    <td className="p-4 text-center">
                                        <div className="flex items-center justify-center gap-2">
                                            <Button variant="outline" size="sm" onClick={() => openAuditTrail(h)}>
                                                <History size={14} className="mr-1" /> Audit
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={() => deleteHoliday(h.id)}><Trash2 size={14} className="text-red-500" /></Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title="Holiday Audit Trail"
                auditTrail={auditTrail}
            />
        </div>
    )
}

