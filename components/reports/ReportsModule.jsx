'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  CalendarRange,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  RefreshCw
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { downloadAuthenticatedApiUrl } from '@/lib/auth-url'

const API = '/api'

const CATEGORY_BLURBS = {
  'Daily Reports': 'Daily operational registers and outward movement checks.',
  'Customer Management Reporting': 'Receivables, billing, payment, GST, and delivery visibility for customer operations.',
  'Production Reporting': 'Work-order execution, scheduling, WIP, and production status visibility.',
  'Machine Management Reporting': 'Machine masters, servicing, calibration, and machine-vendor spend visibility.',
  'Supplier Management Reporting': 'Supplier payables and procurement visibility.',
  'Vendor Management Reporting': 'Vendor billing and subcontracting payables.',
  'HR Management Reporting': 'Employee, attendance, overtime, payroll, and salary advance reporting.',
  'Internal Procurement Reporting': 'Request, approval, purchase, invoice, payment, and closure visibility for internal procurement.',
  'Warehouse & Inventory Reporting': 'Current stock visibility across materials and warehouses.',
}

function parseApiResponse(response) {
  return response.json().catch(() => ({ success: false, error: 'Unexpected response from server.' }))
}

function buildQueryString(filters = {}) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      params.set(key, value)
    }
  })
  return params.toString()
}

function formatCellValue(value) {
  if (value === null || value === undefined || value === '') return ''
  return String(value)
}

function parseStrictDateValue(value) {
  if (!value) return null

  const raw = String(value).trim()
  let year
  let month
  let day

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (isoMatch) {
    year = Number(isoMatch[1])
    month = Number(isoMatch[2])
    day = Number(isoMatch[3])
  } else {
    const displayMatch = raw.match(/^(\d{2})-(\d{2})-(\d{4})$/)
    if (!displayMatch) return null
    day = Number(displayMatch[1])
    month = Number(displayMatch[2])
    year = Number(displayMatch[3])
  }

  const parsed = new Date(year, month - 1, day)
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null
  }

  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
}

function normalizeDateValue(value) {
  return parseStrictDateValue(value)
}

function validateReportFilters(selectedReport, filters) {
  if (!selectedReport?.filters?.length) return ''

  for (const filter of selectedReport.filters) {
    const value = filters[filter.key]
    const isBlank = value === null || value === undefined || String(value).trim() === ''

    if (filter.required && isBlank) {
      return `${filter.label} is required.`
    }

    if (filter.type === 'date' && !isBlank && !normalizeDateValue(value)) {
      return `Enter a valid ${filter.label}.`
    }
  }

  const filterKeys = new Set(selectedReport.filters.map((filter) => filter.key))
  if (!filterKeys.has('start_date') || !filterKeys.has('end_date')) {
    return ''
  }

  const startDate = normalizeDateValue(filters.start_date)
  const endDate = normalizeDateValue(filters.end_date)
  if (!startDate || !endDate) {
    return ''
  }

  if (startDate > endDate) {
    return 'Start Date cannot be later than End Date.'
  }

  return ''
}

