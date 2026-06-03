'use client'

import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ClipboardList,
  Factory,
  FileText,
  Package,
  ShieldCheck,
  Truck,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react'

const STATUS_CONFIG = {
  done: {
    color: 'text-green-600',
    bg: 'bg-green-50',
    border: 'border-green-200',
    icon: CheckCircle2,
    label: 'Done',
  },
  in_progress: {
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    icon: Factory,
    label: 'In Progress',
  },
  pending: {
    color: 'text-slate-500',
    bg: 'bg-slate-50',
    border: 'border-slate-200',
    icon: Circle,
    label: 'Pending',
  },
  issue: {
    color: 'text-red-600',
    bg: 'bg-red-50',
    border: 'border-red-200',
    icon: FileText,
    label: 'Issue',
  },
}

const PHASE_ICONS = {
  order: ClipboardList,
  bom: Package,
  production: Factory,
  qc: ShieldCheck,
  vendor: Wrench,
  invoice: FileText,
  dispatch: Truck,
  receipt: Package,
  availability: Warehouse,
}

function formatDateTime(value) {
  if (!value || value === '-') return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending
  const Icon = config.icon

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.color} ${config.bg} ${config.border}`}>
      <Icon size={11} />
      {config.label}
    </span>
  )
}

function KeyValueGrid({ fields }) {
  if (!fields?.length) {
    return <p className="text-sm text-slate-400">No detail available.</p>
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {fields.map((entry) => (
        <div key={`${entry.label}-${entry.value}`}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{entry.label}</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-800">{entry.value || '-'}</p>
        </div>
      ))}
    </div>
  )
}

function TableDetail({ data }) {
  if (!data.rows?.length) {
    return <p className="text-sm text-slate-400">{data.emptyMessage || 'No records available.'}</p>
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-100">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-900 text-white">
            {data.columns.map((column) => (
              <th key={column} className="whitespace-nowrap px-3 py-2 text-left font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, index) => (
            <tr key={`${index}-${Object.values(row).join('-')}`} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
              {data.columns.map((column) => (
                <td key={column} className="whitespace-nowrap px-3 py-2 text-slate-700">
                  {row[column] ?? '-'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ListDetail({ data }) {
  if (!data.items?.length) {
    return <p className="text-sm text-slate-400">{data.emptyMessage || 'No updates available.'}</p>
  }

  return (
    <div className="space-y-3">
      {data.items.map((item, index) => (
        <div key={`${item.title}-${index}`} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-bold text-slate-800">{item.title}</p>
              {item.body ? <p className="mt-1 text-xs text-slate-500">{item.body}</p> : null}
            </div>
            <div className="shrink-0 text-right">
              {item.tone ? <StatusBadge status={item.tone} /> : null}
              {item.meta ? <p className="mt-1 text-[10px] text-slate-400">{item.meta}</p> : null}
            </div>
          </div>
          {item.fields?.length ? (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {item.fields.map((field) => (
                <div key={`${item.title}-${field.label}`}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{field.label}</p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-700">{field.value || '-'}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function NoteDetail({ data }) {
  const toneClass = data.tone === 'success'
    ? 'border-green-100 bg-green-50 text-green-700'
    : data.tone === 'danger'
      ? 'border-red-100 bg-red-50 text-red-700'
      : 'border-slate-100 bg-slate-50 text-slate-600'

  return (
    <div className={`rounded-xl border p-4 text-sm ${toneClass}`}>
      {data.message}
    </div>
  )
}

function PhaseDetail({ data }) {
  if (!data) {
    return <p className="text-sm text-slate-400">No detail available.</p>
  }

  if (data.type === 'grid') return <KeyValueGrid fields={data.fields} />
  if (data.type === 'table') return <TableDetail data={data} />
  if (data.type === 'list') return <ListDetail data={data} />
  if (data.type === 'note') return <NoteDetail data={data} />

  return <p className="text-sm text-slate-400">No detail available.</p>
}

function PhaseNode({ phase, isLast }) {
  const [open, setOpen] = useState(phase.status === 'in_progress' || phase.status === 'issue')
  const config = STATUS_CONFIG[phase.status] || STATUS_CONFIG.pending
  const PhaseIcon = PHASE_ICONS[phase.key] || ClipboardList

  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${config.border} ${config.bg}`}>
          <PhaseIcon size={16} className={config.color} />
        </div>
        {!isLast ? <div className="mt-1 w-0.5 flex-1 bg-slate-200" /> : null}
      </div>

      <div className={`mb-4 flex-1 overflow-hidden rounded-xl border bg-white shadow-sm ${config.border}`}>
        <button
          type="button"
          onClick={() => setOpen((previous) => !previous)}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50"
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-800">{phase.label}</span>
            <StatusBadge status={phase.status} />
          </div>
          {open ? <ChevronDown size={15} className="shrink-0 text-slate-400" /> : <ChevronRight size={15} className="shrink-0 text-slate-400" />}
        </button>

        {open ? (
          <div className={`border-t px-4 py-4 ${config.border}`}>
            <PhaseDetail data={phase.data} />
          </div>
        ) : null}
      </div>
    </div>
  )
}

