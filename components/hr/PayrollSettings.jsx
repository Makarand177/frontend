'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Pencil, Plus, RefreshCw, Search, Trash2, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { API, StatCard } from './hrShared'
import AuditTrailDialog from '@/components/ui/AuditTrailDialog'
import { toast, confirm } from '@/lib/feedback'

function buildRuleForm(seed = {}) {
    return {
        deduction_name: seed.deduction_name || '',
        calculation_type: seed.calculation_type || 'Fixed Amount',
        value: seed.value || '',
        is_active: seed.is_active ? 'true' : 'false',
        is_statutory: seed.is_statutory ? 'true' : 'false',
        sort_order: seed.sort_order || ''
    }
}

function buildTemplateLine(seed = {}, index = 0) {
    return {
        client_key: seed.client_key || `${seed.deduction_code || 'line'}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        deduction_code: seed.deduction_code || '',
        deduction_name: seed.deduction_name || '',
        calculation_type: seed.calculation_type || 'Fixed Amount',
        value: seed.value || '',
        is_active: typeof seed.is_active === 'boolean' ? seed.is_active : true,
        is_statutory: typeof seed.is_statutory === 'boolean' ? seed.is_statutory : false,
        sort_order: Number(seed.sort_order || index + 1)
    }
}

function buildTemplateForm(seed = {}) {
    return {
        template_name: seed.template_name || '',
        description: seed.description || '',
        salary_mode: seed.salary_mode || 'Daily',
        is_active: seed.is_active === false ? 'false' : 'true',
        sort_order: seed.sort_order || '',
        lines: (seed.lines || []).map((line, index) => buildTemplateLine(line, index))
    }
}

function Notice({ notice }) {
    if (!notice) return null
    return (
        <div className={`rounded-2xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
            {notice.message}
        </div>
    )
}

function valueText(rule) {
    const value = Number(rule.value || 0)
    if (rule.calculation_type === 'Percent of Base Pay') return `${value}% of base pay`
    if (rule.calculation_type === 'Percent of Basic + DA Salary') return `${value}% of basic + DA salary`
    if (rule.calculation_type === 'Percent of Gross Pay') return `${value}% of gross pay`
    return `Fixed ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)}`
}

function lineHint(line) {
    const value = Number(line.value || 0)
    if (line.calculation_type === 'Percent of Base Pay') return `${value}% of base pay`
    if (line.calculation_type === 'Percent of Basic + DA Salary') return `${value}% of basic + DA salary`
    if (line.calculation_type === 'Percent of Gross Pay') return `${value}% of gross pay`
    return `Fixed amount ${value || 0}`
}