export default function ReportsModule() {
  const [catalog, setCatalog] = useState({ categories: [], reports: [] })
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedReportKey, setSelectedReportKey] = useState('')
  const [filters, setFilters] = useState({})
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [downloadLoading, setDownloadLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadCatalog() {
      try {
        setLoading(true)
        setError('')
        const response = await fetch(`${API}/reports/meta`)
        const data = await parseApiResponse(response)
        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Failed to load reports.')
        }

        const nextCatalog = data.data || { categories: [], reports: [] }
        const firstCategory = nextCatalog.categories?.[0] || ''
        const firstReport = nextCatalog.reports?.find((report) => report.category === firstCategory) || nextCatalog.reports?.[0] || null

        setCatalog(nextCatalog)
        setSelectedCategory(firstCategory)
        setSelectedReportKey(firstReport?.key || '')
        setFilters(firstReport?.default_filters || {})
      } catch (fetchError) {
        console.error(fetchError)
        setError(fetchError.message || 'Failed to load reports.')
      } finally {
        setLoading(false)
      }
    }

    loadCatalog()
  }, [])

  const categoryReports = useMemo(() => (
    catalog.reports.filter((report) => report.category === selectedCategory)
  ), [catalog.reports, selectedCategory])

  const selectedReport = useMemo(() => (
    catalog.reports.find((report) => report.key === selectedReportKey) || null
  ), [catalog.reports, selectedReportKey])

  useEffect(() => {
    if (!selectedCategory) return
    if (!categoryReports.length) return
    if (categoryReports.some((report) => report.key === selectedReportKey)) return

    setSelectedReportKey(categoryReports[0].key)
    setFilters(categoryReports[0].default_filters || {})
    setPreview(null)
  }, [categoryReports, selectedCategory, selectedReportKey])

  function handleCategoryChange(category) {
    const nextReports = catalog.reports.filter((report) => report.category === category)
    const nextReport = nextReports[0] || null
    setSelectedCategory(category)
    setSelectedReportKey(nextReport?.key || '')
    setFilters(nextReport?.default_filters || {})
    setPreview(null)
    setError('')
  }

  function handleReportChange(reportKey) {
    const report = catalog.reports.find((item) => item.key === reportKey)
    setSelectedReportKey(reportKey)
    setFilters(report?.default_filters || {})
    setPreview(null)
    setError('')
  }

  async function handlePreview() {
    if (!selectedReport || selectedReport.placeholder) return

    const validationError = validateReportFilters(selectedReport, filters)
    if (validationError) {
      setPreview(null)
      setError(validationError)
      return
    }

    try {
      setPreviewLoading(true)
      setError('')
      const query = buildQueryString(filters)
      const response = await fetch(`${API}/reports/${selectedReport.key}/preview${query ? `?${query}` : ''}`)
      const data = await parseApiResponse(response)
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate preview.')
      }
      setPreview(data.data || null)
    } catch (previewError) {
      console.error(previewError)
      setPreview(null)
      setError(previewError.message || 'Failed to generate preview.')
    } finally {
      setPreviewLoading(false)
    }
  }

  async function handleDownload() {
    if (!selectedReport || selectedReport.placeholder) return

    const validationError = validateReportFilters(selectedReport, filters)
    if (validationError) {
      setPreview(null)
      setError(validationError)
      return
    }

    try {
      setDownloadLoading(true)
      setError('')
      const query = buildQueryString(filters)
      await downloadAuthenticatedApiUrl(
        `/api/reports/${selectedReport.key}/export${query ? `?${query}` : ''}`,
        preview?.file_name || `${selectedReport.filenamePrefix || selectedReport.key}.xlsx`
      )
    } catch (downloadError) {
      console.error(downloadError)
      setError(downloadError.message || 'Failed to download report.')
    } finally {
      setDownloadLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-[28px] border border-slate-200 bg-white">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 size={18} className="animate-spin" />
          Loading reports...
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[28px] border border-slate-200 bg-[linear-gradient(135deg,#ffffff_0%,#f8fbff_50%,#eef2ff_100%)] p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-700">
              <FileSpreadsheet size={12} />
              Reports
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-slate-900 p-3 text-white shadow-sm">
                <FileSpreadsheet size={22} />
              </div>
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Report Center</h1>
                <p className="mt-1 max-w-3xl text-sm text-slate-500">
                  Preview the report first, then download a clean `.xlsx` file with a logical name, timestamp, and grouped drill-down rows where available.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Available Reports</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900">{catalog.reports.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Categories</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900">{catalog.categories.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Preview Limit</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900">{preview?.preview_limit || 100}</div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card className="rounded-[24px] border-slate-200 shadow-sm">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle className="text-2xl text-slate-900">Report Builder</CardTitle>
              <p className="mt-2 text-sm text-slate-500">
                {CATEGORY_BLURBS[selectedCategory] || 'Choose a report, set filters, preview it, and download Excel.'}
              </p>
            </div>
            <Button variant="outline" onClick={handlePreview} disabled={!selectedReport || previewLoading || selectedReport?.placeholder}>
              {previewLoading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <RefreshCw size={16} className="mr-2" />}
              Refresh Preview
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {catalog.categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => handleCategoryChange(category)}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  selectedCategory === category
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="space-y-2">
                <Label htmlFor="report-select">Report Name</Label>
                {categoryReports.length ? (
                  <Select value={selectedReportKey} onValueChange={handleReportChange}>
                    <SelectTrigger id="report-select" className="w-full bg-white">
                      <SelectValue placeholder="Select report" />
                    </SelectTrigger>
                    <SelectContent>
                      {categoryReports.map((report) => (
                        <SelectItem key={report.key} value={report.key}>
                          {report.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                    No reports are configured in this category yet.
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-semibold text-slate-900">{selectedReport?.name || 'Select a report'}</div>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {selectedReport?.description || 'Report details will appear here once you select one.'}
                </p>
                {selectedReport?.placeholder ? (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {selectedReport.placeholder_message || 'This report is reserved for a later phase and is not live yet.'}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CalendarRange size={16} className="text-slate-500" />
                Filters
              </div>

              {selectedReport?.filters?.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {selectedReport.filters.map((filter) => (
                    <div key={filter.key} className="space-y-2">
                      <Label htmlFor={`filter-${filter.key}`}>
                        {filter.label}{filter.required ? ' *' : ''}
                      </Label>
                      <Input
                        id={`filter-${filter.key}`}
                        type={filter.type || 'text'}
                        value={filters[filter.key] || ''}
                        onChange={(event) => {
                          setFilters((prev) => ({ ...prev, [filter.key]: event.target.value }))
                          setPreview(null)
                          setError('')
                        }}
                        className="bg-white"
                      />
                    </div>
                  ))}
                </div>
              ) : !categoryReports.length ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  This category is visible now, but its reports are still pending rollout.
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  This report is a live snapshot and does not need extra filters.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button onClick={handlePreview} disabled={!selectedReport || previewLoading || selectedReport?.placeholder}>
                  {previewLoading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Eye size={16} className="mr-2" />}
                  View Report
                </Button>
                <Button variant="outline" onClick={handleDownload} disabled={!selectedReport || downloadLoading || selectedReport?.placeholder}>
                  {downloadLoading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Download size={16} className="mr-2" />}
                  Download Excel
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-[24px] border-slate-200 shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-2xl text-slate-900">Preview</CardTitle>
              <p className="mt-2 text-sm text-slate-500">
                {selectedReport?.placeholder
                  ? 'This report is reserved as a placeholder and is not available for preview or download yet.'
                  : preview
                  ? `Showing ${preview.rows.length} row(s) out of ${preview.total_rows}.`
                  : 'Generate a preview to inspect the report before downloading the Excel file.'}
              </p>
            </div>
            {preview?.file_name && !preview?.placeholder ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <div className="font-medium text-slate-900">Download file name</div>
                <div className="mt-1 break-all font-mono text-xs">{preview.file_name}</div>
              </div>
            ) : null}
          </div>
        </CardHeader>

        <CardContent>
          {selectedReport?.placeholder ? (
            <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50 px-6 py-14 text-center text-amber-800">
              <FileSpreadsheet className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <div className="text-base font-medium">Placeholder Report</div>
              <div className="mt-2 text-sm">
                {selectedReport.placeholder_message || 'This report will be enabled in a later phase.'}
              </div>
            </div>
          ) : !categoryReports.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-14 text-center text-slate-500">
              <FileSpreadsheet className="mx-auto mb-4 h-12 w-12 opacity-35" />
              <div className="text-base font-medium text-slate-700">No reports live in this category yet.</div>
              <div className="mt-2 text-sm">We can add reports here once the scope is finalized.</div>
            </div>
          ) : !preview ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-14 text-center text-slate-500">
              <FileSpreadsheet className="mx-auto mb-4 h-12 w-12 opacity-35" />
              <div className="text-base font-medium text-slate-700">No preview loaded yet.</div>
              <div className="mt-2 text-sm">Choose a report, set filters, and click View Report.</div>
            </div>
          ) : preview.rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-14 text-center text-slate-500">
              <div className="text-base font-medium text-slate-700">No rows found for the selected filters.</div>
              <div className="mt-2 text-sm">Try widening the date range or changing the report selection.</div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    {preview.columns.map((column) => (
                      <TableHead key={column.key}>{column.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.rows.map((row, index) => (
                    <TableRow key={`${selectedReportKey}-${index}`}>
                      {preview.columns.map((column) => (
                        <TableCell key={`${column.key}-${index}`} className="whitespace-normal">
                          {formatCellValue(row[column.key])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