function StatusLog({ entries }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        className="flex w-full items-center justify-between px-4 py-3 transition-colors hover:bg-slate-50"
      >
        <span className="text-sm font-bold text-slate-800">Audit Trail - {entries.length} events</span>
        {open ? <ChevronDown size={15} className="text-slate-400" /> : <ChevronRight size={15} className="text-slate-400" />}
      </button>

      {open ? (
        <div className="space-y-3 border-t border-slate-100 px-4 py-4">
          {entries.map((entry, index) => (
            <div key={`${entry.event}-${index}`} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-400" />
                {index < entries.length - 1 ? <div className="mt-1 min-h-[16px] w-0.5 flex-1 bg-slate-200" /> : null}
              </div>
              <div className="pb-2">
                <p className="text-xs font-bold text-slate-700">{entry.event}</p>
                <p className="text-xs text-slate-500">{entry.detail}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {formatDateTime(entry.date)} · {entry.by}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default function WoTraceModal({ open, onClose, data }) {
  if (!open || !data) return null

  const overallStatus = data.phases?.find((phase) => phase.status === 'issue')
    ? 'issue'
    : data.phases?.find((phase) => phase.status === 'in_progress')
      ? 'in_progress'
      : data.phases?.every((phase) => phase.status === 'done')
        ? 'done'
        : 'pending'

  const config = STATUS_CONFIG[overallStatus] || STATUS_CONFIG.pending

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="my-6 flex w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{data.trace_label || 'Lifecycle Trace'}</p>
            <h2 className="mt-0.5 text-xl font-black text-slate-900">{data.reference_number || '-'}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={overallStatus} />
              {data.subtitle_primary ? <span className="text-xs text-slate-500">{data.subtitle_primary}</span> : null}
              {data.subtitle_secondary ? <span className="text-xs text-slate-500">· {data.subtitle_secondary}</span> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        <div className={`border-b px-6 py-4 ${config.border} ${config.bg}`}>
          <KeyValueGrid fields={data.summary_fields || []} />
        </div>

        <div className="space-y-0 px-6 py-6">
          <p className="mb-4 text-xs font-black uppercase tracking-widest text-slate-400">Lifecycle Phases</p>
          {(data.phases || []).map((phase, index) => (
            <PhaseNode
              key={`${phase.key}-${phase.label}`}
              phase={phase}
              isLast={index === data.phases.length - 1}
            />
          ))}
        </div>

        <div className="px-6 pb-6">
          <p className="mb-3 text-xs font-black uppercase tracking-widest text-slate-400">Audit Trail</p>
          <StatusLog entries={data.status_log || []} />
        </div>
      </div>
    </div>
  )
}
