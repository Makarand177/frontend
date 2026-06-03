'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import {
  BarChart3, RefreshCw, Search, X, ChevronDown, ChevronRight,
  TrendingUp, Users, Factory, Truck, Package, Wrench, Wallet, ClipboardList, Warehouse, Maximize2
} from 'lucide-react'

/* ─── Report catalogue (source list from ZIP) ───────────────────────── */
const REPORT_CATALOG = [
  { key:'daily-production-register',name:'Daily Production Register',category:'Daily Reports',chartType:'bar',xKey:'date',yKeys:['quantity'] },
  { key:'customer-outstanding-summary',name:'Customer Outstanding Summary',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['outstanding_amount'] },
  { key:'customer-outstanding-summary-with-line-items',name:'Customer Outstanding w/ Line Items',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['line_amount'] },
  { key:'customer-outstanding-aging-report',name:'Customer Outstanding Aging',category:'Customer',chartType:'bar',xKey:'aging_bucket',yKeys:['amount'] },
  { key:'customer-payment-register',name:'Customer Payment Register',category:'Customer',chartType:'line',xKey:'payment_date',yKeys:['payment_amount'] },
  { key:'customer-payment-register-with-linked-invoice-details',name:'Customer Payment w/ Invoice Details',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['payment_amount'] },
  { key:'customer-invoice-register',name:'Customer Invoice Register',category:'Customer',chartType:'line',xKey:'invoice_date',yKeys:['invoice_amount'] },
  { key:'customer-invoice-register-with-line-items',name:'Customer Invoice w/ Line Items',category:'Customer',chartType:'bar',xKey:'item_name',yKeys:['amount'] },
  { key:'customer-debit-note-register',name:'Customer Debit Note Register',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['debit_amount'] },
  { key:'customer-ledger-summary',name:'Customer Ledger Summary',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['balance'] },
  { key:'customer-ledger-detailed',name:'Customer Ledger Detailed',category:'Customer',chartType:'line',xKey:'transaction_date',yKeys:['amount'] },
  { key:'customer-order-conversion-summary',name:'Customer Order Conversion',category:'Customer',chartType:'pie',xKey:'status',yKeys:['count'] },
  { key:'work-order-vs-invoice-vs-payment-summary',name:'WO vs Invoice vs Payment',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['work_order_amount','invoice_amount','payment_amount'] },
  { key:'customer-wise-sales-summary',name:'Customer-wise Sales Summary',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['sales_amount'] },
  { key:'customer-wise-pending-delivery-summary',name:'Customer Pending Delivery',category:'Customer',chartType:'bar',xKey:'customer_name',yKeys:['pending_qty'] },
  { key:'invoices-due-this-month',name:'Invoices Due This Month',category:'Customer',chartType:'bar',xKey:'due_date',yKeys:['amount'] },
  { key:'customer-work-order-line-item-report',name:'Customer WO Line Items',category:'Customer',chartType:'bar',xKey:'item_name',yKeys:['qty'] },
  { key:'customer-invoice-line-item-report',name:'Customer Invoice Line Items',category:'Customer',chartType:'bar',xKey:'item_name',yKeys:['amount'] },
  { key:'dispatch-register',name:'Customer Outward GRN Report',category:'Customer',chartType:'line',xKey:'dispatch_date',yKeys:['qty'] },
  { key:'customer-inward-grn-report',name:'Customer Inward GRN Report',category:'Customer',chartType:'bar',xKey:'material_name',yKeys:['qty'] },
  { key:'customer-gst-sales-summary',name:'Customer GST Sales Summary',category:'Customer',chartType:'bar',xKey:'hsn_code',yKeys:['taxable_amount','gst_amount'] },
  { key:'supplier-po-register',name:'Supplier PO Register',category:'Supplier',chartType:'bar',xKey:'supplier_name',yKeys:['po_amount'] },
  { key:'supplier-po-line-item-report',name:'Supplier PO Line Items',category:'Supplier',chartType:'bar',xKey:'material_name',yKeys:['qty'] },
  { key:'supplier-grn-line-item-report',name:'Supplier GRN Line Items',category:'Supplier',chartType:'bar',xKey:'material_name',yKeys:['received_qty'] },
  { key:'supplier-invoice-register',name:'Supplier Invoice Register',category:'Supplier',chartType:'line',xKey:'invoice_date',yKeys:['invoice_amount'] },
  { key:'supplier-invoice-register-with-line-items',name:'Supplier Invoice w/ Line Items',category:'Supplier',chartType:'bar',xKey:'item_name',yKeys:['amount'] },
  { key:'supplier-payment-register',name:'Supplier Payment Register',category:'Supplier',chartType:'line',xKey:'payment_date',yKeys:['payment_amount'] },
  { key:'supplier-outstanding-summary',name:'Supplier Outstanding Summary',category:'Supplier',chartType:'bar',xKey:'supplier_name',yKeys:['outstanding_amount'] },
  { key:'supplier-outstanding-aging-report',name:'Supplier Outstanding Aging',category:'Supplier',chartType:'bar',xKey:'aging_bucket',yKeys:['amount'] },
  { key:'supplier-ledger-summary',name:'Supplier Ledger Summary',category:'Supplier',chartType:'bar',xKey:'supplier_name',yKeys:['balance'] },
  { key:'supplier-ledger-detailed',name:'Supplier Ledger Detailed',category:'Supplier',chartType:'line',xKey:'transaction_date',yKeys:['amount'] },
  { key:'material-purchase-summary',name:'Material Purchase Summary',category:'Supplier',chartType:'bar',xKey:'material_name',yKeys:['total_amount'] },
  { key:'material-wise-purchase-register',name:'Material-wise Purchase Register',category:'Supplier',chartType:'bar',xKey:'material_name',yKeys:['qty'] },
  { key:'supplier-gst-purchase-register',name:'Supplier GST Purchase Register',category:'Supplier',chartType:'bar',xKey:'hsn_code',yKeys:['taxable_amount','gst_amount'] },
  { key:'vendor-po-register',name:'Vendor PO Register',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['po_amount'] },
  { key:'vendor-po-line-item-report',name:'Vendor PO Line Items',category:'Vendor',chartType:'bar',xKey:'item_name',yKeys:['qty'] },
  { key:'vendor-outward-grn-register',name:'Vendor Outward GRN Register',category:'Vendor',chartType:'line',xKey:'dispatch_date',yKeys:['qty'] },
  { key:'vendor-inward-grn-register',name:'Vendor Inward GRN Register',category:'Vendor',chartType:'bar',xKey:'material_name',yKeys:['qty'] },
  { key:'vendor-invoice-register',name:'Vendor Invoice Register',category:'Vendor',chartType:'line',xKey:'invoice_date',yKeys:['invoice_amount'] },
  { key:'vendor-invoice-register-with-line-items',name:'Vendor Invoice w/ Line Items',category:'Vendor',chartType:'bar',xKey:'item_name',yKeys:['amount'] },
  { key:'vendor-payment-register',name:'Vendor Payment Register',category:'Vendor',chartType:'line',xKey:'payment_date',yKeys:['payment_amount'] },
  { key:'vendor-outstanding-summary',name:'Vendor Outstanding Summary',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['outstanding_amount'] },
  { key:'vendor-outstanding-aging-report',name:'Vendor Outstanding Aging',category:'Vendor',chartType:'bar',xKey:'aging_bucket',yKeys:['amount'] },
  { key:'vendor-ledger-summary',name:'Vendor Ledger Summary',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['balance'] },
  { key:'vendor-ledger-detailed',name:'Vendor Ledger Detailed',category:'Vendor',chartType:'line',xKey:'transaction_date',yKeys:['amount'] },
  { key:'vendor-job-work-pending-report',name:'Vendor Job Work Pending',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['pending_value'] },
  { key:'vendor-wip-at-vendor-report',name:'Vendor WIP at Vendor',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['wip_value'] },
  { key:'work-order-vs-vendor-po-vs-grn-vs-invoice-summary',name:'WO vs Vendor PO vs GRN vs Invoice',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['wo_amount','po_amount','grn_amount','invoice_amount'] },
  { key:'vendor-delay-turnaround-report',name:'Vendor Delay/Turnaround',category:'Vendor',chartType:'bar',xKey:'vendor_name',yKeys:['avg_days'] },
  { key:'vendor-gst-purchase-register',name:'Vendor GST Purchase Register',category:'Vendor',chartType:'bar',xKey:'hsn_code',yKeys:['taxable_amount','gst_amount'] },
  { key:'work-order-status-summary',name:'Work Order Status Summary',category:'Production',chartType:'pie',xKey:'status',yKeys:['count'] },
  { key:'production-log-register',name:'Production Log Register',category:'Production',chartType:'bar',xKey:'date',yKeys:['qty_produced'] },
  { key:'production-output-summary',name:'Production Output Summary',category:'Production',chartType:'line',xKey:'date',yKeys:['output_qty'] },
  { key:'production-wip-summary',name:'Production WIP Summary',category:'Production',chartType:'bar',xKey:'work_order_no',yKeys:['wip_qty'] },
  { key:'schedule-vs-actual-production-report',name:'Schedule vs Actual Production',category:'Production',chartType:'bar',xKey:'date',yKeys:['scheduled_qty','actual_qty'] },
  { key:'machine-utilization-from-production-logs',name:'Machine Utilization',category:'Production',chartType:'bar',xKey:'machine_name',yKeys:['utilization_pct'] },
  { key:'workflow-step-pending-report',name:'Workflow Step Pending',category:'Production',chartType:'bar',xKey:'step_name',yKeys:['pending_count'] },
  { key:'qc-rejection-report',name:'QC / Rejection Report',category:'Production',chartType:'bar',xKey:'rejection_reason',yKeys:['rejected_qty'] },
  { key:'machine-master-register',name:'Machine Master Register',category:'Machine',chartType:'pie',xKey:'machine_type',yKeys:['count'] },
  { key:'instrument-calibration-due-report',name:'Calibration Due Report',category:'Machine',chartType:'bar',xKey:'instrument_name',yKeys:['days_overdue'] },
  { key:'machine-service-register',name:'Machine Service Register',category:'Machine',chartType:'line',xKey:'service_date',yKeys:['service_cost'] },
  { key:'machine-service-register-with-line-items',name:'Machine Service w/ Line Items',category:'Machine',chartType:'bar',xKey:'part_name',yKeys:['cost'] },
  { key:'calibration-register',name:'Calibration Register',category:'Machine',chartType:'bar',xKey:'instrument_name',yKeys:['calibration_count'] },
  { key:'machine-vendor-invoice-register',name:'Machine Vendor Invoice Register',category:'Machine',chartType:'line',xKey:'invoice_date',yKeys:['invoice_amount'] },
  { key:'machine-vendor-payment-register',name:'Machine Vendor Payment Register',category:'Machine',chartType:'line',xKey:'payment_date',yKeys:['payment_amount'] },
  { key:'employee-master-register',name:'Employee Master Register',category:'HR',chartType:'pie',xKey:'department',yKeys:['count'] },
  { key:'attendance-monthly-summary',name:'Attendance Monthly Summary',category:'HR',chartType:'bar',xKey:'month',yKeys:['present_days','absent_days'] },
  { key:'attendance-detailed-register',name:'Attendance Detailed Register',category:'HR',chartType:'line',xKey:'date',yKeys:['present_count'] },
  { key:'overtime-register',name:'Overtime Register',category:'HR',chartType:'bar',xKey:'employee_name',yKeys:['overtime_hours'] },
  { key:'payroll-summary',name:'Payroll Summary',category:'HR',chartType:'bar',xKey:'department',yKeys:['gross_salary','net_salary'] },
  { key:'payroll-detailed-sheet',name:'Payroll Detailed Sheet',category:'HR',chartType:'bar',xKey:'employee_name',yKeys:['net_salary'] },
  { key:'salary-advance-register',name:'Salary Advance Register',category:'HR',chartType:'bar',xKey:'employee_name',yKeys:['advance_amount'] },
  { key:'advance-recovery-report',name:'Advance Recovery Report',category:'HR',chartType:'line',xKey:'recovery_date',yKeys:['recovered_amount'] },
  { key:'rr-request-register',name:'RR Request Register',category:'Procurement',chartType:'bar',xKey:'department',yKeys:['request_count'] },
  { key:'rr-request-item-register',name:'RR Request Item Register',category:'Procurement',chartType:'bar',xKey:'material_name',yKeys:['requested_qty'] },
  { key:'approval-queue-aging-report',name:'Approval Queue Aging',category:'Procurement',chartType:'bar',xKey:'aging_bucket',yKeys:['count'] },
  { key:'request-vs-po-coverage-report',name:'Request vs PO Coverage',category:'Procurement',chartType:'bar',xKey:'material_name',yKeys:['requested_qty','po_qty'] },
  { key:'rr-po-register',name:'RR PO Register',category:'Procurement',chartType:'line',xKey:'po_date',yKeys:['po_amount'] },
  { key:'rr-invoice-register',name:'RR Invoice Register',category:'Procurement',chartType:'line',xKey:'invoice_date',yKeys:['invoice_amount'] },
  { key:'rr-payment-register',name:'RR Payment Register',category:'Procurement',chartType:'line',xKey:'payment_date',yKeys:['payment_amount'] },
  { key:'request-to-closure-summary',name:'Request to Closure Summary',category:'Procurement',chartType:'bar',xKey:'department',yKeys:['avg_closure_days'] },
  { key:'stock-summary',name:'Stock Summary',category:'Warehouse',chartType:'bar',xKey:'material_name',yKeys:['current_stock'] },
]

