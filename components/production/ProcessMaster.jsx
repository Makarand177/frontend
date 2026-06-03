'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table'
import { Plus, Search, Pencil, Power, RefreshCw, Settings, Clock, Layers3, Factory, Sparkles } from 'lucide-react'

const API = '/api'

const CATEGORIES = ['Machining', 'Welding', 'Finishing', 'Assembly', 'Inspection', 'Heat Treatment', 'Surface Treatment', 'Other']

const emptyForm = {
  process_name: '',
  description: '',
  category: '',
  default_estimated_time_minutes: ''
}

function SearchablePicker({ items, value, placeholder, searchPlaceholder, onSelect, getLabel, getSearchText }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selectedItem = items.find(item => String(item.id) === String(value))
  const normalized = query.trim().toLowerCase()
  const filtered = normalized
    ? items.filter(item => getSearchText(item).toLowerCase().includes(normalized)).slice(0, 20)
    : items.slice(0, 20)

  return (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <Input
        value={open ? query : (selectedItem ? getLabel(selectedItem) : '')}
        onChange={e => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => { setQuery(selectedItem ? getLabel(selectedItem) : query); setOpen(true) }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={selectedItem ? getLabel(selectedItem) : placeholder}
        className="pl-9 bg-white"
      />
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 z-20 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
          <div className="px-3 py-2 text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-100">{searchPlaceholder}</div>
          <div className="max-h-56 overflow-y-auto">
            {filtered.length > 0 ? filtered.map(item => (
              <button
                key={item.id}
                type="button"
                onMouseDown={() => { onSelect(String(item.id), item); setQuery(getLabel(item)); setOpen(false) }}
                className="w-full px-3 py-2.5 text-left hover:bg-slate-50 border-b border-slate-100 last:border-b-0"
              >
                <div className="text-sm font-medium text-slate-800">{getLabel(item)}</div>
              </button>
            )) : <div className="px-3 py-3 text-sm text-slate-400">No matches found</div>}
          </div>
        </div>
      )}
    </div>
  )
}

