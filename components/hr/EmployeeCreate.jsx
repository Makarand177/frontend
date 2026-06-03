'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Plus, Save, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import DateInput from '@/components/ui/DateInput'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { API, SearchablePicker, SHIFT_OPTIONS, ToggleChipGroup, WEEKDAY_OPTIONS, defaultShiftCode, formatCurrency } from './hrShared'
import { toDateInputValue } from '@/lib/date-input'
import { useAuth } from '../auth/AuthContext'
import { openProtectedFile } from '@/lib/auth-url'
import { toast, confirm } from '@/lib/feedback'

const EMPLOYMENT_STATUSES = ['Probation', 'Confirmed', 'Contract', 'Notice Period', 'Exited']
const EMPLOYEE_TYPES = ['Permanent', 'Contract', 'Trainee', 'Temporary', 'Consultant']
const SALARY_MODES = ['Daily', 'Monthly']
const DEDUCTION_CALCULATION_TYPES = ['Fixed Amount', 'Percent of Base Pay', 'Percent of Basic + DA Salary', 'Percent of Gross Pay']

function toNumber(value) {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : 0
}

function roundAmount(value, digits = 2) {
    const factor = 10 ** digits
    return Math.round((toNumber(value) + Number.EPSILON) * factor) / factor
}

function formatEditableNumber(value) {
    const text = String(value || '').trim()
    if (!text) return ''
    const numeric = roundAmount(text)
    if (!Number.isFinite(numeric)) return ''
    return String(numeric).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

function normalizeSalaryMode(value, fallback = 'Daily') {
    const raw = String(value || '').trim().toLowerCase()
    if (raw === 'daily') return 'Daily'
    if (raw === 'monthly') return 'Monthly'
    return SALARY_MODES.includes(fallback) ? fallback : 'Daily'
}

function calculateSalaryBreakup(grossSalaryValue, basicDaPercent, hraPercent) {
    const grossSalary = roundAmount(Math.max(0, toNumber(grossSalaryValue)))
    const basicPercent = roundAmount(Math.max(0, toNumber(basicDaPercent)))
    const hraPercentage = roundAmount(Math.max(0, toNumber(hraPercent)))
    const configuredPercent = roundAmount(basicPercent + hraPercentage)
    const conveyancePercent = configuredPercent <= 100
        ? roundAmount(Math.max(0, 100 - configuredPercent))
        : 0
    const basicAmount = roundAmount((grossSalary * basicPercent) / 100)
    const hraAmount = roundAmount((grossSalary * hraPercentage) / 100)
    const conveyanceAmount = roundAmount(Math.max(grossSalary - basicAmount - hraAmount, 0))

    return {
        grossSalary,
        basicPercent,
        hraPercentage,
        configuredPercent,
        conveyancePercent,
        basicAmount,
        hraAmount,
        conveyanceAmount,
        exceedsLimit: configuredPercent > 100
    }
}

function deriveSalaryPercentages(seed = {}) {
    const salaryMode = normalizeSalaryMode(seed.salary_mode, toNumber(seed.monthly_salary) > 0 ? 'Monthly' : 'Daily')
    const grossSalary = toNumber(salaryMode === 'Monthly' ? seed.monthly_salary : seed.daily_salary)
    const basicAmount = toNumber(seed.basic_salary)
    const hraAmount = toNumber(seed.hra_amount)
    const conveyanceAmount = toNumber(seed.conveyance_amount) + toNumber(seed.special_allowance)

    if (grossSalary <= 0) {
        return {
            basic_da_percent: '',
            hra_percent: '',
            conveyance_percent: 0
        }
    }

    const configuredTotal = basicAmount + hraAmount + conveyanceAmount
    if (configuredTotal <= 0) {
        return {
            basic_da_percent: '100',
            hra_percent: '0',
            conveyance_percent: 0
        }
    }

    const basicDaPercent = roundAmount((basicAmount / grossSalary) * 100)
    const hraPercent = roundAmount((hraAmount / grossSalary) * 100)
    const conveyancePercent = roundAmount(Math.max(0, (conveyanceAmount / grossSalary) * 100))

    return {
        basic_da_percent: String(basicDaPercent),
        hra_percent: String(hraPercent),
        conveyance_percent: conveyancePercent
    }
}

function normalizeSalaryForm(form) {
    const salaryMode = normalizeSalaryMode(form?.salary_mode, toNumber(form?.monthly_salary) > 0 ? 'Monthly' : 'Daily')
    const nextForm = {
        ...form,
        salary_mode: salaryMode,
        daily_salary: String(form?.daily_salary || ''),
        monthly_salary: String(form?.monthly_salary || ''),
        basic_da_percent: String(form?.basic_da_percent || ''),
        hra_percent: String(form?.hra_percent || ''),
        basic_salary: String(form?.basic_salary || '0'),
        hra_amount: String(form?.hra_amount || '0'),
        conveyance_amount: String(form?.conveyance_amount || '0'),
        special_allowance: '0',
        ot_rate_per_hour: String(form?.ot_rate_per_hour || '')
    }

    const activeGrossSalary = salaryMode === 'Monthly' ? nextForm.monthly_salary : nextForm.daily_salary
    const breakup = calculateSalaryBreakup(activeGrossSalary, nextForm.basic_da_percent, nextForm.hra_percent)
    return {
        ...nextForm,
        basic_salary: breakup.basicAmount ? String(breakup.basicAmount) : '0',
        hra_amount: breakup.hraAmount ? String(breakup.hraAmount) : '0',
        conveyance_amount: breakup.conveyanceAmount ? String(breakup.conveyanceAmount) : '0',
        special_allowance: '0'
    }
}

function normalizeEmploymentStatus(value) {
    const raw = String(value || '').trim()
    if (!raw) return 'Confirmed'
    const match = EMPLOYMENT_STATUSES.find((status) => status.toLowerCase() === raw.toLowerCase())
    return match || 'Confirmed'
}

function buildPayrollDeductionRow(seed = {}, index = 0) {
    return {
        client_key: seed.client_key || `${seed.deduction_code || 'deduction'}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        deduction_code: seed.deduction_code || '',
        deduction_name: seed.deduction_name || '',
        calculation_type: seed.calculation_type || 'Fixed Amount',
        value: seed.value || '',
        is_active: typeof seed.is_active === 'boolean' ? seed.is_active : true,
        is_statutory: typeof seed.is_statutory === 'boolean' ? seed.is_statutory : false,
        sort_order: Number(seed.sort_order || index + 1)
    }
}

function buildPayrollDeductionRows(rows = []) {
    return (rows || []).map((row, index) => buildPayrollDeductionRow(row, index))
}

function buildPayrollDeductionBaseline(rows = []) {
    return Object.fromEntries((rows || []).map((row) => [
        row.client_key,
        {
            deduction_name: String(row.deduction_name || '').trim(),
            calculation_type: row.calculation_type || 'Fixed Amount',
            value: Number(row.value || 0),
            is_active: !!row.is_active
        }
    ]))
}

function getInactiveEditedDeductionRows(rows = [], baseline = {}) {
    return (rows || []).filter((row) => {
        if (row.is_active) return false

        const currentName = String(row.deduction_name || '').trim()
        const currentCalculationType = row.calculation_type || 'Fixed Amount'
        const currentValue = Number(row.value || 0)
        const original = baseline[row.client_key]
        const originalName = String(original?.deduction_name || '').trim()
        const originalCalculationType = original?.calculation_type || 'Fixed Amount'
        const originalValue = Number(original?.value || 0)

        const valueChangedMeaningfully = currentValue !== originalValue && (currentValue !== 0 || originalValue !== 0)
        const calculationChanged = currentCalculationType !== originalCalculationType
        const newInactiveDeductionWithValue = !original && (currentValue !== 0 || currentName)

        return valueChangedMeaningfully || calculationChanged || newInactiveDeductionWithValue || (currentName !== originalName && currentValue !== 0)
    })
}

function buildInactiveDeductionWarningSignature(rows = [], baseline = {}) {
    return JSON.stringify(
        getInactiveEditedDeductionRows(rows, baseline).map((row) => ({
            client_key: row.client_key,
            deduction_name: String(row.deduction_name || '').trim(),
            calculation_type: row.calculation_type || 'Fixed Amount',
            value: Number(row.value || 0),
            baseline_value: Number(baseline[row.client_key]?.value || 0)
        }))
    )
}

function deductionValueHint(row) {
    const value = Number(row.value || 0)
    if (row.calculation_type === 'Percent of Base Pay') return `${value}% of base pay`
    if (row.calculation_type === 'Percent of Basic + DA Salary') return `${value}% of basic + DA salary`
    if (row.calculation_type === 'Percent of Gross Pay') return `${value}% of gross pay`
    return `Fixed amount ${value || 0}`
}

function normalizePayrollStructureSource(seed = {}) {
    if (seed.payroll_structure_source === 'Template') return 'Template'
    if (seed.payroll_structure_source === 'Custom') return 'Custom'
    if (typeof seed.payroll_use_company_defaults === 'boolean') {
        return seed.payroll_use_company_defaults ? 'Company Default' : 'Custom'
    }
    return 'Company Default'
}

function buildInitialForm(seed = {}) {
    return {
        recruitment_interview_id: seed.recruitment_interview_id || '',
        name: seed.name || '',
        phone: seed.phone || '',
        email: seed.email || '',
        dob: seed.dob || '',
        gender: seed.gender || '',
        address: seed.address || '',
        emergency_contact: seed.emergency_contact || '',
        department: seed.department || '',
        department_picker_id: seed.department || '',
        designation: seed.designation || '',
        joining_date: seed.joining_date || '',
        employment_status: normalizeEmploymentStatus(seed.employment_status),
        exit_date: seed.exit_date || '',
        exit_reason: seed.exit_reason || '',
        employee_type: seed.employee_type || 'Permanent',
        shift_codes: seed.shift_codes || '',
        weekly_off_days: seed.weekly_off_days || '',
        reporting_manager_id: seed.reporting_manager_id || '',
        salary_mode: normalizeSalaryMode(seed.salary_mode, toNumber(seed.monthly_salary) > 0 ? 'Monthly' : 'Daily'),
        daily_salary: seed.daily_salary || '',
        monthly_salary: seed.monthly_salary || '',
        basic_da_percent: deriveSalaryPercentages(seed).basic_da_percent,
        hra_percent: deriveSalaryPercentages(seed).hra_percent,
        basic_salary: seed.basic_salary || '0',
        hra_amount: seed.hra_amount || '0',
        conveyance_amount: seed.conveyance_amount || '0',
        special_allowance: '0',
        ot_rate_per_hour: seed.ot_rate_per_hour || '',
        salary_notes: seed.salary_notes || '',
        uan_number: seed.uan_number || '',
        aadhar_number: seed.aadhar_number || '',
        pan_number: seed.pan_number || '',
        bank_name: seed.bank_name || '',
        bank_account_no: seed.bank_account_no || '',
        bank_ifsc: seed.bank_ifsc || '',
        payroll_structure_source: normalizePayrollStructureSource(seed),
        payroll_structure_template_id: seed.payroll_structure_template_id ? String(seed.payroll_structure_template_id) : '',
        payroll_use_company_defaults: typeof seed.payroll_use_company_defaults === 'boolean' ? seed.payroll_use_company_defaults : true,
        payroll_deductions: buildPayrollDeductionRows(seed.payroll_deductions || [])
    }
}

function buildInitialEmployeeState(seed = {}) {
    const form = normalizeSalaryForm(buildInitialForm(seed))
    return {
        form,
        baseline: buildPayrollDeductionBaseline(form.payroll_deductions)
    }
}

export default function EmployeeCreate({ onSave, onCancel, editMode = false, editingEmployee = null, seedData = null }) {
    const { user } = useAuth()
    const initialEmployeeStateRef = useRef(null)
    if (!initialEmployeeStateRef.current) {
        initialEmployeeStateRef.current = buildInitialEmployeeState(seedData || {})
    }

    const [loading, setLoading] = useState(false)
    const [managers, setManagers] = useState([])
    const [departments, setDepartments] = useState([])
    const [companyPayrollRules, setCompanyPayrollRules] = useState([])
    const [companyTemplates, setCompanyTemplates] = useState([])
    const [formData, setFormData] = useState(initialEmployeeStateRef.current.form)
    const [documents, setDocuments] = useState({ aadhar_document: null, pan_document: null })
    const [payrollDeductionBaseline, setPayrollDeductionBaseline] = useState(initialEmployeeStateRef.current.baseline)
    const [customStructureNotice, setCustomStructureNotice] = useState(null)
    const [inactiveWarningSignature, setInactiveWarningSignature] = useState('')
    const [highlightedDeductionKey, setHighlightedDeductionKey] = useState('')
    const [salaryClampNotice, setSalaryClampNotice] = useState('')
    const deductionCardRefs = useRef({})
    const deductionStatusRefs = useRef({})
    const highlightTimeoutRef = useRef(null)

    useEffect(() => {
        async function loadSupportData() {
            try {
                const requests = [
                    fetch(`${API}/employees?status=Active`),
                    fetch(`${API}/payroll-settings/meta`)
                ]

                if (user?.company_id) {
                    requests.push(fetch(`${API}/departments?company_id=${user.company_id}`))
                }

                const [employeeResponse, payrollResponse, departmentResponse] = await Promise.all(requests)
                const employeeData = await employeeResponse.json()
                const payrollData = await payrollResponse.json()
                if (employeeData.success) setManagers((employeeData.data || []).filter((employee) => employee.id !== editingEmployee?.id))
                if (payrollData.success) {
                    setCompanyPayrollRules(buildPayrollDeductionRows(payrollData.data?.company_rules || []))
                    setCompanyTemplates((payrollData.data?.payroll_templates || []).filter((item) => item.is_active !== false))
                }
                if (departmentResponse) {
                    const departmentData = await departmentResponse.json()
                    if (departmentData.success) setDepartments(departmentData.data || [])
                }
            } catch (error) {
                console.error(error)
            }
        }
        loadSupportData()
    }, [editingEmployee?.id, user?.company_id])

    useEffect(() => {
        if (editMode && editingEmployee) {
            const nextForm = buildInitialForm({
                ...editingEmployee,
                dob: toDateInputValue(editingEmployee.dob),
                joining_date: toDateInputValue(editingEmployee.joining_date),
                exit_date: toDateInputValue(editingEmployee.exit_date),
                reporting_manager_id: editingEmployee.reporting_manager_id ? String(editingEmployee.reporting_manager_id) : ''
            })
            setFormData(normalizeSalaryForm(nextForm))
            setPayrollDeductionBaseline(buildPayrollDeductionBaseline(nextForm.payroll_deductions))
            setCustomStructureNotice(null)
            setInactiveWarningSignature('')
            setHighlightedDeductionKey('')
            setSalaryClampNotice('')
            return
        }
        if (!editMode && seedData) {
            const nextForm = buildInitialForm(seedData)
            setFormData(normalizeSalaryForm(nextForm))
            setPayrollDeductionBaseline(buildPayrollDeductionBaseline(nextForm.payroll_deductions))
            setCustomStructureNotice(null)
            setInactiveWarningSignature('')
            setHighlightedDeductionKey('')
            setSalaryClampNotice('')
        }
    }, [editMode, editingEmployee, seedData])

    useEffect(() => () => {
        if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current)
    }, [])

    useEffect(() => {
        if (!formData.department && formData.department_picker_id) {
            setFormData((prev) => ({ ...prev, department_picker_id: '', department: '' }))
        }
    }, [formData.department, formData.department_picker_id])

    function updateField(field, value) {
        let nextForm = { ...formData, [field]: value }
        let nextClampNotice = ''

        if (field === 'salary_mode') {
            nextForm = normalizeSalaryForm(nextForm)
        } else if (field === 'basic_da_percent' || field === 'hra_percent') {
            const nextValue = formatEditableNumber(value)
            const otherField = field === 'basic_da_percent' ? 'hra_percent' : 'basic_da_percent'
            const otherValue = Math.max(0, toNumber(formData[otherField]))
            const requestedValue = Math.max(0, toNumber(nextValue))
            const allowedValue = roundAmount(Math.max(0, 100 - otherValue))
            const clampedValue = Math.min(requestedValue, allowedValue)
            const didClamp = requestedValue > allowedValue

            nextForm = normalizeSalaryForm({
                ...formData,
                [field]: formatEditableNumber(clampedValue),
                [otherField]: formatEditableNumber(formData[otherField])
            })

            if (didClamp) {
                const fieldLabel = field === 'basic_da_percent' ? 'Basic + DA %' : 'HRA %'
                nextClampNotice = `${fieldLabel} was clamped to ${formatEditableNumber(clampedValue)}% so the total stays within 100%.`
            }
        } else if (field === 'monthly_salary' || field === 'daily_salary' || field === 'ot_rate_per_hour') {
            nextForm = normalizeSalaryForm({ ...formData, [field]: value === '' ? '' : formatEditableNumber(value) })
        } else {
            nextForm = normalizeSalaryForm(nextForm)
        }

        setSalaryClampNotice(nextClampNotice)
        setFormData(nextForm)
    }

    function clearCustomStructureSaveWarning() {
        setCustomStructureNotice(null)
        setInactiveWarningSignature('')
        setHighlightedDeductionKey('')
        setSalaryClampNotice('')
        if (highlightTimeoutRef.current) {
            window.clearTimeout(highlightTimeoutRef.current)
            highlightTimeoutRef.current = null
        }
    }

    function seedPayrollDeductionsFromCompany(rules = companyPayrollRules) {
        return buildPayrollDeductionRows(rules)
    }

    function switchPayrollStructure(nextSource) {
        clearCustomStructureSaveWarning()
        setFormData((prev) => normalizeSalaryForm({
            ...prev,
            payroll_structure_source: nextSource,
            payroll_use_company_defaults: nextSource === 'Company Default',
            payroll_structure_template_id: nextSource === 'Template' ? prev.payroll_structure_template_id : '',
            payroll_deductions: nextSource === 'Custom'
                ? (prev.payroll_deductions.length ? prev.payroll_deductions : seedPayrollDeductionsFromCompany())
                : prev.payroll_deductions
        }))
    }

    function handleTemplateSelect(templateId) {
        const selectedTemplate = companyTemplates.find((item) => String(item.id) === String(templateId))
        clearCustomStructureSaveWarning()
        setFormData((prev) => normalizeSalaryForm({
            ...prev,
            payroll_structure_source: 'Template',
            payroll_use_company_defaults: false,
            payroll_structure_template_id: templateId,
            salary_mode: selectedTemplate?.salary_mode || prev.salary_mode
        }))
    }

    function updatePayrollDeductionRow(clientKey, field, value) {
        clearCustomStructureSaveWarning()
        setFormData((prev) => ({
            ...prev,
            payroll_deductions: prev.payroll_deductions.map((row, index) => row.client_key === clientKey
                ? { ...row, [field]: value, sort_order: row.sort_order || index + 1 }
                : row)
        }))
    }

    function addPayrollDeductionRow() {
        clearCustomStructureSaveWarning()
        setFormData((prev) => ({
            ...prev,
            payroll_structure_source: 'Custom',
            payroll_use_company_defaults: false,
            payroll_deductions: [
                ...prev.payroll_deductions,
                buildPayrollDeductionRow({}, prev.payroll_deductions.length)
            ]
        }))
    }

    function removePayrollDeductionRow(clientKey) {
        clearCustomStructureSaveWarning()
        setFormData((prev) => ({
            ...prev,
            payroll_deductions: prev.payroll_deductions
                .filter((row) => row.client_key !== clientKey)
                .map((row, index) => ({ ...row, sort_order: index + 1 }))
        }))
    }

    function focusInactiveDeductionRow(clientKey) {
        const card = deductionCardRefs.current[clientKey]
        const statusTrigger = deductionStatusRefs.current[clientKey]

        if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current)
        setHighlightedDeductionKey(clientKey)
        card?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        window.setTimeout(() => {
            statusTrigger?.focus?.()
            statusTrigger?.animate?.(
                [
                    { transform: 'scale(1)' },
                    { transform: 'scale(1.2)' },
                    { transform: 'scale(1)' }
                ],
                {
                    duration: 320,
                    easing: 'ease-in-out',
                    iterations: 2
                }
            )
        }, 260)
        highlightTimeoutRef.current = window.setTimeout(() => {
            setHighlightedDeductionKey('')
            highlightTimeoutRef.current = null
        }, 900)
    }

    async function handleSubmit(event) {
        event.preventDefault()
        if (!formData.name.trim()) {
            toast.warning('Employee name is required.')
            return
        }

        if (formData.payroll_structure_source === 'Custom') {
            const warningRows = getInactiveEditedDeductionRows(formData.payroll_deductions, payrollDeductionBaseline)
            const nextWarningSignature = buildInactiveDeductionWarningSignature(formData.payroll_deductions, payrollDeductionBaseline)
            if (warningRows.length && inactiveWarningSignature !== nextWarningSignature) {
                const firstWarningRow = warningRows[0]
                const deductionLabel = firstWarningRow.deduction_name || 'This deduction'
                setCustomStructureNotice({
                    type: 'warning',
                    message: `${deductionLabel} has a changed value or rule, but Status is still Inactive. Activate it if you want it to apply, or click Save again to keep it inactive intentionally.`
                })
                setInactiveWarningSignature(nextWarningSignature)
                focusInactiveDeductionRow(firstWarningRow.client_key)
                return
            }
        }

        const activeGrossSalary = formData.salary_mode === 'Monthly' ? formData.monthly_salary : formData.daily_salary
        const salaryBreakup = calculateSalaryBreakup(activeGrossSalary, formData.basic_da_percent, formData.hra_percent)
        if (formData.salary_mode === 'Monthly') {
            if (salaryBreakup.grossSalary <= 0) {
                toast.warning('Monthly salary must be greater than zero for monthly-rated employees.')
                return
            }
        }

        setLoading(true)
        try {
            const payload = new FormData()
            Object.entries(formData).forEach(([key, value]) => {
                if (key === 'payroll_deductions') return
                if (typeof value === 'boolean') {
                    payload.append(key, value ? 'true' : 'false')
                    return
                }
                payload.append(key, value || '')
            })
            if (formData.salary_mode === 'Monthly') {
                payload.set('daily_salary', '0')
                payload.set('monthly_salary', String(salaryBreakup.grossSalary))
                payload.set('basic_da_percent', String(salaryBreakup.basicPercent))
                payload.set('hra_percent', String(salaryBreakup.hraPercentage))
                payload.set('basic_salary', String(salaryBreakup.basicAmount))
                payload.set('hra_amount', String(salaryBreakup.hraAmount))
                payload.set('conveyance_amount', String(salaryBreakup.conveyanceAmount))
                payload.set('special_allowance', '0')
            } else {
                payload.set('monthly_salary', '0')
                payload.set('daily_salary', String(salaryBreakup.grossSalary))
                payload.set('basic_da_percent', String(salaryBreakup.basicPercent))
                payload.set('hra_percent', String(salaryBreakup.hraPercentage))
                payload.set('basic_salary', String(salaryBreakup.basicAmount))
                payload.set('hra_amount', String(salaryBreakup.hraAmount))
                payload.set('conveyance_amount', String(salaryBreakup.conveyanceAmount))
                payload.set('special_allowance', '0')
            }
            payload.set('payroll_structure_source', formData.payroll_structure_source)
            payload.set('payroll_use_company_defaults', formData.payroll_structure_source === 'Company Default' ? 'true' : 'false')
            payload.set('payroll_structure_template_id', formData.payroll_structure_source === 'Template' ? (formData.payroll_structure_template_id || '') : '')
            payload.append('payroll_deductions_json', JSON.stringify(
                (formData.payroll_deductions || []).map((row, index) => ({
                    deduction_code: row.deduction_code,
                    deduction_name: row.deduction_name,
                    calculation_type: row.calculation_type,
                    value: Number(row.value || 0),
                    is_active: !!row.is_active,
                    is_statutory: !!row.is_statutory,
                    sort_order: index + 1
                }))
            ))
            if (documents.aadhar_document) payload.append('aadhar_document', documents.aadhar_document)
            if (documents.pan_document) payload.append('pan_document', documents.pan_document)

            const response = await fetch(editMode ? `${API}/employees/${editingEmployee.id}` : `${API}/employees`, {
                method: editMode ? 'PUT' : 'POST',
                body: payload
            })
            const data = await response.json()
            if (!data.success) throw new Error(data.error || 'Failed to save employee.')
            setPayrollDeductionBaseline(buildPayrollDeductionBaseline(formData.payroll_deductions))
            clearCustomStructureSaveWarning()
            onSave(data.data)
        } catch (error) {
            console.error(error)
            toast.error(error.message || 'Failed to save employee.')
        } finally {
            setLoading(false)
        }
    }

    const managerItems = managers.map((manager) => ({ ...manager, id: String(manager.id) }))
    const departmentItems = useMemo(() => {
        const activeDepartments = (departments || []).filter((item) => item.is_active !== false)
        const items = activeDepartments.map((item) => ({
            ...item,
            id: item.dept_name
        }))
        const currentDepartment = String(formData.department || '').trim()
        if (currentDepartment && !items.some((item) => item.dept_name === currentDepartment)) {
            items.unshift({
                id: currentDepartment,
                dept_name: currentDepartment,
                dept_code: 'Legacy employee value',
                is_legacy: true
            })
        }
        return items
    }, [departments, formData.department])
    const activeGrossSalary = formData.salary_mode === 'Monthly' ? formData.monthly_salary : formData.daily_salary
    const salaryBreakup = calculateSalaryBreakup(activeGrossSalary, formData.basic_da_percent, formData.hra_percent)
    const grossLabel = formData.salary_mode === 'Monthly' ? 'gross' : 'daily wage'
    const previewTitle = formData.salary_mode === 'Monthly' ? 'Monthly Breakup Preview' : 'Daily Breakup Preview'

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col gap-4 rounded-xl bg-white p-6 shadow-sm lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <Button type="button" onClick={onCancel} className="mb-2 bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <ArrowLeft size={16} className="mr-2" /> Back
                    </Button>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                        {editMode ? `Edit ${editingEmployee?.employee_code}` : 'Employee Master'}
                    </h1>
                    <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                        Create lifecycle-safe employee records with salary settings, shift preferences, weekly off rules, and ID document uploads.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">Back</Button>
                    <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                        <Save size={16} className="mr-2" /> {loading ? 'Saving...' : (editMode ? 'Save Employee' : 'Create Employee')}
                    </Button>
                </div>
            </div>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Identity & Contact</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div className="xl:col-span-2">
                        <Label>Employee Name *</Label>
                        <Input value={formData.name} onChange={(event) => updateField('name', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Phone</Label>
                        <Input value={formData.phone} onChange={(event) => updateField('phone', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Email</Label>
                        <Input type="email" value={formData.email} onChange={(event) => updateField('email', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Date of Birth</Label>
                        <DateInput value={formData.dob} onChange={(next) => updateField('dob', next)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Gender</Label>
                        <Select value={formData.gender || '__empty__'} onValueChange={(value) => updateField('gender', value === '__empty__' ? '' : value)}>
                            <SelectTrigger className="mt-1"><SelectValue placeholder="Select gender" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="__empty__">Not specified</SelectItem>
                                <SelectItem value="Male">Male</SelectItem>
                                <SelectItem value="Female">Female</SelectItem>
                                <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label>Emergency Contact</Label>
                        <Input value={formData.emergency_contact} onChange={(event) => updateField('emergency_contact', event.target.value)} className="mt-1" />
                    </div>
                    <div className="md:col-span-2 xl:col-span-4">
                        <Label>Address</Label>
                        <Textarea value={formData.address} onChange={(event) => updateField('address', event.target.value)} className="mt-1 min-h-[96px]" />
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Employment Lifecycle</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div>
                        <Label>Joining Date</Label>
                        <DateInput value={formData.joining_date} onChange={(next) => updateField('joining_date', next)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Employment Status</Label>
                        <Select value={formData.employment_status} onValueChange={(value) => updateField('employment_status', value)}>
                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent>{EMPLOYMENT_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label>Department</Label>
                        <div className="mt-1">
                            <SearchablePicker
                                items={departmentItems}
                                value={formData.department_picker_id}
                                placeholder="Search department..."
                                searchPlaceholder="Search company departments"
                                onSelect={(value, item) => setFormData((prev) => ({
                                    ...prev,
                                    department_picker_id: value,
                                    department: item?.dept_name || ''
                                }))}
                                getLabel={(item) => item.dept_name}
                                getSearchText={(item) => `${item.dept_name || ''} ${item.dept_code || ''}`}
                                getSubtext={(item) => item.is_legacy ? 'Legacy employee department value not found in Company Data' : (item.dept_code || '')}
                                allowClear
                            />
                        </div>
                        <div className="mt-2 text-xs text-slate-500">
                            Departments come from Company Data &gt; Departments.
                        </div>
                    </div>
                    <div>
                        <Label>Designation</Label>
                        <Input value={formData.designation} onChange={(event) => updateField('designation', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Employee Type</Label>
                        <Select value={formData.employee_type} onValueChange={(value) => updateField('employee_type', value)}>
                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent>{EMPLOYEE_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="xl:col-span-2">
                        <ToggleChipGroup
                            title="Shift"
                            helper="Attendance defaults to Morning if no shift is selected. If multiple are selected, Morning wins over Afternoon, then Night."
                            options={SHIFT_OPTIONS}
                            value={formData.shift_codes}
                            onChange={(value) => updateField('shift_codes', value)}
                            emptyLabel="No shift selected yet. Attendance will default to Morning."
                        />
                        <div className="mt-2 text-xs text-slate-500">
                            Default attendance shift: <span className="font-medium text-slate-700">{SHIFT_OPTIONS.find((item) => item.value === defaultShiftCode(formData.shift_codes))?.label || 'Morning'}</span>
                        </div>
                    </div>
                    <div className="xl:col-span-2">
                        <ToggleChipGroup
                            title="Weekly Off"
                            helper="Leave this blank to use the company-level weekly off. Use employee-level weekly off only when this employee is an exception."
                            options={WEEKDAY_OPTIONS.map((day) => ({ value: day, label: day }))}
                            value={formData.weekly_off_days}
                            onChange={(value) => updateField('weekly_off_days', value)}
                            emptyLabel="Company weekly off will apply if nothing is selected here."
                        />
                    </div>
                    <div>
                        <Label>Reporting Manager</Label>
                        <div className="mt-1">
                            <SearchablePicker
                                items={managerItems}
                                value={formData.reporting_manager_id}
                                placeholder="Search manager..."
                                searchPlaceholder="Search active employees"
                                onSelect={(value) => updateField('reporting_manager_id', value)}
                                getLabel={(item) => item.name}
                                getSearchText={(item) => `${item.name} ${item.employee_code || ''} ${item.department || ''}`}
                                getSubtext={(item) => [item.employee_code, item.department, item.designation].filter(Boolean).join(' • ')}
                                allowClear
                            />
                        </div>
                    </div>
                    <div>
                        <Label>Exit Date</Label>
                        <DateInput value={formData.exit_date} onChange={(next) => updateField('exit_date', next)} className="mt-1" />
                    </div>
                    <div className="md:col-span-2 xl:col-span-3">
                        <Label>Exit Reason</Label>
                        <Textarea value={formData.exit_reason} onChange={(event) => updateField('exit_reason', event.target.value)} className="mt-1 min-h-[84px]" placeholder="Reason for leaving, settlement note, or rehire note..." />
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Salary Settings</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div>
                        <Label>Salary Mode</Label>
                        <Select value={formData.salary_mode} onValueChange={(value) => updateField('salary_mode', value)}>
                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent>{SALARY_MODES.map((mode) => <SelectItem key={mode} value={mode}>{mode}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label>OT Rate / Hour</Label>
                        <Input type="number" step="0.01" value={formData.ot_rate_per_hour} onChange={(event) => updateField('ot_rate_per_hour', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>{formData.salary_mode === 'Monthly' ? 'Monthly Gross Salary' : 'Daily Wage Amount'}</Label>
                        <Input
                            type="number"
                            step="0.01"
                            value={formData.salary_mode === 'Monthly' ? (formData.monthly_salary || '') : (formData.daily_salary || '')}
                            onChange={(event) => updateField(formData.salary_mode === 'Monthly' ? 'monthly_salary' : 'daily_salary', event.target.value)}
                            className="mt-1"
                        />
                    </div>
                    <div>
                        <Label>Basic + DA %</Label>
                        <Input type="number" step="0.01" min="0" max="100" value={formData.basic_da_percent || ''} onChange={(event) => updateField('basic_da_percent', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>HRA %</Label>
                        <Input type="number" step="0.01" min="0" max="100" value={formData.hra_percent || ''} onChange={(event) => updateField('hra_percent', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Conveyance %</Label>
                        <div className="mt-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
                            <div className="text-lg font-semibold text-slate-900">{salaryBreakup.conveyancePercent}%</div>
                            <div className="mt-1 text-xs text-slate-500">Auto-calculated from the remaining salary percentage.</div>
                        </div>
                    </div>
                    <div className="md:col-span-2 xl:col-span-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="text-sm font-semibold text-slate-900">{previewTitle}</div>
                                <div className="mt-1 text-xs text-slate-500">
                                    Basic + DA % and HRA % must stay within 100%. Any remaining percentage is automatically assigned to Conveyance.
                                </div>
                            </div>
                            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                                {`${salaryBreakup.configuredPercent}% configured`}
                            </Badge>
                        </div>
                        <div className="mt-4 grid gap-3 md:grid-cols-3">
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Basic + DA</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(salaryBreakup.basicAmount)}</div>
                                <div className="mt-1 text-xs text-slate-500">{salaryBreakup.basicPercent}% of {grossLabel}</div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">HRA</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(salaryBreakup.hraAmount)}</div>
                                <div className="mt-1 text-xs text-slate-500">{salaryBreakup.hraPercentage}% of {grossLabel}</div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Conveyance</div>
                                <div className="mt-2 text-lg font-semibold text-slate-900">{formatCurrency(salaryBreakup.conveyanceAmount)}</div>
                                <div className="mt-1 text-xs text-slate-500">{salaryBreakup.conveyancePercent}% of {grossLabel}</div>
                            </div>
                        </div>
                        {salaryClampNotice ? (
                            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                                {salaryClampNotice}
                            </div>
                        ) : null}
                    </div>
                    <div className="md:col-span-2 xl:col-span-4">
                        <Label>Salary Notes</Label>
                        <Textarea value={formData.salary_notes} onChange={(event) => updateField('salary_notes', event.target.value)} className="mt-1 min-h-[96px]" placeholder="Shift allowance, payroll assumptions, settlement note, or bank payout rule..." />
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Salary Structure</CardTitle></CardHeader>
                <CardContent className="space-y-5">
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" variant={formData.payroll_structure_source === 'Company Default' ? 'default' : 'outline'} onClick={() => switchPayrollStructure('Company Default')}>
                            Use Company Defaults
                        </Button>
                        <Button type="button" variant={formData.payroll_structure_source === 'Template' ? 'default' : 'outline'} onClick={() => switchPayrollStructure('Template')}>
                            Use Template
                        </Button>
                        <Button type="button" variant={formData.payroll_structure_source === 'Custom' ? 'default' : 'outline'} onClick={() => switchPayrollStructure('Custom')}>
                            Custom Employee Structure
                        </Button>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                        Company defaults and reusable templates are maintained in <span className="font-medium text-slate-800">HR &gt; Payroll Settings</span>. Use templates for fast Labour / Office setup, and use custom only for exceptions.
                    </div>

                    {formData.payroll_structure_source === 'Company Default' ? (
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {companyPayrollRules.length ? companyPayrollRules.map((rule) => (
                                <div key={rule.client_key} className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="font-semibold text-slate-900">{rule.deduction_name}</div>
                                            <div className="mt-1 text-xs text-slate-500">{deductionValueHint(rule)}</div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Badge variant="outline" className={rule.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-700'}>
                                                {rule.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                            {rule.is_statutory ? <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">Statutory</Badge> : null}
                                        </div>
                                    </div>
                                </div>
                            )) : (
                                <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                                    No company payroll rules found yet. Create them first in Payroll Settings, then employees can inherit them here.
                                </div>
                            )}
                        </div>
                    ) : formData.payroll_structure_source === 'Template' ? (
                        <div className="space-y-4">
                            <div className="max-w-xl">
                                <Label>Salary Structure Template</Label>
                                <div className="mt-1">
                                    <SearchablePicker
                                        items={companyTemplates.map((template) => ({ ...template, id: String(template.id) }))}
                                        value={formData.payroll_structure_template_id}
                                        placeholder="Select salary structure template"
                                        searchPlaceholder="Search templates"
                                        onSelect={(value) => handleTemplateSelect(value)}
                                        getLabel={(item) => item.template_name}
                                        getSearchText={(item) => `${item.template_name} ${item.template_code || ''} ${item.salary_mode || ''} ${item.description || ''}`}
                                        getSubtext={(item) => [item.salary_mode, item.description].filter(Boolean).join(' | ')}
                                    />
                                </div>
                            </div>

                            {formData.payroll_structure_template_id ? (
                                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                                    Selected template will drive recurring deductions in payroll and will also align `Salary Mode` to that template.
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                                    Select a template such as `Labour - Daily Wage` or `Office Staff - Monthly Standard`.
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="text-sm text-slate-600">
                                    These lines apply only to this employee and will override company defaults during payroll run.
                                </div>
                                <div className="flex gap-2">
                                    <Button type="button" variant="outline" onClick={() => {
                                        clearCustomStructureSaveWarning()
                                        setFormData((prev) => ({ ...prev, payroll_structure_source: 'Custom', payroll_structure_template_id: '', payroll_use_company_defaults: false, payroll_deductions: seedPayrollDeductionsFromCompany() }))
                                    }}>
                                        Copy Company Defaults
                                    </Button>
                                    <Button type="button" onClick={addPayrollDeductionRow}>
                                        <Plus size={16} className="mr-2" /> Add Deduction
                                    </Button>
                                </div>
                            </div>

                            {customStructureNotice ? (
                                <div className={`rounded-2xl border px-4 py-3 text-sm ${customStructureNotice.type === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                                    {customStructureNotice.message}
                                </div>
                            ) : null}

                            {formData.payroll_deductions.length ? (
                                <div className="space-y-3">
                                    {formData.payroll_deductions.map((row) => (
                                        <div
                                            key={row.client_key}
                                            ref={(node) => {
                                                if (node) deductionCardRefs.current[row.client_key] = node
                                                else delete deductionCardRefs.current[row.client_key]
                                            }}
                                            className="rounded-2xl border border-slate-200 bg-white p-4 transition-all duration-300"
                                        >
                                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_220px_180px_160px_120px]">
                                                <div>
                                                    <Label>Deduction Name</Label>
                                                    <Input value={row.deduction_name} onChange={(event) => updatePayrollDeductionRow(row.client_key, 'deduction_name', event.target.value)} className="mt-1" placeholder="PF Deduction / Loan Recovery / Other Deduction..." />
                                                </div>
                                                <div>
                                                    <Label>Calculation Type</Label>
                                                    <Select value={row.calculation_type} onValueChange={(value) => updatePayrollDeductionRow(row.client_key, 'calculation_type', value)}>
                                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            {DEDUCTION_CALCULATION_TYPES.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div>
                                                    <Label>Value</Label>
                                                    <Input type="number" step="0.01" min="0" value={row.value} onChange={(event) => updatePayrollDeductionRow(row.client_key, 'value', event.target.value)} className="mt-1" />
                                                </div>
                                                <div>
                                                    <Label>Status</Label>
                                                    <Select value={row.is_active ? 'true' : 'false'} onValueChange={(value) => updatePayrollDeductionRow(row.client_key, 'is_active', value === 'true')}>
                                                        <SelectTrigger
                                                            className={`mt-1 ${highlightedDeductionKey === row.client_key ? 'border-amber-400 ring-2 ring-amber-200' : ''}`}
                                                            ref={(node) => {
                                                                if (node) deductionStatusRefs.current[row.client_key] = node
                                                                else delete deductionStatusRefs.current[row.client_key]
                                                            }}
                                                        >
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="true">Active</SelectItem>
                                                            <SelectItem value="false">Inactive</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="flex items-end justify-end">
                                                    <Button type="button" variant="outline" onClick={() => removePayrollDeductionRow(row.client_key)}>
                                                        <Trash2 size={16} className="mr-2" /> Remove
                                                    </Button>
                                                </div>
                                            </div>
                                            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                <span>{deductionValueHint(row)}</span>
                                                {row.is_statutory ? <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">Statutory</Badge> : null}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                                    No custom deductions added yet. Copy company defaults or add only the recurring deductions this employee actually needs.
                                </div>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card className="rounded-xl bg-white p-6 shadow-sm">
                <CardHeader><CardTitle>Identity Documents & Bank</CardTitle></CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div>
                        <Label>UAN</Label>
                        <Input value={formData.uan_number} onChange={(event) => updateField('uan_number', event.target.value)} className="mt-1" placeholder="PF UAN number" />
                    </div>
                    <div>
                        <Label>Aadhar Number</Label>
                        <Input value={formData.aadhar_number} onChange={(event) => updateField('aadhar_number', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Aadhar File</Label>
                        <Input type="file" accept=".pdf,image/*" onChange={(event) => setDocuments((prev) => ({ ...prev, aadhar_document: event.target.files?.[0] || null }))} className="mt-1" />
                        {editMode && editingEmployee?.aadhar_document_path ? <button type="button" onClick={() => openProtectedFile('employees', editingEmployee.id, 'aadhar').catch((error) => toast.error(`Unable to open Aadhar file: ${error.message}`))} className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"><Upload size={12} /> Current file</button> : null}
                    </div>
                    <div>
                        <Label>PAN Number</Label>
                        <Input value={formData.pan_number} onChange={(event) => updateField('pan_number', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>PAN File</Label>
                        <Input type="file" accept=".pdf,image/*" onChange={(event) => setDocuments((prev) => ({ ...prev, pan_document: event.target.files?.[0] || null }))} className="mt-1" />
                        {editMode && editingEmployee?.pan_document_path ? <button type="button" onClick={() => openProtectedFile('employees', editingEmployee.id, 'pan').catch((error) => toast.error(`Unable to open PAN file: ${error.message}`))} className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"><Upload size={12} /> Current file</button> : null}
                    </div>
                    <div>
                        <Label>Bank Name</Label>
                        <Input value={formData.bank_name} onChange={(event) => updateField('bank_name', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>Account Number</Label>
                        <Input value={formData.bank_account_no} onChange={(event) => updateField('bank_account_no', event.target.value)} className="mt-1" />
                    </div>
                    <div>
                        <Label>IFSC</Label>
                        <Input value={formData.bank_ifsc} onChange={(event) => updateField('bank_ifsc', event.target.value)} className="mt-1" />
                    </div>
                </CardContent>
            </Card>

            <div className="flex flex-col gap-3 rounded-xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-start">
                <Button type="submit" disabled={loading} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    <Save size={16} className="mr-2" /> {loading ? 'Saving...' : (editMode ? 'Save Employee' : 'Create Employee')}
                </Button>
                <Button type="button" onClick={onCancel} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                    Back
                </Button>
            </div>
        </form>
    )
}