const CAT = {
  'Daily Reports': { label:'Daily Reports', color:'#f59e0b', bg:'#fffbeb', icon: BarChart3 },
  Customer:  { label:'Customer',  color:'#0891b2', bg:'#ecfeff', icon: Users },
  Supplier:  { label:'Supplier',  color:'#7c3aed', bg:'#f5f3ff', icon: Truck },
  Vendor:    { label:'Vendor',    color:'#dc2626', bg:'#fef2f2', icon: Package },
  Production:{ label:'Production',color:'#16a34a', bg:'#f0fdf4', icon: Factory },
  Machine:   { label:'Machine',   color:'#ea580c', bg:'#fff7ed', icon: Wrench },
  HR:        { label:'HR',        color:'#2563eb', bg:'#eff6ff', icon: Users },
  Procurement:{ label:'Procurement',color:'#059669', bg:'#ecfdf5', icon: ClipboardList },
  Warehouse: { label:'Warehouse', color:'#92400e', bg:'#fffbeb', icon: Warehouse },
}

const KPI_SECTIONS = [
  {
    key: 'sales-fulfilment',
    label: 'Sales & fulfilment',
    description: 'Track how booked work converts into invoices and customer dispatches.',
    focus: 'Use this lane to catch slow conversion, delayed billing, or pending dispatch before revenue slips.',
    signals: ['conversion', 'billing velocity', 'dispatch slippage'],
    color: '#0f766e',
    bg: '#ecfeff',
    icon: TrendingUp,
    reportKeys: [
      'customer-order-conversion-summary',
      'customer-wise-sales-summary',
      'work-order-vs-invoice-vs-payment-summary',
      'customer-wise-pending-delivery-summary',
      'customer-invoice-register',
      'dispatch-register',
    ],
  },
  {
    key: 'customer-cashflow',
    label: 'Customer cashflow & exposure',
    description: 'Keep receivables visible so collections pressure shows up early.',
    focus: 'Use this lane to prioritize follow-up, reduce overdue balances, and manage customer credit risk.',
    signals: ['overdues', 'collections', 'credit control'],
    color: '#1d4ed8',
    bg: '#eff6ff',
    icon: Wallet,
    reportKeys: [
      'customer-outstanding-summary',
      'customer-outstanding-aging-report',
      'customer-payment-register',
      'customer-ledger-summary',
      'customer-debit-note-register',
      'invoices-due-this-month',
      'customer-gst-sales-summary',
    ],
  },
  {
    key: 'supplier-procurement',
    label: 'Supplier procurement & spend',
    description: 'Watch purchasing flow from PO release to receipt and liability build-up.',
    focus: 'Use this lane to find supply bottlenecks, rising material dependence, and unpaid procurement exposure.',
    signals: ['PO flow', 'receipt gaps', 'supplier liability'],
    color: '#7c3aed',
    bg: '#f5f3ff',
    icon: Truck,
    reportKeys: [
      'supplier-po-register',
      'supplier-grn-line-item-report',
      'supplier-invoice-register',
      'supplier-payment-register',
      'supplier-outstanding-summary',
      'supplier-outstanding-aging-report',
      'material-purchase-summary',
    ],
  },
  {
    key: 'vendor-execution',
    label: 'Vendor execution & job work',
    description: 'Monitor outsourced processing, turnaround, and material stuck outside the plant.',
    focus: 'Use this lane to spot vendor-side delays, aging WIP at vendors, and outsourcing dependency risk.',
    signals: ['job work pending', 'vendor WIP', 'turnaround'],
    color: '#dc2626',
    bg: '#fef2f2',
    icon: Package,
    reportKeys: [
      'vendor-po-register',
      'vendor-outward-grn-register',
      'vendor-inward-grn-register',
      'vendor-outstanding-summary',
      'vendor-job-work-pending-report',
      'vendor-wip-at-vendor-report',
      'vendor-delay-turnaround-report',
    ],
  },
  {
    key: 'production-control',
    label: 'Production control',
    description: 'Stay on top of output, backlog, plan adherence, and quality loss.',
    focus: 'Use this lane to balance throughput with schedule discipline, WIP load, and rejection trends.',
    signals: ['throughput', 'WIP', 'quality drift'],
    color: '#16a34a',
    bg: '#f0fdf4',
    icon: Factory,
    reportKeys: [
      'daily-production-register',
      'work-order-status-summary',
      'production-log-register',
      'production-output-summary',
      'production-wip-summary',
      'schedule-vs-actual-production-report',
      'workflow-step-pending-report',
      'qc-rejection-report',
    ],
  },
  {
    key: 'machine-reliability',
    label: 'Machine reliability',
    description: 'Keep uptime, preventive attention, and compliance-sensitive assets under control.',
    focus: 'Use this lane to identify low-utilization assets, overdue calibrations, and service-heavy machines.',
    signals: ['utilization', 'calibration risk', 'maintenance load'],
    color: '#ea580c',
    bg: '#fff7ed',
    icon: Wrench,
    reportKeys: [
      'machine-master-register',
      'machine-utilization-from-production-logs',
      'instrument-calibration-due-report',
      'machine-service-register',
      'calibration-register',
    ],
  },
  {
    key: 'people-payroll',
    label: 'People & payroll',
    description: 'Read labor availability, overtime pressure, and payroll-linked cash movement together.',
    focus: 'Use this lane to catch absentee spikes, overtime dependence, and payroll stress before they hit output.',
    signals: ['attendance', 'overtime', 'labor cost'],
    color: '#2563eb',
    bg: '#eff6ff',
    icon: Users,
    reportKeys: [
      'employee-master-register',
      'attendance-monthly-summary',
      'overtime-register',
      'payroll-summary',
      'salary-advance-register',
      'advance-recovery-report',
    ],
  },
  {
    key: 'internal-requests-stock',
    label: 'Internal requests & inventory',
    description: 'Follow request aging, PO coverage, and stock visibility in one operating lane.',
    focus: 'Use this lane to expose internal approval delays, procurement gaps, and inventory pressure points.',
    signals: ['request aging', 'coverage', 'stock pressure'],
    color: '#059669',
    bg: '#ecfdf5',
    icon: ClipboardList,
    reportKeys: [
      'rr-request-register',
      'approval-queue-aging-report',
      'request-vs-po-coverage-report',
      'rr-po-register',
      'request-to-closure-summary',
      'stock-summary',
    ],
  },
]