export default function ProcessMaster() {
  const [processes, setProcesses] = useState([])
  const [filtered, setFiltered] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('all')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const categoryOptions = CATEGORIES.map(category => ({ id: category, name: category }))
  const activeCount = processes.filter(proc => proc.is_active).length
  const inactiveCount = processes.length - activeCount
  const configuredEstimates = processes.filter(proc => Number(proc.default_estimated_time_minutes || 0) > 0).length

  useEffect(() => { fetchProcesses() }, [])

  useEffect(() => {
    let result = [...processes]
    if (search) result = result.filter(p =>
      p.process_name.toLowerCase().includes(search.toLowerCase()) ||
      p.process_code.toLowerCase().includes(search.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(search.toLowerCase())
    )
    if (activeFilter !== 'all') result = result.filter(p => String(p.is_active) === activeFilter)
    setFiltered(result)
  }, [processes, search, activeFilter])

  const fetchProcesses = async () => {
    try {
      setLoading(true)
      const res = await fetch(`${API}/processes`)
      const data = await res.json()
      if (data.success) setProcesses(data.data)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const openCreate = () => {
    setEditingId(null); setForm(emptyForm); setFormError(''); setShowForm(true)
  }

  const openEdit = (proc) => {
    setEditingId(proc.id)
    setForm({
      process_code: proc.process_code || '',
      process_name: proc.process_name || '',
      description: proc.description || '',
      category: proc.category || '',
      default_estimated_time_minutes: proc.default_estimated_time_minutes || ''
    })
    setFormError('')
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!form.process_name.trim()) { setFormError('Process name is required'); return }
    setSaving(true); setFormError('')
    try {
      const url = editingId ? `${API}/processes/${editingId}` : `${API}/processes`
      const method = editingId ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form })
      })
      const data = await res.json()
      if (data.success) { setShowForm(false); fetchProcesses() }
      else setFormError(data.error || 'Something went wrong')
    } catch (e) { setFormError('Network error') }
    finally { setSaving(false) }
  }

  const handleToggle = async (proc) => {
    try {
      await fetch(`${API}/processes/${proc.id}/toggle`, { method: 'PUT' })
      fetchProcesses()
    } catch (e) { console.error(e) }
  }

  if (showForm) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{editingId ? 'Edit Process' : 'New Process'}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{editingId ? 'Update the manufacturing process details' : 'Define a new manufacturing operation'}</p>
          </div>
          <div className="flex gap-3">
            <Button onClick={handleSave} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{saving ? 'Saving...' : editingId ? 'Update Process' : 'Create Process'}</Button>
            <Button onClick={() => setShowForm(false)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">&larr; Back to List</Button>
          </div>
        </div>
        </div>

        <div className="max-w-3xl space-y-6 rounded-xl bg-white p-6 shadow-sm">
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2 rounded-md">{formError}</div>
          )}

          {/* Process Code - read-only on create, badge on edit */}
          <div className="space-y-1.5">
            <Label>Process Code</Label>
            {editingId ? (
              <div className="flex items-center gap-2">
                <Input value={form.process_code || ''} readOnly disabled className="max-w-[160px] font-mono bg-slate-50" />
                <span className="text-xs text-slate-400">(auto-assigned, non-editable)</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 h-10 px-3 border border-slate-200 rounded-md bg-slate-50 max-w-[280px]">
                <span className="text-sm text-slate-400 italic">Will be auto-assigned (e.g. PROC-0001)</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Process Name <span className="text-red-500">*</span></Label>
              <Input value={form.process_name} onChange={e => setForm({ ...form, process_name: e.target.value })} placeholder="e.g. CNC Drilling" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <SearchablePicker
                items={categoryOptions}
                value={form.category}
                placeholder="Search category..."
                searchPlaceholder="Process categories"
                onSelect={(value) => setForm({ ...form, category: value })}
                getLabel={(category) => category.name}
                getSearchText={(category) => category.name}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe what this process involves..." />
          </div>

          <div className="space-y-1.5">
            <Label>Default Est. Time (minutes)</Label>
            <Input type="number" value={form.default_estimated_time_minutes} onChange={e => setForm({ ...form, default_estimated_time_minutes: e.target.value })} placeholder="e.g. 45" min="0" />
          </div>

          <div className="flex gap-3 pt-2">
            <Button onClick={() => setShowForm(false)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">{saving ? 'Saving...' : editingId ? 'Update Process' : 'Create Process'}</Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              <Sparkles size={12} /> Production Master
            </div>
            <h1 className="mt-3 text-2xl font-semibold text-slate-900">Process Master</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Define every manufacturing operation once, then reuse it in workflow templates, work order workflows, scheduling, and production tracking.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={fetchProcesses} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'animate-spin mr-2' : 'mr-2'} /> Refresh
            </Button>
            <Button onClick={openCreate} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> New Process</Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Active</span>
            <Factory size={16} className="text-emerald-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900 mt-3">{activeCount}</div>
          <p className="text-sm text-slate-500 mt-1">Processes ready to use in live workflows</p>
        </div>
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Inactive</span>
            <Layers3 size={16} className="text-amber-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900 mt-3">{inactiveCount}</div>
          <p className="text-sm text-slate-500 mt-1">Kept for history but hidden from new planning</p>
        </div>
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Time Setup</span>
            <Clock size={16} className="text-blue-500" />
          </div>
          <div className="text-3xl font-bold text-slate-900 mt-3">{configuredEstimates}</div>
          <p className="text-sm text-slate-500 mt-1">Processes with default estimated time configured</p>
        </div>
      </div>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-6">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by name, code..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 w-72"
            />
          </div>
          <div className="flex gap-1">
            {[['all', 'All'], ['true', 'Active'], ['false', 'Inactive']].map(([v, l]) => (
              <Button key={v} size="sm" variant={activeFilter === v ? 'default' : 'outline'} onClick={() => setActiveFilter(v)}>{l}</Button>
            ))}
          </div>
          <span className="text-sm text-slate-500 ml-auto">{filtered.length} process{filtered.length !== 1 ? 'es' : ''}</span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-400 mx-auto"></div><p className="text-slate-500 mt-4">Loading...</p></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <Settings className="mx-auto h-12 w-12 text-slate-300" />
          <p className="text-slate-500 mt-4">{search ? 'No processes match your search.' : 'No processes yet. Add your first one!'}</p>
          {!search && <Button onClick={openCreate} className="mt-4 bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> New Process</Button>}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Process Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Est. Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(proc => (
                <TableRow key={proc.id} className={`${!proc.is_active ? 'opacity-50' : ''} hover:bg-gray-50`}>
                  <TableCell className="font-mono text-sm font-medium">{proc.process_code}</TableCell>
                  <TableCell>
                    <div className="font-semibold text-slate-900">{proc.process_name}</div>
                    {proc.description && <div className="text-xs text-slate-400 mt-0.5 max-w-xs truncate">{proc.description}</div>}
                  </TableCell>
                  <TableCell className="text-slate-600">{proc.category || '-'}</TableCell>
                  <TableCell className="text-slate-600">
                    {proc.default_estimated_time_minutes > 0
                      ? (proc.default_estimated_time_minutes >= 60
                        ? `${Math.floor(proc.default_estimated_time_minutes / 60)}h ${proc.default_estimated_time_minutes % 60}m`
                        : `${proc.default_estimated_time_minutes}m`)
                      : '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={proc.is_active ? 'default' : 'secondary'}>{proc.is_active ? 'Active' : 'Inactive'}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(proc)} title="Edit"><Pencil size={16} /></Button>
                    <Button size="sm" variant="ghost" onClick={() => handleToggle(proc)} title={proc.is_active ? 'Deactivate' : 'Activate'}>
                      <Power size={16} className={proc.is_active ? 'text-red-500' : 'text-green-600'} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