export default function PayrollSettings() {
    const [meta, setMeta] = useState({ calculation_types: [], payroll_templates: [], structure_sources: [] })
    const [rules, setRules] = useState([])
    const [ruleSummary, setRuleSummary] = useState({ total: 0, active: 0, statutory: 0, percent_based: 0 })
    const [templates, setTemplates] = useState([])
    const [templateSummary, setTemplateSummary] = useState({ total: 0, active: 0, daily: 0, monthly: 0 })
    const [section, setSection] = useState('rules')
    const [mode, setMode] = useState('list')
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [selectedRule, setSelectedRule] = useState(null)
    const [selectedTemplate, setSelectedTemplate] = useState(null)
    const [ruleForm, setRuleForm] = useState(buildRuleForm())
    const [templateForm, setTemplateForm] = useState(buildTemplateForm())
    const [notice, setNotice] = useState(null)
    const [auditTrail, setAuditTrail] = useState([])
    const [showAuditTrail, setShowAuditTrail] = useState(false)

    const loadMeta = useCallback(async () => {
        const response = await fetch(`${API}/payroll-settings/meta`)
        const data = await response.json()
        if (!data.success) throw new Error(data.error || 'Failed to load payroll settings meta.')
        setMeta(data.data || { calculation_types: [], payroll_templates: [], structure_sources: [] })
    }, [])

    const loadRules = useCallback(async () => {
        const response = await fetch(`${API}/payroll-settings`)
        const data = await response.json()
        if (!data.success) throw new Error(data.error || 'Failed to load payroll deduction rules.')
        setRules(data.data || [])
        setRuleSummary(data.summary || { total: 0, active: 0, statutory: 0, percent_based: 0 })
    }, [])

    const loadTemplates = useCallback(async () => {
        const response = await fetch(`${API}/payroll-settings/templates`)
        const data = await response.json()
        if (!data.success) throw new Error(data.error || 'Failed to load salary structure templates.')
        setTemplates(data.data || [])
        setTemplateSummary(data.summary || { total: 0, active: 0, daily: 0, monthly: 0 })
    }, [])

    const loadAll = useCallback(async () => {
        try {
            setLoading(true)
            await Promise.all([loadMeta(), loadRules(), loadTemplates()])
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to load payroll settings.' })
        } finally {
            setLoading(false)
        }
    }, [loadMeta, loadRules, loadTemplates])

    useEffect(() => {
        loadAll()
    }, [loadAll])

    const filteredRules = useMemo(() => {
        const query = search.trim().toLowerCase()
        if (!query) return rules
        return rules.filter((row) =>
            [row.deduction_name, row.deduction_code, row.calculation_type]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(query))
        )
    }, [rules, search])

    const filteredTemplates = useMemo(() => {
        const query = search.trim().toLowerCase()
        if (!query) return templates
        return templates.filter((row) =>
            [row.template_name, row.template_code, row.description, row.salary_mode]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(query))
        )
    }, [templates, search])

    const companyRulesForTemplate = useMemo(() => rules.map((row, index) => buildTemplateLine(row, index)), [rules])

    function resetToList(nextNotice = null) {
        setMode('list')
        setSelectedRule(null)
        setSelectedTemplate(null)
        setRuleForm(buildRuleForm())
        setTemplateForm(buildTemplateForm())
        setNotice(nextNotice)
        loadAll()
    }

    function startCreateRule() {
        setSelectedRule(null)
        setRuleForm(buildRuleForm({
            calculation_type: meta.calculation_types?.[0] || 'Fixed Amount',
            sort_order: (rules.length || 0) + 1
        }))
        setMode('rule-form')
        setNotice(null)
    }

    function startEditRule(rule) {
        setSelectedRule(rule)
        setRuleForm(buildRuleForm(rule))
        setMode('rule-form')
        setNotice(null)
    }

    function startCreateTemplate() {
        setSelectedTemplate(null)
        setTemplateForm(buildTemplateForm({
            salary_mode: 'Daily',
            is_active: true,
            sort_order: (templates.length || 0) + 1
        }))
        setMode('template-form')
        setNotice(null)
    }

    function startEditTemplate(template) {
        setSelectedTemplate(template)
        setTemplateForm(buildTemplateForm(template))
        setMode('template-form')
        setNotice(null)
    }

    function updateTemplateLine(clientKey, field, value) {
        setTemplateForm((prev) => ({
            ...prev,
            lines: prev.lines.map((line, index) => line.client_key === clientKey
                ? { ...line, [field]: value, sort_order: line.sort_order || index + 1 }
                : line)
        }))
    }

    function addTemplateLine() {
        setTemplateForm((prev) => ({
            ...prev,
            lines: [
                ...prev.lines,
                buildTemplateLine({}, prev.lines.length)
            ]
        }))
    }

    function removeTemplateLine(clientKey) {
        setTemplateForm((prev) => ({
            ...prev,
            lines: prev.lines
                .filter((line) => line.client_key !== clientKey)
                .map((line, index) => ({ ...line, sort_order: index + 1 }))
        }))
    }

    async function openAuditTrail(tableName, recordId) {
        if (!recordId) return
        try {
            const response = await fetch(`/api/audit-log?table_name=${encodeURIComponent(tableName)}&record_id=${recordId}`)
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to load payroll settings audit trail.')
            setAuditTrail(data.data || [])
            setShowAuditTrail(true)
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to load payroll settings audit trail.' })
        }
    }

    async function saveRule(event) {
        event.preventDefault()
        if (!ruleForm.deduction_name.trim()) {
            setNotice({ type: 'error', message: 'Deduction name is required.' })
            return
        }

        try {
            setSaving(true)
            const response = await fetch(selectedRule?.id ? `${API}/payroll-settings/${selectedRule.id}` : `${API}/payroll-settings`, {
                method: selectedRule?.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    deduction_name: ruleForm.deduction_name,
                    calculation_type: ruleForm.calculation_type,
                    value: Number(ruleForm.value || 0),
                    is_active: ruleForm.is_active === 'true',
                    is_statutory: ruleForm.is_statutory === 'true',
                    sort_order: Number(ruleForm.sort_order || 0)
                })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save payroll deduction rule.')
            resetToList({ type: 'success', message: data.message || 'Payroll deduction rule saved.' })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to save payroll deduction rule.' })
        } finally {
            setSaving(false)
        }
    }

    async function saveTemplate(event) {
        event.preventDefault()
        if (!templateForm.template_name.trim()) {
            setNotice({ type: 'error', message: 'Template name is required.' })
            return
        }

        try {
            setSaving(true)
            const response = await fetch(selectedTemplate?.id ? `${API}/payroll-settings/templates/${selectedTemplate.id}` : `${API}/payroll-settings/templates`, {
                method: selectedTemplate?.id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    template_name: templateForm.template_name,
                    description: templateForm.description,
                    salary_mode: templateForm.salary_mode,
                    is_active: templateForm.is_active === 'true',
                    sort_order: Number(templateForm.sort_order || 0),
                    template_lines_json: (templateForm.lines || []).map((line, index) => ({
                        deduction_code: line.deduction_code,
                        deduction_name: line.deduction_name,
                        calculation_type: line.calculation_type,
                        value: Number(line.value || 0),
                        is_active: !!line.is_active,
                        is_statutory: !!line.is_statutory,
                        sort_order: index + 1
                    }))
                })
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save salary structure template.')
            resetToList({ type: 'success', message: data.message || 'Salary structure template saved.' })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to save salary structure template.' })
        } finally {
            setSaving(false)
        }
    }

    async function deleteRule(rule) {
        const ok = await confirm({
            title: 'Delete payroll rule?',
            message: `This will permanently delete the payroll deduction rule "${rule.deduction_name}".`,
            danger: true,
            confirmText: 'Delete',
            cancelText: 'Cancel'
        })
        if (!ok) return
        try {
            setSaving(true)
            const response = await fetch(`${API}/payroll-settings/${rule.id}`, { method: 'DELETE' })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to delete payroll deduction rule.')
            resetToList({ type: 'success', message: data.message || 'Payroll deduction rule deleted.' })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to delete payroll deduction rule.' })
        } finally {
            setSaving(false)
        }
    }

    async function deleteTemplate(template) {
        const ok = await confirm({
            title: 'Delete salary template?',
            message: `This will permanently delete the salary structure template "${template.template_name}".`,
            danger: true,
            confirmText: 'Delete',
            cancelText: 'Cancel'
        })
        if (!ok) return
        try {
            setSaving(true)
            const response = await fetch(`${API}/payroll-settings/templates/${template.id}`, { method: 'DELETE' })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to delete salary structure template.')
            resetToList({ type: 'success', message: data.message || 'Salary structure template deleted.' })
        } catch (error) {
            console.error(error)
            setNotice({ type: 'error', message: error.message || 'Failed to delete salary structure template.' })
        } finally {
            setSaving(false)
        }
    }

    if (mode === 'rule-form') {
        return (
            <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <Button variant="ghost" onClick={() => resetToList()} className="-ml-2 mb-2 text-slate-600 hover:text-slate-900">
                            <ArrowLeft size={16} className="mr-2" /> Back to Payroll Settings
                        </Button>
                        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{selectedRule ? 'Edit Payroll Rule' : 'Create Payroll Rule'}</h1>
                        <p className="mt-2 max-w-3xl text-sm text-slate-500">
                            Maintain company-default payroll deductions here. Templates and employees can then reuse these as a base.
                        </p>
                    </div>
                </div>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>{selectedRule ? selectedRule.deduction_name : 'New Payroll Rule'}</CardTitle></CardHeader>
                    <CardContent className="space-y-5">
                        <Notice notice={notice} />
                        <form onSubmit={saveRule} className="space-y-5">
                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                <div className="xl:col-span-2">
                                    <Label>Deduction Name</Label>
                                    <Input value={ruleForm.deduction_name} onChange={(event) => setRuleForm((prev) => ({ ...prev, deduction_name: event.target.value }))} className="mt-1" placeholder="PF Deduction / PT Deduction / Loan Recovery..." />
                                </div>
                                <div>
                                    <Label>Sort Order</Label>
                                    <Input type="number" min="0" value={ruleForm.sort_order} onChange={(event) => setRuleForm((prev) => ({ ...prev, sort_order: event.target.value }))} className="mt-1" />
                                </div>
                                <div>
                                    <Label>Calculation Type</Label>
                                    <Select value={ruleForm.calculation_type} onValueChange={(value) => setRuleForm((prev) => ({ ...prev, calculation_type: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {(meta.calculation_types || []).map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Value</Label>
                                    <Input type="number" step="0.01" min="0" value={ruleForm.value} onChange={(event) => setRuleForm((prev) => ({ ...prev, value: event.target.value }))} className="mt-1" />
                                </div>
                                <div>
                                    <Label>Rule Status</Label>
                                    <Select value={ruleForm.is_active} onValueChange={(value) => setRuleForm((prev) => ({ ...prev, is_active: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="true">Active</SelectItem>
                                            <SelectItem value="false">Inactive</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Statutory</Label>
                                    <Select value={ruleForm.is_statutory} onValueChange={(value) => setRuleForm((prev) => ({ ...prev, is_statutory: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="true">Yes</SelectItem>
                                            <SelectItem value="false">No</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                                Only active rules with a non-zero value affect payroll. Fixed values are monthly amounts; percent rules are calculated fresh during payroll run using base pay, basic + DA salary, or gross pay as configured.
                            </div>

                            <div className="flex gap-2">
                                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : selectedRule ? 'Update Rule' : 'Save Rule'}</Button>
                                <Button type="button" variant="outline" onClick={() => resetToList()}>Cancel</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        )
    }

    if (mode === 'template-form') {
        return (
            <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <Button variant="ghost" onClick={() => resetToList()} className="-ml-2 mb-2 text-slate-600 hover:text-slate-900">
                            <ArrowLeft size={16} className="mr-2" /> Back to Payroll Settings
                        </Button>
                        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{selectedTemplate ? 'Edit Salary Structure Template' : 'Create Salary Structure Template'}</h1>
                        <p className="mt-2 max-w-3xl text-sm text-slate-500">
                            Build reusable employee setups like Labour or Office Staff here so new employee creation stays fast and consistent.
                        </p>
                    </div>
                </div>

                <Card className="rounded-xl bg-white p-6 shadow-sm">
                    <CardHeader><CardTitle>{selectedTemplate ? selectedTemplate.template_name : 'New Salary Structure Template'}</CardTitle></CardHeader>
                    <CardContent className="space-y-5">
                        <Notice notice={notice} />
                        <form onSubmit={saveTemplate} className="space-y-5">
                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                                <div className="xl:col-span-2">
                                    <Label>Template Name</Label>
                                    <Input value={templateForm.template_name} onChange={(event) => setTemplateForm((prev) => ({ ...prev, template_name: event.target.value }))} className="mt-1" placeholder="Labour - Daily Wage / Office Staff - Monthly Standard..." />
                                </div>
                                <div>
                                    <Label>Salary Mode</Label>
                                    <Select value={templateForm.salary_mode} onValueChange={(value) => setTemplateForm((prev) => ({ ...prev, salary_mode: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Daily">Daily</SelectItem>
                                            <SelectItem value="Monthly">Monthly</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Template Status</Label>
                                    <Select value={templateForm.is_active} onValueChange={(value) => setTemplateForm((prev) => ({ ...prev, is_active: value }))}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="true">Active</SelectItem>
                                            <SelectItem value="false">Inactive</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="xl:col-span-3">
                                    <Label>Description</Label>
                                    <Textarea value={templateForm.description} onChange={(event) => setTemplateForm((prev) => ({ ...prev, description: event.target.value }))} className="mt-1 min-h-[96px]" placeholder="Explain when this template should be used..." />
                                </div>
                                <div>
                                    <Label>Sort Order</Label>
                                    <Input type="number" min="0" value={templateForm.sort_order} onChange={(event) => setTemplateForm((prev) => ({ ...prev, sort_order: event.target.value }))} className="mt-1" />
                                </div>
                            </div>

                            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <div className="text-sm font-medium text-slate-900">Template Deduction Lines</div>
                                        <div className="text-xs text-slate-500">These recurring deductions will apply when an employee uses this template.</div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button type="button" variant="outline" onClick={() => setTemplateForm((prev) => ({ ...prev, lines: companyRulesForTemplate.map((line, index) => buildTemplateLine(line, index)) }))}>
                                            Copy Company Rules
                                        </Button>
                                        <Button type="button" onClick={addTemplateLine}>
                                            <Plus size={16} className="mr-2" /> Add Line
                                        </Button>
                                    </div>
                                </div>

                                {templateForm.lines.length ? (
                                    <div className="space-y-3">
                                        {templateForm.lines.map((line) => (
                                            <div key={line.client_key} className="rounded-2xl border border-slate-200 bg-white p-4">
                                                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_220px_180px_160px_120px]">
                                                    <div>
                                                        <Label>Deduction Name</Label>
                                                        <Input value={line.deduction_name} onChange={(event) => updateTemplateLine(line.client_key, 'deduction_name', event.target.value)} className="mt-1" placeholder="PF Deduction / PT Deduction / Other Deduction..." />
                                                    </div>
                                                    <div>
                                                        <Label>Calculation Type</Label>
                                                        <Select value={line.calculation_type} onValueChange={(value) => updateTemplateLine(line.client_key, 'calculation_type', value)}>
                                                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                {(meta.calculation_types || []).map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div>
                                                        <Label>Value</Label>
                                                        <Input type="number" step="0.01" min="0" value={line.value} onChange={(event) => updateTemplateLine(line.client_key, 'value', event.target.value)} className="mt-1" />
                                                    </div>
                                                    <div>
                                                        <Label>Status</Label>
                                                        <Select value={line.is_active ? 'true' : 'false'} onValueChange={(value) => updateTemplateLine(line.client_key, 'is_active', value === 'true')}>
                                                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="true">Active</SelectItem>
                                                                <SelectItem value="false">Inactive</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="flex items-end justify-end">
                                                        <Button type="button" variant="outline" onClick={() => removeTemplateLine(line.client_key)}>
                                                            <Trash2 size={16} className="mr-2" /> Remove
                                                        </Button>
                                                    </div>
                                                </div>
                                                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                    <span>{lineHint(line)}</span>
                                                    {line.is_statutory ? <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">Statutory</Badge> : null}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                                        No deduction lines added yet. Keep Labour templates empty if needed, or copy company rules for office-style templates.
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-2">
                                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : selectedTemplate ? 'Update Template' : 'Save Template'}</Button>
                                <Button type="button" variant="outline" onClick={() => resetToList()}>Cancel</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        )
    }

    const activeSummary = section === 'rules' ? ruleSummary : templateSummary

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Payroll Settings</h1>
                    <p className="mt-2 max-w-3xl text-sm text-slate-500">
                        Maintain company payroll deduction rules and reusable salary structure templates here. Employee Master can then use company default, template, or custom payroll structure.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={loadAll}><RefreshCw size={16} className="mr-2" /> Refresh</Button>
                    <Button onClick={section === 'rules' ? startCreateRule : startCreateTemplate}>
                        <Plus size={16} className="mr-2" /> {section === 'rules' ? 'Create Rule' : 'Create Template'}
                    </Button>
                </div>
            </div>

            <div className="flex flex-wrap gap-2">
                <Button variant={section === 'rules' ? 'default' : 'outline'} onClick={() => { setSection('rules'); setSearch(''); setNotice(null) }}>
                    Deduction Rules
                </Button>
                <Button variant={section === 'templates' ? 'default' : 'outline'} onClick={() => { setSection('templates'); setSearch(''); setNotice(null) }}>
                    Salary Structure Templates
                </Button>
            </div>

            {section === 'rules' ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <StatCard title="Rules" value={activeSummary.total || 0} helper="Company deduction heads" tone="slate" />
                    <StatCard title="Active" value={activeSummary.active || 0} helper="Affect payroll when value > 0" tone="emerald" />
                    <StatCard title="Statutory" value={activeSummary.statutory || 0} helper="PF / PT / TDS / ESI style rules" tone="blue" />
                    <StatCard title="Percent Based" value={activeSummary.percent_based || 0} helper="Calculated from base or gross pay" tone="amber" />
                </div>
            ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <StatCard title="Templates" value={activeSummary.total || 0} helper="Reusable employee structures" tone="slate" />
                    <StatCard title="Active" value={activeSummary.active || 0} helper="Available in Employee Master" tone="emerald" />
                    <StatCard title="Daily Wage" value={activeSummary.daily || 0} helper="Labour-style templates" tone="amber" />
                    <StatCard title="Monthly" value={activeSummary.monthly || 0} helper="Office staff templates" tone="blue" />
                </div>
            )}

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_160px]">
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={section === 'rules' ? 'Search deduction name, code, or calculation type...' : 'Search template name, code, description, or salary mode...'} className="pl-10" />
                    </div>
                    <Button variant="outline" onClick={loadAll}>Reload</Button>
                </CardContent>
            </Card>

            <Notice notice={notice} />

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>{section === 'rules' ? 'Default Deduction Rules' : 'Salary Structure Templates'}</CardTitle></CardHeader>
                <CardContent className="pt-0">
                    {loading ? (
                        <div className="py-14 text-center text-sm text-slate-500">Loading payroll settings...</div>
                    ) : section === 'rules' ? (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <Table className="min-w-[1100px]">
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead>Deduction</TableHead>
                                        <TableHead>Calculation</TableHead>
                                        <TableHead>Value</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Statutory</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredRules.length === 0 ? (
                                        <TableRow><TableCell colSpan={6} className="py-14 text-center text-slate-500">No payroll deduction rules found.</TableCell></TableRow>
                                    ) : filteredRules.map((rule) => (
                                        <TableRow key={rule.id}>
                                            <TableCell>
                                                <div className="font-semibold text-slate-900">{rule.deduction_name}</div>
                                                <div className="text-xs text-slate-500">{rule.deduction_code}</div>
                                            </TableCell>
                                            <TableCell>{rule.calculation_type}</TableCell>
                                            <TableCell>{valueText(rule)}</TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className={rule.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-700'}>
                                                    {rule.is_active ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className={rule.is_statutory ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-slate-50 text-slate-700'}>
                                                    {rule.is_statutory ? 'Statutory' : 'Operational'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button variant="outline" size="sm" onClick={() => openAuditTrail('hr_payroll_deduction_rules', rule.id)}>
                                                        <History size={14} className="mr-2" /> Audit
                                                    </Button>
                                                    <Button variant="outline" size="sm" onClick={() => startEditRule(rule)}>
                                                        <Pencil size={14} className="mr-2" /> Edit
                                                    </Button>
                                                    <Button variant="outline" size="sm" onClick={() => deleteRule(rule)} disabled={saving}>
                                                        <Trash2 size={14} className="mr-2" /> Delete
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <Table className="min-w-[1460px] table-fixed">
                                <colgroup>
                                    <col className="w-[320px]" />
                                    <col className="w-[170px]" />
                                    <col className="w-[420px]" />
                                    <col className="w-[160px]" />
                                    <col className="w-[140px]" />
                                    <col className="w-[230px]" />
                                </colgroup>
                                <TableHeader>
                                    <TableRow className="bg-gray-50">
                                        <TableHead className="whitespace-nowrap">Template</TableHead>
                                        <TableHead className="whitespace-nowrap">Salary Mode</TableHead>
                                        <TableHead>Description</TableHead>
                                        <TableHead className="whitespace-nowrap text-right">Deduction Lines</TableHead>
                                        <TableHead className="whitespace-nowrap text-center">Status</TableHead>
                                        <TableHead className="whitespace-nowrap text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredTemplates.length === 0 ? (
                                        <TableRow><TableCell colSpan={6} className="py-14 text-center text-slate-500">No salary structure templates found.</TableCell></TableRow>
                                    ) : filteredTemplates.map((template) => (
                                        <TableRow key={template.id}>
                                            <TableCell className="align-top">
                                                <div className="font-semibold text-slate-900">{template.template_name}</div>
                                                <div className="text-xs text-slate-500">{template.template_code}</div>
                                            </TableCell>
                                            <TableCell className="align-top whitespace-nowrap">{template.salary_mode}</TableCell>
                                            <TableCell className="align-top">
                                                <div className="text-sm leading-6 text-slate-700 whitespace-normal break-words">{template.description || '-'}</div>
                                            </TableCell>
                                            <TableCell className="align-top whitespace-nowrap text-right">{template.deduction_count || template.lines?.length || 0}</TableCell>
                                            <TableCell className="align-top text-center">
                                                <Badge variant="outline" className={`whitespace-nowrap ${template.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                                                    {template.is_active ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="align-top text-right">
                                                <div className="flex justify-end gap-2 whitespace-nowrap">
                                                    <Button variant="outline" size="sm" onClick={() => openAuditTrail('hr_payroll_structure_templates', template.id)} className="shrink-0">
                                                        <History size={14} className="mr-2" /> Audit
                                                    </Button>
                                                    <Button variant="outline" size="sm" onClick={() => startEditTemplate(template)} className="shrink-0">
                                                        <Pencil size={14} className="mr-2" /> Edit
                                                    </Button>
                                                    <Button variant="outline" size="sm" onClick={() => deleteTemplate(template)} disabled={saving} className="shrink-0">
                                                        <Trash2 size={14} className="mr-2" /> Delete
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
            <AuditTrailDialog
                open={showAuditTrail}
                onOpenChange={setShowAuditTrail}
                title="Payroll Settings Audit Trail"
                auditTrail={auditTrail}
            />
        </div>
    )
}
