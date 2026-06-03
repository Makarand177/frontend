'use client'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Activity,
  AlertTriangle,
  ClipboardList,
  Factory,
  Package,
  Truck,
  Users,
  Wallet,
  Wrench
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const META = {
  Production: { icon: Factory, color: '#15803d', bg: '#f0fdf4' },
  Quality: { icon: AlertTriangle, color: '#b45309', bg: '#fffbeb' },
  Accounts: { icon: Wallet, color: '#1d4ed8', bg: '#eff6ff' },
  HR: { icon: Users, color: '#7c3aed', bg: '#f5f3ff' },
  Stores: { icon: ClipboardList, color: '#0f766e', bg: '#ecfeff' },
  Maintenance: { icon: Wrench, color: '#ea580c', bg: '#fff7ed' },
  Supplier: { icon: Truck, color: '#6d28d9', bg: '#f5f3ff' },
  Vendor: { icon: Package, color: '#dc2626', bg: '#fef2f2' },
}

const PIE_COLORS = ['#15803d', '#0f766e', '#1d4ed8', '#6d28d9', '#ea580c', '#dc2626']

function InsightMetricCard({ metric, color, bg }) {
  return (
    <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{metric.label}</p>
        <div className="mt-3 text-2xl font-black tracking-tight text-slate-950">{metric.value}</div>
        {metric.helper ? (
          <p className="mt-2 text-sm text-slate-500">{metric.helper}</p>
        ) : (
          <div className="mt-3 h-1.5 w-12 rounded-full" style={{ backgroundColor: bg || `${color}22` }} />
        )}
      </CardContent>
    </Card>
  )
}

function ActionCard({ card }) {
  const tones = {
    danger: 'border-red-200 bg-red-50 text-red-700',
    warning: 'border-amber-200 bg-amber-50 text-amber-700',
    primary: 'border-blue-200 bg-blue-50 text-blue-700',
  }
  const toneClass = tones[card.tone] || tones.primary

  return (
    <Card className={`rounded-2xl border shadow-sm ${toneClass}`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-80">Action point</p>
            <h4 className="mt-2 text-base font-bold text-slate-900">{card.title}</h4>
          </div>
          <Badge className="border-0 bg-white/80 text-slate-900 shadow-sm">{card.value}</Badge>
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-700">{card.description}</p>
      </CardContent>
    </Card>
  )
}

function ChartCard({ chart, color }) {
  const series = chart.series || []

  const renderChart = () => {
    if (chart.type === 'pie') {
      return (
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={chart.rows}
              dataKey={series[0]?.key}
              nameKey={chart.xKey}
              cx="50%"
              cy="50%"
              outerRadius={92}
              innerRadius={52}
              paddingAngle={2}
              label={({ name, percent }) => `${name} ${Math.round((percent || 0) * 100)}%`}
            >
              {chart.rows.map((_, index) => (
                <Cell key={`${chart.key}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => value?.toLocaleString?.('en-IN') ?? value} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )
    }

    if (chart.type === 'line') {
      return (
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={chart.rows} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey={chart.xKey} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(value) => value?.toLocaleString?.('en-IN') ?? value} />
            <Legend />
            {series.map((item) => (
              <Line
                key={item.key}
                type="monotone"
                dataKey={item.key}
                name={item.label}
                stroke={item.color || color}
                strokeWidth={2.5}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      )
    }

    return (
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chart.rows} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey={chart.xKey} tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip formatter={(value) => value?.toLocaleString?.('en-IN') ?? value} />
          <Legend />
          {series.map((item) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              fill={item.color || color}
              radius={[8, 8, 0, 0]}
              maxBarSize={42}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return (
    <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <CardContent className="p-5">
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{chart.kicker || 'Chart'}</p>
          <h4 className="mt-1 text-lg font-bold text-slate-900">{chart.title}</h4>
          {chart.description ? <p className="mt-2 text-sm text-slate-500">{chart.description}</p> : null}
        </div>
        {renderChart()}
      </CardContent>
    </Card>
  )
}

export default function DepartmentInsightPanel({ dept, insight, attentionCards = [] }) {
  if (!insight) return null

  const meta = META[dept] || META.Production
  const Icon = meta.icon || Activity

  return (
    <div className="space-y-6">
      <Card className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: meta.bg, color: meta.color }}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: meta.color }}>
                  Focused section
                </p>
                <h3 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{insight.heading}</h3>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{insight.description}</p>
              </div>
            </div>
            <Badge className="w-fit border-0 px-3 py-1 text-xs font-semibold shadow-sm" style={{ backgroundColor: meta.bg, color: meta.color }}>
              {dept}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {insight.kpis?.map((metric) => (
          <InsightMetricCard key={metric.label} metric={metric} color={meta.color} bg={meta.bg} />
        ))}
      </div>

      {attentionCards.length ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {attentionCards.map((card) => (
            <ActionCard key={card.key} card={card} />
          ))}
        </div>
      ) : null}

      {insight.charts?.length ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {insight.charts.map((chart) => (
            <ChartCard key={chart.key} chart={chart} color={meta.color} />
          ))}
        </div>
      ) : null}

      {insight.rows?.length ? (
        <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-0">
            <div className="border-b border-slate-200 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Detail view</p>
              <h4 className="mt-1 text-lg font-bold text-slate-900">{insight.table_title}</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950 text-white">
                    {insight.headers.map((header) => (
                      <th key={header} className="px-4 py-3 text-left font-semibold whitespace-nowrap">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {insight.rows.map((row, index) => (
                    <tr key={`${insight.table_title}-${index}`} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      {Object.values(row).map((value, cellIndex) => (
                        <td key={cellIndex} className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