const REPORTS_BY_KEY = Object.fromEntries(REPORT_CATALOG.map((report) => [report.key, report]))

const CURATED_REPORTS = KPI_SECTIONS.flatMap((section) =>
  section.reportKeys
    .map((key) => {
      const report = REPORTS_BY_KEY[key]
      if (!report) return null
      return {
        ...report,
        section: section.key,
        sectionLabel: section.label,
      }
    })
    .filter(Boolean)
)

const COLORS = ['#0891b2','#7c3aed','#16a34a','#ea580c','#dc2626','#2563eb','#f59e0b','#059669','#92400e','#6366f1']

function fmt(v) {
  if (v == null) return ''
  const n = Number(v)
  if (!isNaN(n) && n > 999) return new Intl.NumberFormat('en-IN',{maximumFractionDigits:0}).format(n)
  return String(v)
}

function truncate(s, n=14) { return s && s.length > n ? s.slice(0,n)+'…' : s }

/* ─── Maximize Modal ────────────────────────────────────────────────── */
function MaximizeModal({ report, rows, chartData, onClose }) {
  const m = CAT[report.category] || {}
  const { xKey, yKeys } = report
  const renderChart = () => {
    if (report.chartType === 'pie') {
      const pieData = rows.slice(0,10).map((r,i) => ({
        name: String(r[xKey] ?? r[Object.keys(r)[0]] ?? ''),
        value: Number(r[yKeys[0]]) || 0
      }))
      return (
        <ResponsiveContainer width="100%" height={420}>
          <PieChart>
            <Pie data={pieData} cx="50%" cy="50%" outerRadius={160} dataKey="value"
              label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`} fontSize={12}>
              {pieData.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={v=>fmt(v)} /><Legend />
          </PieChart>
        </ResponsiveContainer>
      )
    }
    if (report.chartType === 'line') {
      return (
        <ResponsiveContainer width="100%" height={420}>
          <LineChart data={chartData} margin={{top:8,right:16,left:0,bottom:8}}>
            <XAxis dataKey="_x" tick={{fontSize:11}} interval="preserveStartEnd" />
            <YAxis tick={{fontSize:11}} tickFormatter={fmt} />
            <Tooltip formatter={v=>fmt(v)} /><Legend />
            {yKeys.map((k,i) => <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i]} dot={false} strokeWidth={2.5} />)}
          </LineChart>
        </ResponsiveContainer>
      )
    }
    return (
      <ResponsiveContainer width="100%" height={420}>
        <BarChart data={chartData} margin={{top:8,right:16,left:0,bottom:40}}>
          <XAxis dataKey="_x" tick={{fontSize:11}} interval={0} angle={-35} textAnchor="end" height={60} />
          <YAxis tick={{fontSize:11}} tickFormatter={fmt} />
          <Tooltip formatter={v=>fmt(v)} />
          {yKeys.map((k,i) => <Bar key={k} dataKey={k} fill={COLORS[i]} radius={[4,4,0,0]} maxBarSize={40} />)}
          {yKeys.length > 1 && <Legend />}
        </BarChart>
      </ResponsiveContainer>
    )
  }
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-black uppercase tracking-wider" style={{color:m.color}}>{m.label}</p>
            <h2 className="text-lg font-bold text-slate-900">{report.name}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{rows.length} data points</p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-6">
          {renderChart()}
          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full text-xs">
              <thead><tr className="bg-slate-900 text-white">
                {Object.keys(rows[0]||{}).map(c=><th key={c} className="px-3 py-2 text-left font-700 uppercase tracking-wide whitespace-nowrap">{c.replace(/_/g,' ')}</th>)}
              </tr></thead>
              <tbody>{rows.map((row,i)=>(
                <tr key={i} className={i%2===0?'bg-white':'bg-slate-50'}>
                  {Object.keys(rows[0]).map(c=><td key={c} className="px-3 py-2 text-slate-700 whitespace-nowrap">{row[c]??''}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Single report chart card ─────────────────────────────────────── */
function ReportCard({ report, startDate, endDate, refresh }) {
  const [state, setState] = useState({ rows:[], loading:true, error:'' })
  const [maximized, setMaximized] = useState(false)
  const prevKey = useRef('')

  const load = useCallback(async () => {
    setState(s => ({ ...s, loading:true, error:'' }))
    try {
      const p = new URLSearchParams({ start_date:startDate, end_date:endDate })
      const res = await fetch(`/api/reports/${report.key}/preview?${p}`, { credentials:'include' })
      const json = await res.json()
      if (!json.success) throw new Error(json.error || 'API error')
      const rows = json.data?.rows ?? json.data?.preview?.rows ?? []
      setState({ rows: rows.slice(0,20), loading:false, error:'' })
    } catch(e) {
      setState({ rows:[], loading:false, error: e.message })
    }
  }, [report.key, startDate, endDate, refresh])

  useEffect(() => { load() }, [load])

  const m = CAT[report.category] || {}
  const { rows, loading, error } = state
  const hasData = rows.length > 0
  const xKey = report.xKey
  const yKeys = report.yKeys
  const chartData = hasData ? rows.map(r => {
    const obj = { _x: truncate(String(r[xKey] ?? r[Object.keys(r)[0]] ?? '')) }
    yKeys.forEach(k => { obj[k] = Number(r[k]) || 0 })
    return obj
  }) : []

  const renderChart = () => {
    if (!hasData) return null
    if (report.chartType === 'pie') {
      const pieData = rows.slice(0,8).map((r,i) => ({
        name: truncate(String(r[xKey] ?? r[Object.keys(r)[0]] ?? '')),
        value: Number(r[yKeys[0]]) || 0
      }))
      return (
        <ResponsiveContainer width="100%" height={140}>
          <PieChart>
            <Pie data={pieData} cx="50%" cy="50%" outerRadius={55} dataKey="value" label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`} labelLine={false} fontSize={9}>
              {pieData.map((_,i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={v => fmt(v)} />
          </PieChart>
        </ResponsiveContainer>
      )
    }
    if (report.chartType === 'line') {
      return (
        <ResponsiveContainer width="100%" height={140}>
          <LineChart data={chartData} margin={{top:4,right:4,left:-20,bottom:0}}>
            <XAxis dataKey="_x" tick={{fontSize:8}} interval="preserveStartEnd" />
            <YAxis tick={{fontSize:8}} tickFormatter={fmt} />
            <Tooltip formatter={v => fmt(v)} />
            {yKeys.map((k,i) => <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i]} dot={false} strokeWidth={2} />)}
          </LineChart>
        </ResponsiveContainer>
      )
    }
    return (
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={chartData} margin={{top:4,right:4,left:-20,bottom:0}}>
          <XAxis dataKey="_x" tick={{fontSize:8}} interval={0} angle={-30} textAnchor="end" height={36} />
          <YAxis tick={{fontSize:8}} tickFormatter={fmt} />
          <Tooltip formatter={v => fmt(v)} />
          {yKeys.map((k,i) => <Bar key={k} dataKey={k} fill={COLORS[i]} radius={[3,3,0,0]} maxBarSize={28} />)}
          {yKeys.length > 1 && <Legend wrapperStyle={{fontSize:9}} />}
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return (
    <div className="rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden hover:shadow-md transition-shadow">
      <div className="px-3 pt-3 pb-2 flex items-start justify-between gap-2" style={{ borderBottom:`2px solid ${m.color}22` }}>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-wider mb-0.5" style={{ color: m.color }}>{m.label}</p>
          <h3 className="text-xs font-bold text-slate-800 leading-tight">{report.name}</h3>
        </div>
        <span className="text-[9px] font-semibold rounded px-1.5 py-0.5 flex-shrink-0" style={{ background: m.bg, color: m.color }}>
          {report.chartType.toUpperCase()}
        </span>
        <button onClick={() => setMaximized(true)} title="Maximize"
          className="ml-1 flex-shrink-0 rounded p-0.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors">
          <Maximize2 size={12} />
        </button>
      </div>

      <div className="flex-1 px-2 py-2 min-h-[160px] flex items-center justify-center">
        {loading && (
          <div className="flex flex-col items-center gap-1.5">
            <div className="h-5 w-5 rounded-full border-2 border-slate-200 border-t-blue-500 animate-spin" />
            <p className="text-[10px] text-slate-400">Loading…</p>
          </div>
        )}
        {!loading && error && (
          <p className="text-[10px] text-slate-400 text-center px-2">No data available</p>
        )}
        {!loading && !error && !hasData && (
          <p className="text-[10px] text-slate-400 text-center">No data for period</p>
        )}
        {!loading && !error && hasData && renderChart()}
      </div>

      <div className="px-3 pb-2 flex items-center justify-between">
        <span className="text-[10px] text-slate-400">{rows.length} rows</span>
        <button onClick={load} className="text-[10px] text-slate-400 hover:text-slate-600 flex items-center gap-1">
          <RefreshCw size={10} /> refresh
        </button>
      </div>
      {maximized && hasData && (
        <MaximizeModal report={report} rows={rows} chartData={chartData} onClose={() => setMaximized(false)} />
      )}
    </div>
  )
}

/* ─── Main dashboard ──────────────────────────────────────────────── */
export default function KpiDashboard() {
  const today = new Date().toISOString().slice(0,10)
  const monthAgo = new Date(Date.now()-30*864e5).toISOString().slice(0,10)
  const [startDate, setStartDate] = useState(monthAgo)
  const [endDate, setEndDate] = useState(today)
  const [query, setQuery] = useState('')
  const [activeSection, setActiveSection] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [collapsed, setCollapsed] = useState({})

  const sectionCounts = Object.fromEntries(
    KPI_SECTIONS.map((section) => [section.key, section.reportKeys.length])
  )

  const visible = CURATED_REPORTS.filter(r => {
    const matchCat = !activeSection || r.section === activeSection
    const matchQ = !query || r.name.toLowerCase().includes(query.toLowerCase())
    return matchCat && matchQ
  })

  const visibleSections = KPI_SECTIONS.map((section) => ({
    ...section,
    reports: visible.filter((report) => report.section === section.key),
  })).filter((section) => section.reports.length > 0)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase">EkosERP · Analytics</p>
          <h1 className="text-xl font-black text-slate-900 mt-0.5">KPI Dashboard — 52 curated reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">Built as decision lanes, not a mirror of the full report center.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">From</p>
            <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-200 text-slate-800" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">To</p>
            <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-200 text-slate-800" />
          </div>
          <button onClick={() => setRefresh(r=>r+1)}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-4 py-2 text-sm font-bold hover:bg-slate-700 transition-colors">
            <RefreshCw size={13} /> Refresh All
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-400">Coverage</p>
          <div className="mt-2 text-2xl font-black text-slate-900">{CURATED_REPORTS.length}</div>
          <p className="mt-1 text-sm text-slate-500">Only the KPI-relevant reports made it into this dashboard.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-400">Decision lanes</p>
          <div className="mt-2 text-2xl font-black text-slate-900">{KPI_SECTIONS.length}</div>
          <p className="mt-1 text-sm text-slate-500">Each lane groups reports that should be reviewed together.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-400">Visible now</p>
          <div className="mt-2 text-2xl font-black text-slate-900">{visible.length}</div>
          <p className="mt-1 text-sm text-slate-500">Filtered by your current section and search query.</p>
        </div>
      </div>

      {/* Section filter strip */}
      <div className="flex flex-wrap gap-2">
        <button onClick={()=>setActiveSection(null)}
          className={`rounded-full px-3 py-1 text-xs font-bold border transition-all ${!activeSection ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'}`}>
          All lanes · {CURATED_REPORTS.length}
        </button>
        {KPI_SECTIONS.map(section => {
          const Icon = section.icon || BarChart3
          const active = activeSection === section.key
          return (
            <button key={section.key} onClick={()=>setActiveSection(active ? null : section.key)}
              className="rounded-full px-3 py-1 text-xs font-bold border transition-all flex items-center gap-1"
              style={active ? { background: section.color, color:'white', borderColor: section.color } : { background: section.bg, color: section.color, borderColor: section.color+'44' }}>
              <Icon size={11} strokeWidth={2.5} />{section.label} · {sectionCounts[section.key]}
            </button>
          )
        })}
        {query && (
          <span className="rounded-full px-3 py-1 text-xs font-bold bg-blue-100 text-blue-700 border border-blue-200 flex items-center gap-1">
            "{query}" <button onClick={()=>setQuery('')}><X size={10}/></button>
          </span>
        )}
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <Search size={14} className="text-slate-400 flex-shrink-0" />
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search curated KPI reports…"
          className="flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400" />
        {query && <button onClick={()=>setQuery('')}><X size={14} className="text-slate-400" /></button>}
        <span className="text-xs text-slate-400 font-semibold">{visible.length} shown</span>
      </div>

      {/* Charts by section */}
      {visibleSections.map((section) => {
        const Icon = section.icon || BarChart3
        const open = !collapsed[section.key]
        return (
          <div key={section.key} className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <button
              onClick={() => setCollapsed(c => ({...c, [section.key]: !c[section.key]}))}
              className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
              style={{ borderLeft: `4px solid ${section.color}` }}>
              <div className="flex items-start gap-3 text-left">
                <div className="rounded-lg p-1.5" style={{ background: section.bg }}>
                  <Icon size={15} strokeWidth={2.5} style={{ color: section.color }} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-slate-800">{section.label}</span>
                    <span className="text-xs font-bold rounded-full px-2 py-0.5 text-white" style={{ background: section.color }}>
                      {section.reports.length} reports
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{section.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {section.signals.map((signal) => (
                      <span
                        key={signal}
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em]"
                        style={{ background: section.bg, color: section.color }}
                      >
                        {signal}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {open ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
            </button>

            {open && (
              <div className="border-t border-slate-100">
                <div className="px-5 py-3 text-xs text-slate-500" style={{ background: section.bg }}>
                  <span className="font-semibold text-slate-700">Decision focus:</span> {section.focus}
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {section.reports.map(r => (
                  <ReportCard key={r.key} report={r} startDate={startDate} endDate={endDate} refresh={refresh} />
                ))}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
