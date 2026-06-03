'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useMotionValue, useTransform, animate as motionAnimate } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ClipboardList,
  FileSearch,
  Loader2,
  RefreshCw,
  Search,
  Wallet,
  Wrench,
  X
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { buildAuthenticatedApiUrl } from '@/lib/auth-url'
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/date-input'
import WoTraceModal from './WoTraceModal'
import DepartmentInsightPanel from './DepartmentInsightPanel'

const DASHBOARD_API = '/api/dashboard/overview'
const DASHBOARD_SEARCH_API = '/api/dashboard/search'
const DASHBOARD_SEARCH_SUGGESTIONS_API = '/api/dashboard/search-suggestions'
const DASHBOARD_TRACE_API = '/api/dashboard/document-trace'
const cardClass = 'rounded-xl border-0 bg-white p-0 shadow-sm transition-all duration-150 ease-out hover:-translate-y-1 hover:shadow-md'
const sectionCardClass = 'rounded-xl border-0 bg-white p-0 shadow-sm'
const mutedTextClass = 'text-sm text-muted-foreground'
const MIN_SKELETON_MS = 500

function formatMoney(value) {
  return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
}

function formatMoneyFromNumber(num) {
  return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(num) || 0)}`
}

function formatIntegerFromNumber(num) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(num) || 0)
}

function formatPercentFromNumber(num) {
  return `${(Math.round(num * 10) / 10).toFixed(1)}%`
}

function formatDate(value) {
  return formatDateDisplay(value)
}

function formatDateTime(value) {
  return formatDateTimeDisplay(value)
}

function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-'
  return `${Number(value).toFixed(1)}%`
}

function getDueLabel(entry) {
  if (!entry || !entry.due_date) return 'Due date unresolved'
  if (Number(entry.days_overdue || 0) > 0) return `${entry.days_overdue} day(s) overdue`
  if (Number(entry.days_until_due) === 0) return 'Due today'
  if (Number(entry.days_until_due) > 0) return `Due in ${entry.days_until_due} day(s)`
  return 'Due date unresolved'
}

function navigateTo(hash) {
  if (typeof window === 'undefined') return
  window.location.hash = hash
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function CountUp({ value, format, duration = 0.7 }) {
  const motionValue = useMotionValue(0)
  const display = useTransform(motionValue, (latest) => format(latest))

  useEffect(() => {
    const controls = motionAnimate(motionValue, Number(value) || 0, {
      duration,
      ease: 'easeOut'
    })
    return controls.stop
  }, [value, duration, motionValue])

  return <motion.span>{display}</motion.span>
}

function StatusBadge({ children, tone = 'neutral' }) {
  const toneClass = {
    neutral: 'bg-gray-100 text-slate-700',
    primary: 'bg-blue-50 text-blue-600',
    success: 'bg-green-50 text-green-600',
    danger: 'bg-red-50 text-red-600'
  }[tone]

  return (
    <Badge variant="secondary" className={`border-0 ${toneClass}`}>
      {children}
    </Badge>
  )
}

function SectionTitle({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
      <div className="flex items-start gap-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-medium text-slate-950">{title}</h2>
          <span className="mt-2 block h-[3px] w-8 rounded-full bg-primary/70" aria-hidden="true" />
          {description ? <p className={`${mutedTextClass} mt-2`}>{description}</p> : null}
        </div>
      </div>
      {action}
    </div>
  )
}

function StatCard({ title, value, helper, icon: Icon, tone = 'primary', countTarget, countFormat, valueClass }) {
  const iconClass = tone === 'danger'
    ? 'bg-red-50 text-red-600'
    : tone === 'success'
      ? 'bg-green-50 text-green-600'
      : 'bg-blue-50 text-blue-600'

  const valueTextClass = valueClass || 'text-3xl font-bold text-slate-950 tabular-nums'

  return (
    <Card className={cardClass}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
            <div className={`mt-2 ${valueTextClass}`}>
              {countTarget !== undefined && countFormat ? (
                <CountUp value={countTarget} format={countFormat} />
              ) : (
                value
              )}
            </div>
          </div>
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  )
}

function SnapshotCard({ title, amount, count, tone = 'neutral' }) {
  return (
    <Card className={cardClass}>
      <CardContent className="p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
        <div className={`mt-2 text-2xl font-bold tabular-nums ${tone === 'danger' ? 'text-red-600' : 'text-slate-950'}`}>
          <CountUp value={Number(amount) || 0} format={formatMoneyFromNumber} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          <CountUp value={Number(count) || 0} format={(n) => `${formatIntegerFromNumber(n)} record(s)`} />
        </p>
      </CardContent>
    </Card>
  )
}

function AttentionCard({ card }) {
  const isDanger = card.tone === 'danger'

  return (
    <Card className={cardClass}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h3 className="text-lg font-medium text-slate-950">{card.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{card.description}</p>
          </div>
          <StatusBadge tone={isDanger ? 'danger' : 'primary'}>{card.count}</StatusBadge>
        </div>
        {card.amount ? (
          <div className="mt-4 text-2xl font-bold tabular-nums text-slate-950">
            <CountUp value={Number(card.amount) || 0} format={formatMoneyFromNumber} />
          </div>
        ) : null}
        {card.target_hash ? (
          <Button type="button" variant="outline" size="sm" className="mt-6 transition-all" onClick={() => navigateTo(card.target_hash)}>
            Open queue
          </Button>
        ) : null}
      </CardContent>
    </Card>
  )
}

function QueueBadges({ buckets }) {
  const items = [
    buckets?.due_today?.count ? `Today ${buckets.due_today.count}` : null,
    buckets?.due_next_7?.count ? `Next 7d ${buckets.due_next_7.count}` : null,
    buckets?.overdue_1_30?.count ? `OD 1-30 ${buckets.overdue_1_30.count}` : null,
    buckets?.overdue_31_60?.count ? `OD 31-60 ${buckets.overdue_31_60.count}` : null,
    buckets?.overdue_60_plus?.count ? `OD 60+ ${buckets.overdue_60_plus.count}` : null
  ].filter(Boolean)

  if (!items.length) return null

  return (
    <div className="flex flex-wrap gap-6">
      {items.map((label) => (
        <StatusBadge key={label} tone="neutral">{label}</StatusBadge>
      ))}
    </div>
  )
}

function EmptyState({ children, tone = 'neutral' }) {
  return (
    <div className={`rounded-xl p-6 text-center text-sm ${tone === 'success' ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-muted-foreground'}`}>
      {children}
    </div>
  )
}

