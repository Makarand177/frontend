'use client'
import { useState, useEffect, useMemo, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Plus, Pencil, Trash2, RefreshCw, Loader2, X, Save, Layers, Clock, GripVertical, Eye, Search } from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'

const API = '/api'

// â”€â”€â”€ Process search (dropdown above input) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function ProcessSearch({ onSelect }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const timer = useRef(null)

  useEffect(() => {
    if (!query.trim()) { setResults([]); setOpen(false); return }
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`${API}/processes?search=${encodeURIComponent(query)}`)
        const data = await res.json()
        if (data.success) {
          setResults(data.data.filter(p => p.is_active))
          setOpen(true)
        }
      } catch (e) { console.error(e) }
      finally { setLoading(false) }
    }, 200)
  }, [query])

  const select = (proc) => { onSelect(proc); setQuery(''); setResults([]); setOpen(false) }

  return (
    <div className="relative">
      {open && results.length > 0 && (
        <div className="absolute bottom-full left-0 right-0 mb-1 z-30 bg-white border border-slate-200 rounded-md shadow-lg overflow-hidden max-h-52 overflow-y-auto">
          {results.map(proc => (
            <button key={proc.id} onMouseDown={() => select(proc)}
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 text-left transition-colors">
              <span className="text-xs font-mono text-slate-400 w-20 flex-shrink-0">{proc.process_code}</span>
              <span className="flex-1 text-sm text-slate-800">{proc.process_name}</span>
              {proc.default_estimated_time_minutes > 0 && (
                <span className="flex items-center gap-1 text-xs text-slate-400 flex-shrink-0">
                  <Clock size={10} />{proc.default_estimated_time_minutes}m
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {open && results.length === 0 && query && !loading && (
        <div className="absolute bottom-full left-0 right-0 mb-1 z-30 bg-white border border-slate-200 rounded-md px-3 py-2.5 text-sm text-slate-400 shadow-lg">
          No processes found for &quot;{query}&quot;
        </div>
      )}
      <Input
        value={query}
        onChange={e => setQuery(e.target.value)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search processes to add..."
        className="pr-8"
      />
      {loading && <Loader2 size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 animate-spin" />}
    </div>
  )
}

// â”€â”€â”€ Insert-between selector for process search â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function InsertAfterSearch({ afterIndex, onInsert, onClose }) {
  return (
    <div className="flex items-center gap-2 py-1 px-2 bg-blue-50 border border-blue-200 rounded-md">
      <span className="text-xs text-blue-600 font-medium whitespace-nowrap">After #{afterIndex + 1}:</span>
      <div className="flex-1">
        <ProcessSearch onSelect={(proc) => { onInsert(proc, afterIndex); onClose() }} />
      </div>
      <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
    </div>
  )
}

// â”€â”€â”€ Step row with drag handle â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function StepRow({ step, index, onRemove, onToggleQC, onDragStart, onDragOver, onDrop, isDraggingOver }) {
  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => { e.preventDefault(); onDragOver(index) }}
      onDrop={() => onDrop(index)}
      className={`flex items-center gap-3 px-3 py-2.5 transition-all ${isDraggingOver ? 'opacity-40 border border-dashed border-blue-400 rounded-md' : ''}`}
    >
      <GripVertical size={14} className="flex-shrink-0 text-slate-300 cursor-grab active:cursor-grabbing" />
      <span className="w-6 h-6 flex-shrink-0 border border-slate-300 bg-slate-50 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">{index + 1}</span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-slate-800">{step.process_name}</div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs font-mono text-slate-400">{step.process_code}</span>
          <label className="flex items-center gap-1 cursor-pointer" onClick={() => onToggleQC(index)}>
            <div className={`w-7 h-4 rounded-full relative transition-colors ${step.requires_qc ? 'bg-amber-500' : 'bg-slate-300'}`}>
              <span className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all shadow-sm ${step.requires_qc ? 'left-3.5' : 'left-0.5'}`} />
            </div>
            <span className={`text-xs ${step.requires_qc ? 'text-amber-600 font-medium' : 'text-slate-400'}`}>QC</span>
          </label>
        </div>
      </div>
      <Button size="sm" variant="ghost" onClick={() => onRemove(index)} className="text-red-500 hover:bg-red-50 hover:text-red-600"><X size={14} /></Button>
    </div>
  )
}

// â”€â”€â”€ Insert-between hover trigger â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function InsertTrigger({ index, onActivate }) {
  const [hover, setHover] = useState(false)
  return (
    <div
      className="relative flex items-center group py-0.5 cursor-pointer"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className={`flex-1 h-px transition-colors ${hover ? 'bg-blue-400' : 'bg-transparent'}`} />
      {hover && (
        <button
          onMouseDown={(e) => { e.preventDefault(); onActivate(index) }}
          className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1 text-xs bg-blue-600 text-white px-3 py-0.5 rounded-full shadow-sm whitespace-nowrap z-10"
        >
          <Plus size={10} /> Insert here
        </button>
      )}
    </div>
  )
}

const emptyForm = { template_name: '', description: '', steps: [] }

export default function WorkflowTemplateManager() {
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewingTemplate, setViewingTemplate] = useState(null) // view mode
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [dragFrom, setDragFrom] = useState(null)
  const [dragOver, setDragOver] = useState(null)
  const [insertAt, setInsertAt] = useState(null)

  useEffect(() => { fetchTemplates() }, [])

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return templates
    return templates.filter((template) => {
      const name = String(template.template_name || '').toLowerCase()
      const description = String(template.description || '').toLowerCase()
      const stepCount = String(template.step_count || '')
      return name.includes(query) || description.includes(query) || stepCount.includes(query)
    })
  }, [search, templates])

  const fetchTemplates = async () => {
    try { setLoading(true); const res = await fetch(`${API}/workflow-templates`); const data = await res.json(); if (data.success) setTemplates(data.data) }
    catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const openCreate = () => { setEditingId(null); setForm(emptyForm); setFormError(''); setInsertAt(null); setViewingTemplate(null); setShowForm(true) }

  const openView = async (t) => {
    const res = await fetch(`${API}/workflow-templates/${t.id}`)
    const data = await res.json()
    if (data.success) setViewingTemplate(data.data)
  }

  const openEdit = async (t) => {
    setEditingId(t.id); setFormError(''); setInsertAt(null)
    const res = await fetch(`${API}/workflow-templates/${t.id}`)
    const data = await res.json()
    if (data.success) setForm({ template_name: data.data.template_name, description: data.data.description || '', steps: data.data.steps })
    setShowForm(true)
  }

  const makeStep = (proc) => ({
    id: `local-${Date.now()}-${Math.random()}`,
    process_id: proc.id, process_code: proc.process_code, process_name: proc.process_name,
    default_estimated_time_minutes: proc.default_estimated_time_minutes, requires_qc: false
  })

  // Append to end
  const addStep = (proc) => setForm(prev => ({ ...prev, steps: [...prev.steps, makeStep(proc)] }))

  // Insert after specific index
  const insertAfter = (proc, afterIndex) => {
    setForm(prev => {
      const arr = [...prev.steps]
      arr.splice(afterIndex + 1, 0, makeStep(proc))
      return { ...prev, steps: arr }
    })
    setInsertAt(null)
  }

  const removeStep = (idx) => setForm(prev => ({ ...prev, steps: prev.steps.filter((_, i) => i !== idx) }))
  const toggleQC = (idx) => setForm(prev => ({ ...prev, steps: prev.steps.map((s, i) => i === idx ? { ...s, requires_qc: !s.requires_qc } : s) }))

  const handleDragStart = (idx) => setDragFrom(idx)
  const handleDragOver = (idx) => setDragOver(idx)
  const handleDrop = (toIdx) => {
    if (dragFrom === null || dragFrom === toIdx) { setDragFrom(null); setDragOver(null); return }
    setForm(prev => {
      const arr = [...prev.steps]; const [moved] = arr.splice(dragFrom, 1); arr.splice(toIdx, 0, moved)
      return { ...prev, steps: arr }
    }); setDragFrom(null); setDragOver(null)
  }

  const save = async () => {
    if (!form.template_name.trim()) { setFormError('Template name is required'); return }
    if (form.steps.length === 0) { setFormError('Add at least one process step'); return }
    setSaving(true); setFormError('')
    try {
      const url = editingId ? `${API}/workflow-templates/${editingId}` : `${API}/workflow-templates`
      const res = await fetch(url, { method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form }) })
      const data = await res.json()
      if (data.success) { setShowForm(false); fetchTemplates() } else setFormError(data.error || 'Something went wrong')
    } catch (e) { setFormError('Network error') }
    finally { setSaving(false) }
  }

  const deleteTemplate = async (t) => {
    const ok = await confirm({
      title: 'Delete workflow template?',
      message: `This will permanently delete template "${t.template_name}".`,
      danger: true,
      confirmText: 'Delete',
      cancelText: 'Cancel'
    })
    if (!ok) return
    await fetch(`${API}/workflow-templates/${t.id}`, { method: 'DELETE' }); fetchTemplates()
  }

  if (viewingTemplate) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{viewingTemplate.template_name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{viewingTemplate.description || 'No description'}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => { openEdit(viewingTemplate); setViewingTemplate(null) }} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Pencil size={14} className="mr-1.5" /> Edit Template</Button>
            <Button onClick={() => setViewingTemplate(null)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">&larr; Back to List</Button>
          </div>
        </div>
        </div>

        <div className="max-w-2xl rounded-xl bg-white p-6 shadow-sm">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Process Steps</span>
            <Badge variant="outline">{viewingTemplate.steps?.length || 0} steps</Badge>
          </div>
          {!viewingTemplate.steps || viewingTemplate.steps.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">No steps defined</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {viewingTemplate.steps.map((step, i) => (
                <div key={step.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600 flex-shrink-0">{i + 1}</span>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-slate-800">{step.process_name}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs font-mono text-slate-400">{step.process_code}</span>
                      {step.category && <span className="text-xs text-slate-400"> - {step.category}</span>}
                      {step.default_estimated_time_minutes > 0 && <span className="text-xs text-slate-400"> - {step.default_estimated_time_minutes}m</span>}
                    </div>
                  </div>
                  {step.requires_qc && <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50">QC Required</Badge>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  if (showForm) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{editingId ? 'Edit Template' : 'New Workflow Template'}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Drag to reorder - hover between steps to insert in-between</p>
          </div>
          <div className="flex gap-3">
            <Button onClick={save} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              {saving ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Save size={14} className="mr-1.5" />}
              {saving ? 'Saving...' : editingId ? 'Update Template' : 'Create Template'}
            </Button>
            <Button onClick={() => setShowForm(false)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">&larr; Back to List</Button>
          </div>
        </div>
        </div>

        <div className="max-w-2xl space-y-6 rounded-xl bg-white p-6 shadow-sm">
          {formError && <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2 rounded-md">{formError}</div>}

          <div className="space-y-1.5">
            <Label>Template Name <span className="text-red-500">*</span></Label>
            <Input value={form.template_name} onChange={e => setForm({ ...form, template_name: e.target.value })} placeholder="e.g. Standard CNC Job Template" />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Optional description..." />
          </div>

          <div className="space-y-2">
            <Label>Process Steps ({form.steps.length})</Label>

            {form.steps.length > 0 && (
              <div className="border border-slate-200 rounded-md divide-y divide-slate-100" onDragEnd={() => { setDragFrom(null); setDragOver(null) }}>
                {form.steps.map((step, i) => (
                  <div key={step.id || i}>
                    {/* Insert before first */}
                    {i === 0 && (
                      insertAt === -1
                        ? <div className="p-2"><InsertAfterSearch afterIndex={-1} onInsert={insertAfter} onClose={() => setInsertAt(null)} /></div>
                        : <InsertTrigger index={-1} onActivate={() => setInsertAt(-1)} />
                    )}
                    <StepRow
                      step={step} index={i}
                      onRemove={removeStep} onToggleQC={toggleQC}
                      onDragStart={handleDragStart} onDragOver={handleDragOver} onDrop={handleDrop}
                      isDraggingOver={dragOver === i && dragFrom !== null && dragFrom !== i}
                    />
                    {/* Insert after each step */}
                    {insertAt === i
                      ? <div className="p-2"><InsertAfterSearch afterIndex={i} onInsert={insertAfter} onClose={() => setInsertAt(null)} /></div>
                      : <InsertTrigger index={i} onActivate={() => setInsertAt(i)} />
                    }
                  </div>
                ))}
              </div>
            )}

            {/* Append to end */}
            <ProcessSearch onSelect={addStep} />
          </div>

          <div className="flex gap-3 pt-2">
            <Button onClick={() => setShowForm(false)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
            <Button onClick={save} disabled={saving} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
              {saving ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Save size={14} className="mr-1.5" />}
              {saving ? 'Saving...' : editingId ? 'Update Template' : 'Create Template'}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Workflow Templates</h1>
          <p className="mt-1 text-sm text-muted-foreground">Reusable process sequences to apply to Work Order Line Items</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchTemplates} disabled={loading}><RefreshCw size={16} className={loading ? 'animate-spin mr-2' : 'mr-2'} /> Refresh</Button>
          <Button onClick={openCreate} className="bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> New Template</Button>
        </div>
      </div>
      </div>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search workflow templates..."
              className="pl-9 bg-white"
            />
          </div>
          <div className="text-sm text-slate-500">
            Showing {filteredTemplates.length} of {templates.length} template{templates.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-400 mx-auto" /><p className="text-slate-500 mt-4">Loading...</p></div>
      ) : templates.length === 0 ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <Layers className="mx-auto h-12 w-12 text-slate-300" />
          <p className="text-slate-500 mt-4 font-medium">No templates yet</p>
          <p className="text-slate-400 text-sm">Create templates to quickly apply standard workflows to Work Order Line Items</p>
          <Button onClick={openCreate} className="mt-4 bg-slate-900 text-white transition-all hover:bg-slate-800"><Plus size={16} className="mr-2" /> New Template</Button>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="rounded-xl bg-white p-6 py-12 text-center shadow-sm">
          <Search className="mx-auto h-12 w-12 text-slate-300" />
          <p className="text-slate-500 mt-4 font-medium">No templates match your search</p>
          <p className="text-slate-400 text-sm">Try a different template name or clear the search.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white p-6 shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold text-slate-600">Template Name</th>
                  <th className="px-5 py-3 text-left font-semibold text-slate-600">Description</th>
                  <th className="px-5 py-3 text-center font-semibold text-slate-600">Steps</th>
                  <th className="px-5 py-3 text-right font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredTemplates.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 align-top">
                      <div className="font-semibold text-slate-900">{t.template_name}</div>
                    </td>
                    <td className="px-5 py-4 align-top text-slate-500">
                      {t.description ? (
                        <div className="max-w-xl whitespace-normal break-words">{t.description}</div>
                      ) : (
                        <span className="text-slate-400">No description</span>
                      )}
                    </td>
                    <td className="px-5 py-4 align-top text-center">
                      <Badge variant="outline">{t.step_count} step{String(t.step_count) === '1' ? '' : 's'}</Badge>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => openView(t)} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                          <Eye size={13} className="mr-1" /> View
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEdit(t)}>
                          <Pencil size={13} className="mr-1" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => deleteTemplate(t)} className="text-red-500 hover:text-red-600 hover:border-red-300">
                          <Trash2 size={13} className="mr-1" /> Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

