'use client'

import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function DocumentPageHeader({
  onBack,
  title,
  subtitle,
  badge = null,
  kicker = null,
  kickerIcon: KickerIcon = null,
  metrics = [],
  actions = null,
  className = ''
}) {
  return (
    <div className={`rounded-xl bg-white p-6 shadow-sm ${className}`.trim()}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            {onBack ? (
              <Button onClick={onBack} className="bg-slate-900 text-white transition-all hover:bg-slate-800">
                <ArrowLeft size={16} className="mr-2" /> Back
              </Button>
            ) : null}
            {kicker ? (
              <div className="erp-document-kicker">
                {KickerIcon ? <KickerIcon size={14} /> : null}
                <span>{kicker}</span>
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold leading-none text-slate-950">{title}</h1>
            {badge}
          </div>
          {subtitle ? <p className="mt-1 max-w-3xl text-sm leading-5 text-muted-foreground">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2 xl:pt-1">{actions}</div> : null}
      </div>

      {metrics.length > 0 ? (
        <div className={`erp-document-metric-strip mt-3 grid rounded-lg ${metrics.length >= 4 ? 'md:grid-cols-4' : metrics.length === 3 ? 'md:grid-cols-3' : metrics.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-1'}`}>
          {metrics.map((metric, index) => (
            <div
              key={`${metric.label}-${index}`}
              className={`${index > 0 ? 'border-t border-slate-200 md:border-l md:border-t-0' : ''} px-4 py-2.5`}
            >
              <div className="text-[11px] font-semibold uppercase text-slate-500">{metric.label}</div>
              <div className={`mt-1 text-sm font-bold ${metric.valueClassName || 'text-slate-950'}`}>{metric.value}</div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