function DashboardSearchBox({
  value,
  onChange,
  onSubmit,
  onClear,
  suggestions,
  onSuggestionSelect,
  loading,
  error
}) {
  return (
    <div className="w-full max-w-2xl lg:w-[32rem] xl:w-[36rem]">
      <form onSubmit={onSubmit}>
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 shadow-sm transition-colors focus-within:border-[#A8C5A0] focus-within:ring-2 focus-within:ring-[#A8C5A0]/30">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <Input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Search WO, PO, GRN or company..."
            className="h-10 min-w-0 flex-1 border-0 bg-transparent px-0 text-[0.95rem] shadow-none focus-visible:ring-0"
          />
          {value ? (
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
          <Button
            type="submit"
            disabled={loading || value.trim().length < 3}
            className="h-9 shrink-0 rounded-lg px-4 text-sm"
            style={value.trim().length >= 3 && !loading ? { background: '#A8C5A0', color: '#1A1C1E' } : undefined}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
          </Button>
        </div>
      </form>

      {suggestions?.length ? (
        <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
            Open document suggestions
          </div>
          <div className="divide-y divide-slate-100">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                type="button"
                onClick={() => onSuggestionSelect(suggestion)}
                className="flex w-full items-start justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {suggestion.document_number}
                    <span className="ml-2 text-xs font-medium text-slate-500">{suggestion.document_type}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{suggestion.party_name}</p>
                  {suggestion.description ? <p className="mt-1 text-xs text-slate-500">{suggestion.description}</p> : null}
                </div>
                {suggestion.status ? <StatusBadge tone="neutral">{suggestion.status}</StatusBadge> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {error ? <p className="mt-2 text-sm font-medium text-red-600">{error}</p> : null}
    </div>
  )
}

function DashboardSearchResultsDialog({ open, onOpenChange, onTraceOpen, result }) {
  const groups = result?.groups || []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-6xl overflow-hidden p-0">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-2xl font-semibold text-slate-950">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-700">
                <FileSearch className="h-5 w-5" />
              </span>
              ERP search results
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500">
              Showing all related ERP records found for <span className="font-semibold text-slate-800">{result?.query}</span>.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="max-h-[calc(88vh-116px)] overflow-y-auto px-6 py-6">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {groups.map((group) => (
              <Card key={group.key} className="rounded-xl border border-slate-200 bg-white p-0 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{group.title}</p>
                      <h3 className="mt-1 text-lg font-semibold text-slate-950">{group.items.length} found</h3>
                    </div>
                    <StatusBadge tone="neutral">{group.items.length}</StatusBadge>
                  </div>

                  <div className="mt-4 space-y-3">
                    {group.items.map((item) => (
                      <div key={`${group.key}-${item.id || item.document_number}`} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="font-semibold text-slate-950">{item.title || item.document_number}</p>
                            {item.party ? <p className="mt-1 text-sm text-slate-600">{item.party}</p> : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {item.status ? <StatusBadge tone={String(item.status).toLowerCase().includes('cancel') ? 'danger' : 'neutral'}>{item.status}</StatusBadge> : null}
                            {item.trace_query ? (
                              <Button type="button" size="sm" variant="outline" onClick={() => onTraceOpen(item.trace_query)}>
                                Trace
                              </Button>
                            ) : null}
                            {item.target_hash ? (
                              <Button type="button" size="sm" variant="outline" onClick={() => navigateTo(item.target_hash)}>
                                Open list
                              </Button>
                            ) : null}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                          {item.document_type ? <span>{item.document_type}</span> : null}
                          {item.date ? <span>{formatDate(item.date)}</span> : null}
                          {item.amount !== null && item.amount !== undefined ? <span>{formatMoney(item.amount)}</span> : null}
                        </div>
                        {item.description ? <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p> : null}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MoneyQueueCard({ title, description, entries, buckets, emptyText, actionLabel, onAction }) {
  return (
    <Card className={cardClass}>
      <CardContent className="space-y-6 p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <h3 className="text-lg font-medium text-slate-950">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {actionLabel ? <Button type="button" variant="outline" size="sm" className="transition-all" onClick={onAction}>{actionLabel}</Button> : null}
        </div>
        <QueueBadges buckets={buckets} />
        <div className="divide-y divide-gray-100">
          {entries?.length ? entries.map((entry) => (
            <div key={`${entry.entry_type}-${entry.id}`} className="py-4 first:pt-0 last:pb-0 transition-all hover:bg-gray-50">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-950">{entry.party_name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {entry.document_number}
                    {entry.external_number && entry.external_number !== entry.document_number ? ` | Ref ${entry.external_number}` : ''}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-slate-950">{formatMoney(entry.amount)}</p>
                  <p className={`mt-1 text-sm ${entry.days_overdue > 0 ? 'text-red-600' : 'text-muted-foreground'}`}>
                    {getDueLabel(entry)}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
                  <StatusBadge tone="neutral">{entry.document_type}</StatusBadge>
                  <span>Due {formatDate(entry.due_date)}</span>
                  <span>Source: {entry.payment_term_source}</span>
                </div>
                {entry.target_hash ? (
                  <Button type="button" variant="outline" size="sm" className="transition-all" onClick={() => navigateTo(entry.target_hash)}>
                    Open
                  </Button>
                ) : null}
              </div>
            </div>
          )) : (
            <EmptyState>{emptyText}</EmptyState>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function ProductionQueueCard({ title, description, rows, emptyText, renderMeta, actionLabel, onAction }) {
  return (
    <Card className={cardClass}>
      <CardContent className="space-y-6 p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <h3 className="text-lg font-medium text-slate-950">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {actionLabel ? <Button type="button" variant="outline" size="sm" className="transition-all" onClick={onAction}>{actionLabel}</Button> : null}
        </div>
        <div className="divide-y divide-gray-100">
          {rows?.length ? rows.map((row) => (
            <div key={`${title}-${row.id}`} className="py-4 first:pt-0 last:pb-0 transition-all hover:bg-gray-50">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-950">{row.wo_number || row.machine_name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{renderMeta(row)}</p>
                </div>
                {'status' in row || 'work_status' in row ? (
                  <StatusBadge tone={row.status === 'Completed' || row.work_status === 'Production Completed' ? 'success' : 'primary'}>
                    {row.work_status || row.status}
                  </StatusBadge>
                ) : null}
              </div>
              {row.target_hash ? (
                <Button type="button" variant="outline" size="sm" className="mt-4 transition-all" onClick={() => navigateTo(row.target_hash)}>
                  Open
                </Button>
              ) : null}
            </div>
          )) : (
            <EmptyState>{emptyText}</EmptyState>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function MachineAlertCard({ title, rows, emptyText }) {
  return (
    <Card className={cardClass}>
      <CardContent className="space-y-6 p-6">
        <h3 className="text-lg font-medium text-slate-950">{title}</h3>
        <div className="divide-y divide-gray-100">
          {rows?.length ? rows.map((row) => (
            <div key={`${title}-${row.id}`} className="py-4 first:pt-0 last:pb-0 transition-all hover:bg-gray-50">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="text-sm font-medium text-slate-950">{row.machine_name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{row.machine_code || 'No machine code'} | Due {formatDate(row.due_date)}</p>
                </div>
                <StatusBadge tone={row.days_overdue > 0 ? 'danger' : 'primary'}>
                  {row.days_overdue > 0 ? `${row.days_overdue} day(s) overdue` : `Due in ${row.days_until_due} day(s)`}
                </StatusBadge>
              </div>
              {row.target_hash ? (
                <Button type="button" variant="outline" size="sm" className="mt-4 transition-all" onClick={() => navigateTo(row.target_hash)}>
                  Open
                </Button>
              ) : null}
            </div>
          )) : (
            <EmptyState>{emptyText}</EmptyState>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function ExceptionQueueCard({ title, description, entries, emptyText }) {
  return (
    <Card className={cardClass}>
      <CardContent className="space-y-6 p-6">
        <div>
          <h3 className="text-lg font-medium text-slate-950">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="divide-y divide-gray-100">
          {entries?.length ? entries.map((entry) => (
            <div key={`${title}-${entry.id}`} className="py-4 first:pt-0 last:pb-0 transition-all hover:bg-gray-50">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-950">{entry.party_name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{entry.document_number}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-slate-950">{formatMoney(entry.amount)}</p>
                  <p className="mt-1 text-sm text-red-600">Due date unresolved</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
                  <StatusBadge tone="danger">{entry.document_type}</StatusBadge>
                  <span>Fallback stopped at {entry.payment_term_source}</span>
                </div>
                {entry.target_hash ? (
                  <Button type="button" variant="outline" size="sm" className="transition-all" onClick={() => navigateTo(entry.target_hash)}>
                    Open
                  </Button>
                ) : null}
              </div>
            </div>
          )) : (
            <EmptyState>{emptyText}</EmptyState>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-muted ${className}`} />
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <SkeletonBlock className="h-10 w-72" />
        <SkeletonBlock className="h-4 w-64" />
      </div>
      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <SkeletonBlock className="h-7 w-52" />
          <SkeletonBlock className="h-4 w-80" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="space-y-3 rounded-xl bg-muted/40 p-6">
                <SkeletonBlock className="h-4 w-28" />
                <SkeletonBlock className="h-7 w-32" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <Card key={item} className="rounded-xl border-0 bg-white p-0 shadow-sm">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-start justify-between">
                <SkeletonBlock className="h-3 w-24" />
                <SkeletonBlock className="h-10 w-10" />
              </div>
              <SkeletonBlock className="h-9 w-28" />
              <SkeletonBlock className="h-4 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <SkeletonBlock className="h-6 w-40" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Card key={item} className="rounded-xl border-0 bg-white p-0 shadow-sm">
                <CardContent className="space-y-4 p-6">
                  <SkeletonBlock className="h-5 w-3/4" />
                  <SkeletonBlock className="h-4 w-full" />
                  <SkeletonBlock className="h-7 w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 }
}

function StaggerGrid({ children, className }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        visible: { transition: { staggerChildren: 0.06 } }
      }}
    >
      {children}
    </motion.div>
  )
}

function StaggerItem({ children }) {
  return (
    <motion.div
      variants={fadeUp}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

export default function Dashboard() {
  const { user, authHeaders } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showSkeleton, setShowSkeleton] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searchSuggestions, setSearchSuggestions] = useState([])
  const [searchResult, setSearchResult] = useState(null)
  const [searchDialogOpen, setSearchDialogOpen] = useState(false)
  const [woTraceOpen, setWoTraceOpen] = useState(false)
  const [woTraceData, setWoTraceData] = useState(null)
  const [activeDept, setActiveDept] = useState('All')
  const skeletonStartRef = useRef(Date.now())

  const fetchDashboard = useCallback(async (dept) => {
    setLoading(true)
    setError('')
    skeletonStartRef.current = Date.now()
    setShowSkeleton(true)
    const deptParam = (dept && dept !== 'All') ? `?department=${encodeURIComponent(dept)}` : ''
    try {
      const response = await fetch(buildAuthenticatedApiUrl(DASHBOARD_API + deptParam), {
        cache: 'no-store',
        headers: authHeaders
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to load dashboard overview')
      }

      setDashboard(data.data)
    } catch (fetchError) {
      console.error('Error loading dashboard:', fetchError)
      setError(fetchError.message || 'Failed to load dashboard overview')
    } finally {
      setLoading(false)
      const elapsed = Date.now() - skeletonStartRef.current
      const remaining = Math.max(0, MIN_SKELETON_MS - elapsed)
      if (remaining > 0) {
        setTimeout(() => setShowSkeleton(false), remaining)
      } else {
        setShowSkeleton(false)
      }
    }
  }, [authHeaders])

  useEffect(() => {
    if (user?.company_id) {
      fetchDashboard(activeDept)
    }
  }, [fetchDashboard, user?.company_id, activeDept])

  const openTraceByQuery = useCallback(async (query) => {
    const normalizedQuery = String(query || '').trim().toUpperCase()
    const response = await fetch(
      buildAuthenticatedApiUrl(`${DASHBOARD_TRACE_API}?q=${encodeURIComponent(normalizedQuery)}`),
      {
        cache: 'no-store',
        headers: authHeaders
      }
    )
    const raw = await response.text()
    let data

    try {
      data = raw ? JSON.parse(raw) : {}
    } catch (_parseErr) {
      throw new Error(
        response.ok
          ? 'Lifecycle trace returned an invalid response.'
          : `Trace failed (HTTP ${response.status}).`
      )
    }

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Document lifecycle not found.')
    }

    setSearchResult(null)
    setSearchDialogOpen(false)
    setSearchSuggestions([])
    setWoTraceData(data.data)
    setWoTraceOpen(true)
    return data.data
  }, [authHeaders])

  useEffect(() => {
    const normalizedQuery = searchQuery.trim()

    if (normalizedQuery.length < 2 || searchLoading || searchDialogOpen || woTraceOpen) {
      setSearchSuggestions([])
      return
    }

    let active = true
    const timeoutId = setTimeout(async () => {
      try {
        const response = await fetch(
          buildAuthenticatedApiUrl(`${DASHBOARD_SEARCH_SUGGESTIONS_API}?q=${encodeURIComponent(normalizedQuery)}`),
          {
            cache: 'no-store',
            headers: authHeaders
          }
        )
        const raw = await response.text()
        const data = raw ? JSON.parse(raw) : {}

        if (!active) return
        if (!response.ok || !data.success) {
          setSearchSuggestions([])
          return
        }

        setSearchSuggestions(data.data?.items || [])
      } catch (_suggestionError) {
        if (active) {
          setSearchSuggestions([])
        }
      }
    }, 220)

    return () => {
      active = false
      clearTimeout(timeoutId)
    }
  }, [authHeaders, searchDialogOpen, searchLoading, searchQuery, woTraceOpen])

  const handleSearchQueryChange = useCallback((value) => {
    setSearchQuery(value)
    setSearchError('')
    if (!value.trim()) {
      setSearchSuggestions([])
      setSearchResult(null)
      setSearchDialogOpen(false)
    }
  }, [])

  const handleSuggestionSelect = useCallback(async (suggestion) => {
    const traceQuery = suggestion?.trace_query || suggestion?.document_number
    if (!traceQuery) return

    setSearchQuery(suggestion.document_number || traceQuery)
    setSearchSuggestions([])
    setSearchLoading(true)
    setSearchError('')

    try {
      await openTraceByQuery(traceQuery)
    } catch (traceError) {
      console.error('Dashboard suggestion trace failed:', traceError)
      setSearchError(traceError.message || 'Could not load lifecycle trace.')
    } finally {
      setSearchLoading(false)
    }
  }, [openTraceByQuery])

  const handleDashboardSearch = useCallback(async (event) => {
    event.preventDefault()
    const normalizedQuery = searchQuery.trim()

    if (normalizedQuery.length < 3) {
      setSearchError('Type at least 3 characters - try WO-2024-001, PO-100, GRN-200, or a company name.')
      return
    }

    setSearchLoading(true)
    setSearchError('')
    setSearchSuggestions([])

    try {
      const response = await fetch(buildAuthenticatedApiUrl(`${DASHBOARD_SEARCH_API}?q=${encodeURIComponent(normalizedQuery)}`), {
        cache: 'no-store',
        headers: authHeaders
      })
      const raw = await response.text()
      let data
      try {
        data = raw ? JSON.parse(raw) : {}
      } catch (_parseErr) {
        throw new Error(
          response.ok
            ? 'Search backend returned an invalid response.'
            : `Search failed (HTTP ${response.status}).`
        )
      }

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Search failed')
      }

      if (!data.data?.found) {
        setSearchResult(null)
        setSearchDialogOpen(false)
        setSearchError('Nothing found.')
        return
      }

      if (data.data?.exact_match?.trace_query) {
        await openTraceByQuery(data.data.exact_match.trace_query)
        return
      }

      setSearchResult(data.data)
      setSearchDialogOpen(true)
    } catch (searchErr) {
      console.error('Dashboard search failed:', searchErr)
      setSearchError(searchErr.message || 'Search failed.')
    } finally {
      setSearchLoading(false)
    }
  }, [authHeaders, openTraceByQuery, searchQuery])

  const clearDashboardSearch = useCallback(() => {
    setSearchQuery('')
    setSearchError('')
    setSearchSuggestions([])
    setSearchResult(null)
    setSearchDialogOpen(false)
    setWoTraceOpen(false)
    setWoTraceData(null)
  }, [])

  const greetingName = user?.full_name || user?.username || 'there'
  const firstName = useMemo(() => greetingName.split(' ')[0], [greetingName])
  const greeting = useMemo(() => getGreeting(), [])
  const isAllView = activeDept === 'All'

  if ((loading && !dashboard) || showSkeleton) {
    return <DashboardSkeleton />
  }

  const summary = dashboard?.summary || {}
  const attentionCards = dashboard?.attention_cards || []
  const receivables = dashboard?.receivables || {}
  const payables = dashboard?.payables || {}
  const production = dashboard?.production || {}
  const maintenance = dashboard?.maintenance || {}
  const unresolvedReceivableCount = receivables?.buckets?.unresolved?.count || 0
  const unresolvedPayableCount = payables?.buckets?.unresolved?.count || 0
  const receivableOverdueAmount = (receivables?.buckets?.overdue_1_30?.amount || 0) + (receivables?.buckets?.overdue_31_60?.amount || 0) + (receivables?.buckets?.overdue_60_plus?.amount || 0)
  const payableOverdueAmount = (payables?.buckets?.overdue_1_30?.amount || 0) + (payables?.buckets?.overdue_31_60?.amount || 0) + (payables?.buckets?.overdue_60_plus?.amount || 0)
  const receivableOverdueCount = (receivables?.buckets?.overdue_1_30?.count || 0) + (receivables?.buckets?.overdue_31_60?.count || 0) + (receivables?.buckets?.overdue_60_plus?.count || 0)
  const payableOverdueCount = (payables?.buckets?.overdue_1_30?.count || 0) + (payables?.buckets?.overdue_31_60?.count || 0) + (payables?.buckets?.overdue_60_plus?.count || 0)

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">
          {greeting}, <span className="text-primary">{firstName}</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground md:text-base">
          Here&apos;s what needs attention today.
        </p>
      </motion.div>

      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm font-medium text-blue-600">
                <Activity className="h-4 w-4" />
                Operations board
              </div>
              <h2 className="mt-4 text-2xl font-semibold text-slate-950">Dashboard</h2>
              <span className="mt-2 block h-[3px] w-8 rounded-full bg-primary/70" aria-hidden="true" />
              <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                {isAllView
                  ? `Welcome back, ${greetingName}. Track cash movement, production risk, due work, and machine alerts without digging through modules.`
                  : `You are viewing the ${activeDept} lens. This section is tuned to show only the queues, metrics, and charts that matter for ${activeDept.toLowerCase()} decisions.`}
              </p>
            </div>
            <div className="flex w-full flex-col items-start gap-4 lg:w-auto lg:items-end">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge tone="neutral">Updated {formatDateTime(dashboard?.generated_at)}</StatusBadge>
                <Button type="button" variant="outline" className="transition-all" onClick={() => fetchDashboard(activeDept)} disabled={loading}>
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
              {dashboard?.departments && (
                <div className="w-full lg:w-72">
                  <label htmlFor="dashboard-department" className="mb-2 block text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                    Section
                  </label>
                  <select
                    id="dashboard-department"
                    value={activeDept}
                    onChange={(event) => setActiveDept(event.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm outline-none transition-all focus:border-[#A8C5A0] focus:ring-2 focus:ring-[#A8C5A0]/30"
                  >
                    {dashboard.departments.map((dept) => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
              )}
              <DashboardSearchBox
                value={searchQuery}
                onChange={handleSearchQueryChange}
                onSubmit={handleDashboardSearch}
                onClear={clearDashboardSearch}
                suggestions={searchSuggestions}
                onSuggestionSelect={handleSuggestionSelect}
                loading={searchLoading}
                error={searchError}
              />
            </div>
          </div>

          {isAllView ? (
            <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <StaggerItem>
                <div className="rounded-xl bg-gray-50 p-6 transition-all duration-150 ease-out hover:-translate-y-1 hover:shadow-md">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Receivable risk</p>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-red-600">
                    <CountUp value={Number(receivableOverdueAmount) || 0} format={formatMoneyFromNumber} />
                  </div>
                </div>
              </StaggerItem>
              <StaggerItem>
                <div className="rounded-xl bg-gray-50 p-6 transition-all duration-150 ease-out hover:-translate-y-1 hover:shadow-md">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Payable risk</p>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-red-600">
                    <CountUp value={Number(payableOverdueAmount) || 0} format={formatMoneyFromNumber} />
                  </div>
                </div>
              </StaggerItem>
              <StaggerItem>
                <div className="rounded-xl bg-gray-50 p-6 transition-all duration-150 ease-out hover:-translate-y-1 hover:shadow-md">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Production delay</p>
                  <div className="mt-2 text-3xl font-bold tabular-nums text-slate-950">
                    <CountUp value={Number(production.delayed_schedule_count) || 0} format={formatIntegerFromNumber} />
                  </div>
                </div>
              </StaggerItem>
            </StaggerGrid>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">
              Section mode is active. The board below is now filtered to show only meaningful {activeDept.toLowerCase()} signals, action queues, and charts.
            </div>
          )}
        </CardContent>
      </Card>

      {error ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        >
          <Card className="rounded-xl border-0 bg-red-50 p-0 shadow-sm">
            <CardContent className="flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-6">
                <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600" />
                <div>
                  <p className="text-lg font-medium text-red-600">Dashboard could not be loaded fully.</p>
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              </div>
              <Button type="button" variant="outline" className="bg-white text-red-600 transition-all hover:bg-red-50" onClick={() => fetchDashboard(activeDept)}>
                Try again
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      ) : null}

      {isAllView ? (
        <>
      <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <StatCard
            title="Active work orders"
            countTarget={Number(summary.active_work_orders) || 0}
            countFormat={formatIntegerFromNumber}
            helper="Posted work orders not yet fully delivered."
            icon={ClipboardList}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title="Open receivables"
            countTarget={Number(summary.open_receivables_amount) || 0}
            countFormat={formatMoneyFromNumber}
            valueClass="text-2xl font-bold text-slate-950 tabular-nums"
            helper="Outstanding customer invoice value still to be collected."
            icon={ArrowDownRight}
            tone={receivableOverdueCount > 0 ? 'danger' : 'primary'}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title="Open payables"
            countTarget={Number(summary.open_payables_amount) || 0}
            countFormat={formatMoneyFromNumber}
            valueClass="text-2xl font-bold text-slate-950 tabular-nums"
            helper="Outstanding supplier, vendor, and machine-vendor dues."
            icon={ArrowUpRight}
            tone={payableOverdueCount > 0 ? 'danger' : 'primary'}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title="Yesterday completion"
            countTarget={Number(summary.yesterday_completion_rate) || 0}
            countFormat={formatPercentFromNumber}
            valueClass="text-2xl font-bold text-slate-950 tabular-nums"
            helper="Scheduled jobs completed yesterday."
            icon={Activity}
            tone="success"
          />
        </StaggerItem>
      </StaggerGrid>

      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <SectionTitle icon={AlertTriangle} title="Attention now" description="Critical queues that need review first." />
          {attentionCards.length ? (
            <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {attentionCards.map((card) => (
                <StaggerItem key={card.key}>
                  <AttentionCard card={card} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          ) : (
            <EmptyState tone="success">No critical alerts are active right now. The dashboard will surface cards automatically when something becomes due or risky.</EmptyState>
          )}
        </CardContent>
      </Card>

      {(unresolvedReceivableCount > 0 || unresolvedPayableCount > 0) ? (
        <Card className="rounded-xl border-0 bg-red-50 p-0 shadow-sm">
          <CardContent className="p-6 text-sm text-red-600">
            {unresolvedReceivableCount > 0 ? `${unresolvedReceivableCount} receivable due date(s)` : 'No receivable due-date gaps'}
            {unresolvedReceivableCount > 0 && unresolvedPayableCount > 0 ? ' and ' : ' '}
            {unresolvedPayableCount > 0 ? `${unresolvedPayableCount} payable due date(s)` : ''}
            {(unresolvedReceivableCount > 0 || unresolvedPayableCount > 0) ? ' could not be resolved from document and master terms, so those queues may be understated.' : ''}
          </CardContent>
        </Card>
      ) : null}

      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <SectionTitle icon={Wallet} title="Cash snapshot" description="High-level receivable and payable exposure." />
          <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            <StaggerItem>
              <SnapshotCard title="Receivable due today" amount={receivables?.buckets?.due_today?.amount || 0} count={receivables?.buckets?.due_today?.count || 0} />
            </StaggerItem>
            <StaggerItem>
              <SnapshotCard title="Receivable overdue" amount={receivableOverdueAmount} count={receivableOverdueCount} tone={receivableOverdueCount > 0 ? 'danger' : 'neutral'} />
            </StaggerItem>
            <StaggerItem>
              <SnapshotCard title="Payable due today" amount={payables?.buckets?.due_today?.amount || 0} count={payables?.buckets?.due_today?.count || 0} />
            </StaggerItem>
            <StaggerItem>
              <SnapshotCard title="Payable overdue" amount={payableOverdueAmount} count={payableOverdueCount} tone={payableOverdueCount > 0 ? 'danger' : 'neutral'} />
            </StaggerItem>
          </StaggerGrid>
        </CardContent>
      </Card>

      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <SectionTitle icon={Wallet} title="Money alerts" description="Near-term collections and older pending dues." />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <MoneyQueueCard title="Upcoming payments to receive" description="Collections due today or within the next 7 days." entries={receivables.upcoming} buckets={receivables.buckets} emptyText="No customer collections are due in the next 7 days." actionLabel="Open invoices" onAction={() => navigateTo('customer-invoices')} />
            <MoneyQueueCard title="Receivables pending 30+ days" description="Older collections that need follow-up." entries={receivables.overdue_30_plus} buckets={receivables.buckets} emptyText="No customer receivables are pending beyond 30 days." actionLabel="Open invoices" onAction={() => navigateTo('customer-invoices')} />
            <MoneyQueueCard title="Upcoming payments to give" description="Outgoing payments due today or within the next 7 days." entries={payables.upcoming} buckets={payables.buckets} emptyText="No outgoing payments are due in the next 7 days." />
            <MoneyQueueCard title="Payables pending 30+ days" description="Older supplier, vendor, and machine-vendor dues." entries={payables.overdue_30_plus} buckets={payables.buckets} emptyText="No outgoing payments are pending beyond 30 days." />
          </div>
        </CardContent>
      </Card>

      <Card className={sectionCardClass}>
        <CardContent className="space-y-6 p-6">
          <SectionTitle icon={CalendarClock} title="Production pulse" description="Execution status, delivery risk, and delayed work." />
          <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            <StaggerItem>
              <StatCard
                title="Yesterday scheduled"
                countTarget={Number(production?.yesterday?.scheduled_count) || 0}
                countFormat={formatIntegerFromNumber}
                helper={`Completed ${production?.yesterday?.completed_count || 0} job(s) | Planned qty ${production?.yesterday?.planned_qty || 0}`}
                icon={CalendarClock}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                title="Today scheduled"
                countTarget={Number(production.today_scheduled_count) || 0}
                countFormat={formatIntegerFromNumber}
                helper={`${production.jobs_not_started_today_count || 0} still in Scheduled status.`}
                icon={ClipboardList}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                title="Delayed schedules"
                countTarget={Number(production.delayed_schedule_count) || 0}
                countFormat={formatIntegerFromNumber}
                helper="Open schedules whose end time has already passed."
                icon={AlertTriangle}
                tone={(production.delayed_schedule_count || 0) > 0 ? 'danger' : 'primary'}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                title="Near delivery risk"
                countTarget={Number(production.near_delivery_risk_count) || 0}
                countFormat={formatIntegerFromNumber}
                helper="Work orders due in the next 7 days without completed production."
                icon={Activity}
                tone={(production.near_delivery_risk_count || 0) > 0 ? 'danger' : 'primary'}
              />
            </StaggerItem>
          </StaggerGrid>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <ProductionQueueCard title="Today's scheduled jobs" description="Immediate execution queue for today." rows={production.today_scheduled_jobs} emptyText="No jobs are scheduled for today." actionLabel="Open scheduler" onAction={() => navigateTo('production-scheduler')} renderMeta={(row) => `${row.customer_name || '-'} | ${row.process_name || '-'} | ${row.machine_name || '-'} | ${formatDateTime(row.scheduled_start)}`} />
            <ProductionQueueCard title="Delayed schedules" description="Schedules that should already have finished." rows={production.delayed_schedules} emptyText="No delayed schedules right now." actionLabel="Open scheduler" onAction={() => navigateTo('production-scheduler')} renderMeta={(row) => `${row.customer_name || '-'} | ${row.process_name || '-'} | Due by ${formatDateTime(row.scheduled_end)}`} />
            <ProductionQueueCard title="Near delivery work orders" description="Delivery dates are close but production is still not ready." rows={production.near_delivery_work_orders} emptyText="No work orders are currently at delivery risk." actionLabel="Open work orders" onAction={() => navigateTo('workorders')} renderMeta={(row) => `${row.customer_name || '-'} | Delivery ${formatDate(row.delivery_date)} | Ordered ${row.ordered_qty || 0} | Delivered ${row.delivered_qty || 0}`} />
          </div>
        </CardContent>
      </Card>

      {maintenance.has_any_alerts ? (
        <Card className={sectionCardClass}>
          <CardContent className="space-y-6 p-6">
            <SectionTitle icon={Wrench} title="Machine alerts" description="AMC and calibration items that need attention." />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {maintenance.amc_overdue?.length ? <MachineAlertCard title="AMC overdue" rows={maintenance.amc_overdue} emptyText="No overdue AMC items." /> : null}
              {maintenance.amc_upcoming?.length ? <MachineAlertCard title="AMC due in 30 days" rows={maintenance.amc_upcoming} emptyText="No upcoming AMC items." /> : null}
              {maintenance.calibration_overdue?.length ? <MachineAlertCard title="Calibration overdue" rows={maintenance.calibration_overdue} emptyText="No overdue calibration items." /> : null}
              {maintenance.calibration_upcoming?.length ? <MachineAlertCard title="Calibration due in 30 days" rows={maintenance.calibration_upcoming} emptyText="No upcoming calibration items." /> : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {dashboard?.dept_insight && (
        <Card className={sectionCardClass}>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{dashboard.dept_insight.heading}</h3>
              <span className="text-xs font-semibold rounded-full px-3 py-1 bg-slate-100 text-slate-500">{activeDept}</span>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {dashboard.dept_insight.kpis.map((k,i) => (
                <div key={i} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <p className="text-lg font-black text-slate-900">{k.value}</p>
                  <p className="text-[10px] font-semibold text-slate-500 mt-0.5 uppercase tracking-wide">{k.label}</p>
                </div>
              ))}
            </div>
            {dashboard.dept_insight.rows?.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <p className="px-4 py-2 text-xs font-bold text-slate-500 uppercase tracking-wide bg-slate-50 border-b border-slate-200">{dashboard.dept_insight.table_title}</p>
                <table className="w-full text-xs">
                  <thead><tr className="bg-slate-900 text-white">
                    {dashboard.dept_insight.headers.map(h => <th key={h} className="px-3 py-2 text-left font-semibold whitespace-nowrap">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {dashboard.dept_insight.rows.map((row,i) => (
                      <tr key={i} className={i%2===0?'bg-white':'bg-slate-50'}>
                        {Object.values(row).map((v,j) => <td key={j} className="px-3 py-2 text-slate-700 whitespace-nowrap">{v}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {(unresolvedReceivableCount > 0 || unresolvedPayableCount > 0) ? (
        <Card className={sectionCardClass}>
          <CardContent className="space-y-6 p-6">
            <SectionTitle icon={AlertTriangle} title="Exceptions" description="Records with missing terms or unresolved due dates." />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <ExceptionQueueCard title="Receivables with unresolved due dates" description="These invoices could not resolve a due date from invoice, work order, or customer master data." entries={receivables.unresolved} emptyText="No receivable due-date exceptions." />
              <ExceptionQueueCard title="Payables with unresolved due dates" description="These payables need missing due date or credit-term data in the source documents or master." entries={payables.unresolved} emptyText="No payable due-date exceptions." />
            </div>
          </CardContent>
        </Card>
      ) : null}
        </>
      ) : (
        <DepartmentInsightPanel
          dept={activeDept}
          insight={dashboard?.dept_insight}
          attentionCards={attentionCards}
        />
      )}

      <DashboardSearchResultsDialog
        open={searchDialogOpen}
        onOpenChange={setSearchDialogOpen}
        onTraceOpen={openTraceByQuery}
        result={searchResult}
      />

      <WoTraceModal
        open={woTraceOpen}
        onClose={() => { setWoTraceOpen(false); setWoTraceData(null) }}
        data={woTraceData}
      />
    </div>
  )
}
