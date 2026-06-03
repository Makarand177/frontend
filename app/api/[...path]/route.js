import { NextResponse } from 'next/server'
import {
  buildDashboardDocumentTracePayload,
  buildDashboardSearchPayload,
  buildDashboardSuggestionsPayload,
  buildDashboardWoTracePayload,
} from './dashboard-search'

// ── Stable seed-based random (same output every call) ─────────────────────────
function seeded(seed) {
  let s = seed
  return function() { s = (s * 16807 + 0) % 2147483647; return (s - 1) / 2147483646 }
}
function sr(seed, min, max) { return Math.floor(seeded(seed)() * (max - min + 1)) + min }

// ── Static master data ────────────────────────────────────────────────────────
const CUSTOMERS = [
  {id:1,name:'Rajan Industries',code:'CUST-001',city:'Mumbai',phone:'9876543210',email:'rajan@example.com',status:'Active',outstanding_amount:125000},
  {id:2,name:'Mehta Corp',code:'CUST-002',city:'Pune',phone:'9876543211',email:'mehta@example.com',status:'Active',outstanding_amount:89000},
  {id:3,name:'Global Metals',code:'CUST-003',city:'Nashik',phone:'9876543212',email:'global@example.com',status:'Active',outstanding_amount:230000},
  {id:4,name:'Apex Forge',code:'CUST-004',city:'Aurangabad',phone:'9876543213',email:'apex@example.com',status:'Active',outstanding_amount:45000},
  {id:5,name:'Sterling Ltd',code:'CUST-005',city:'Nagpur',phone:'9876543214',email:'sterling@example.com',status:'Active',outstanding_amount:178000},
  {id:6,name:'Krishna Mfg',code:'CUST-006',city:'Kolhapur',phone:'9876543215',email:'krishna@example.com',status:'Inactive',outstanding_amount:0},
  {id:7,name:'Patel Works',code:'CUST-007',city:'Surat',phone:'9876543216',email:'patel@example.com',status:'Active',outstanding_amount:320000},
  {id:8,name:'Horizon Co',code:'CUST-008',city:'Ahmedabad',phone:'9876543217',email:'horizon@example.com',status:'Active',outstanding_amount:67000},
]
const SUPPLIERS = [
  {id:1,name:'Steel World',code:'SUPP-001',city:'Mumbai',phone:'9876500001',status:'Active'},
  {id:2,name:'Alloy Hub',code:'SUPP-002',city:'Pune',phone:'9876500002',status:'Active'},
  {id:3,name:'Prime Metals',code:'SUPP-003',city:'Nashik',phone:'9876500003',status:'Active'},
  {id:4,name:'National Steel',code:'SUPP-004',city:'Raipur',phone:'9876500004',status:'Active'},
  {id:5,name:'Bharat Alloys',code:'SUPP-005',city:'Jamshedpur',phone:'9876500005',status:'Active'},
]
const VENDORS = [
  {id:1,name:'Precision Parts',code:'VEND-001',city:'Pune',phone:'9876600001',status:'Active'},
  {id:2,name:'Quality Tools',code:'VEND-002',city:'Mumbai',phone:'9876600002',status:'Active'},
  {id:3,name:'Fastener Hub',code:'VEND-003',city:'Nashik',phone:'9876600003',status:'Active'},
  {id:4,name:'Machined Parts',code:'VEND-004',city:'Aurangabad',phone:'9876600004',status:'Active'},
  {id:5,name:'Allied Works',code:'VEND-005',city:'Kolhapur',phone:'9876600005',status:'Active'},
]
const MATERIALS = [
  {id:1,name:'MS Plate 5mm',code:'MAT-001',uom:'Kg',current_stock:2500,reorder_level:500,category:'Raw Material'},
  {id:2,name:'Mild Steel Bar',code:'MAT-002',uom:'Kg',current_stock:1800,reorder_level:400,category:'Raw Material'},
  {id:3,name:'Stainless Sheet',code:'MAT-003',uom:'Kg',current_stock:900,reorder_level:200,category:'Raw Material'},
  {id:4,name:'Hex Bolt M12',code:'MAT-004',uom:'Pcs',current_stock:5000,reorder_level:1000,category:'Consumable'},
  {id:5,name:'Allen Key Set',code:'MAT-005',uom:'Set',current_stock:50,reorder_level:10,category:'Tool'},
  {id:6,name:'Bearing 6205',code:'MAT-006',uom:'Pcs',current_stock:200,reorder_level:50,category:'Spare'},
  {id:7,name:'Seal Ring',code:'MAT-007',uom:'Pcs',current_stock:800,reorder_level:150,category:'Consumable'},
]
const MACHINES = [
  {id:1,machine_name:'CNC Lathe 1',code:'MCH-001',type:'CNC',status:'Active',location:'Shop Floor A'},
  {id:2,machine_name:'VMC 3-Axis',code:'MCH-002',type:'VMC',status:'Active',location:'Shop Floor A'},
  {id:3,machine_name:'Drill Press',code:'MCH-003',type:'Drill',status:'Active',location:'Shop Floor B'},
  {id:4,machine_name:'Lathe 2',code:'MCH-004',type:'Lathe',status:'Under Maintenance',location:'Shop Floor B'},
  {id:5,machine_name:'Grinding M/c',code:'MCH-005',type:'Grinder',status:'Active',location:'Shop Floor C'},
  {id:6,machine_name:'Welding Unit',code:'MCH-006',type:'Welder',status:'Active',location:'Shop Floor C'},
]
const ITEMS = [
  {id:1,name:'Shaft',code:'ITM-001',uom:'Pcs',category:'Finished Good',rate:1500},
  {id:2,name:'Flange',code:'ITM-002',uom:'Pcs',category:'Finished Good',rate:2200},
  {id:3,name:'Bracket',code:'ITM-003',uom:'Pcs',category:'Finished Good',rate:800},
  {id:4,name:'Housing',code:'ITM-004',uom:'Pcs',category:'Finished Good',rate:3500},
  {id:5,name:'Coupling',code:'ITM-005',uom:'Pcs',category:'Finished Good',rate:1800},
  {id:6,name:'Gear',code:'ITM-006',uom:'Pcs',category:'Finished Good',rate:4200},
  {id:7,name:'Pulley',code:'ITM-007',uom:'Pcs',category:'Finished Good',rate:950},
  {id:8,name:'Sprocket',code:'ITM-008',uom:'Pcs',category:'Finished Good',rate:1100},
]
const EMPLOYEES = [
  {id:1,name:'Ravi Kumar',emp_code:'EMP-001',department:'Production',designation:'Operator',status:'Active',salary:25000},
  {id:2,name:'Sanjay Patil',emp_code:'EMP-002',department:'Quality',designation:'Inspector',status:'Active',salary:28000},
  {id:3,name:'Priya Shah',emp_code:'EMP-003',department:'Accounts',designation:'Executive',status:'Active',salary:32000},
  {id:4,name:'Amit Joshi',emp_code:'EMP-004',department:'HR',designation:'Manager',status:'Active',salary:45000},
  {id:5,name:'Neha Desai',emp_code:'EMP-005',department:'Stores',designation:'Incharge',status:'Active',salary:30000},
  {id:6,name:'Vijay More',emp_code:'EMP-006',department:'Maintenance',designation:'Technician',status:'Active',salary:27000},
  {id:7,name:'Rekha Nair',emp_code:'EMP-007',department:'Production',designation:'Supervisor',status:'Active',salary:38000},
]
const WORKORDERS = [
  {id:1,wo_number:'WO-2024-001',customer_name:'Rajan Industries',item_name:'Shaft',qty:100,completed_qty:75,status:'In Progress',due_date:'2026-06-15',created_at:'2026-05-01'},
  {id:2,wo_number:'WO-2024-002',customer_name:'Mehta Corp',item_name:'Flange',qty:50,completed_qty:50,status:'Completed',due_date:'2026-05-30',created_at:'2026-05-03'},
  {id:3,wo_number:'WO-2024-003',customer_name:'Global Metals',item_name:'Bracket',qty:200,completed_qty:0,status:'Open',due_date:'2026-07-01',created_at:'2026-05-10'},
  {id:4,wo_number:'WO-2024-004',customer_name:'Apex Forge',item_name:'Housing',qty:30,completed_qty:15,status:'In Progress',due_date:'2026-06-20',created_at:'2026-05-08'},
  {id:5,wo_number:'WO-2024-005',customer_name:'Sterling Ltd',item_name:'Gear',qty:80,completed_qty:80,status:'Completed',due_date:'2026-05-25',created_at:'2026-05-02'},
  {id:6,wo_number:'WO-2024-006',customer_name:'Patel Works',item_name:'Pulley',qty:150,completed_qty:60,status:'In Progress',due_date:'2026-06-30',created_at:'2026-05-12'},
]
const SUPPLIER_PURCHASE_ORDERS = [
  { id: 1, po_number: 'PO-100', supplier_name: 'Steel World', material_name: 'MS Plate 5mm', qty: 800, received_qty: 620, amount: 78000, status: 'Partially Received', po_date: '2026-05-07', requesting_dept: 'Stores' },
  { id: 2, po_number: 'PO-101', supplier_name: 'Alloy Hub', material_name: 'Mild Steel Bar', qty: 650, received_qty: 310, amount: 64000, status: 'Partially Received', po_date: '2026-05-09', requesting_dept: 'Production' },
  { id: 3, po_number: 'PO-102', supplier_name: 'Prime Metals', material_name: 'Stainless Sheet', qty: 420, received_qty: 0, amount: 59000, status: 'Open', po_date: '2026-05-13', requesting_dept: 'Quality' },
  { id: 4, po_number: 'PO-103', supplier_name: 'National Steel', material_name: 'Hex Bolt M12', qty: 2200, received_qty: 1800, amount: 41000, status: 'Open', po_date: '2026-05-15', requesting_dept: 'Maintenance' },
  { id: 5, po_number: 'PO-104', supplier_name: 'Bharat Alloys', material_name: 'Bearing 6205', qty: 300, received_qty: 260, amount: 35000, status: 'Closed', po_date: '2026-05-16', requesting_dept: 'Stores' },
]
const SUPPLIER_GRNS = [
  { id: 1, grn_number: 'GRN-200', po_number: 'PO-100', supplier_name: 'Steel World', material_name: 'MS Plate 5mm', received_qty: 620, accepted_qty: 610, rejected_qty: 10, status: 'Inspection Pending', grn_date: '2026-05-18' },
  { id: 2, grn_number: 'GRN-201', po_number: 'PO-101', supplier_name: 'Alloy Hub', material_name: 'Mild Steel Bar', received_qty: 310, accepted_qty: 300, rejected_qty: 10, status: 'Posted', grn_date: '2026-05-20' },
  { id: 3, grn_number: 'GRN-202', po_number: 'PO-103', supplier_name: 'National Steel', material_name: 'Hex Bolt M12', received_qty: 1800, accepted_qty: 1780, rejected_qty: 20, status: 'Open', grn_date: '2026-05-22' },
]
const VENDOR_PURCHASE_ORDERS = [
  { id: 1, po_number: 'VPO-200', vendor_name: 'Precision Parts', linked_wo: 'WO-2024-001', process_name: 'Cutting', item_name: 'Shaft', qty: 60, inward_qty: 30, amount: 22000, status: 'In Process', po_date: '2026-05-08' },
  { id: 2, po_number: 'VPO-201', vendor_name: 'Quality Tools', linked_wo: 'WO-2024-004', process_name: 'Surface Treatment', item_name: 'Housing', qty: 30, inward_qty: 18, amount: 16000, status: 'Open', po_date: '2026-05-10' },
  { id: 3, po_number: 'VPO-202', vendor_name: 'Fastener Hub', linked_wo: 'WO-2024-006', process_name: 'Grinding', item_name: 'Pulley', qty: 80, inward_qty: 80, amount: 12000, status: 'Closed', po_date: '2026-05-12' },
  { id: 4, po_number: 'VPO-203', vendor_name: 'Machined Parts', linked_wo: 'WO-2024-003', process_name: 'Turning', item_name: 'Bracket', qty: 90, inward_qty: 20, amount: 15000, status: 'In Process', po_date: '2026-05-14' },
  { id: 5, po_number: 'VPO-204', vendor_name: 'Allied Works', linked_wo: 'WO-2024-001', process_name: 'Coating', item_name: 'Shaft', qty: 100, inward_qty: 40, amount: 13000, status: 'Open', po_date: '2026-05-17' },
]
const VENDOR_GRNS = [
  { id: 1, grn_number: 'VGRN-300', po_number: 'VPO-200', vendor_name: 'Precision Parts', linked_wo: 'WO-2024-001', item_name: 'Shaft', received_qty: 30, accepted_qty: 28, rejected_qty: 2, status: 'Open', grn_date: '2026-05-21' },
  { id: 2, grn_number: 'VGRN-301', po_number: 'VPO-201', vendor_name: 'Quality Tools', linked_wo: 'WO-2024-004', item_name: 'Housing', received_qty: 18, accepted_qty: 17, rejected_qty: 1, status: 'Inspection Pending', grn_date: '2026-05-23' },
  { id: 3, grn_number: 'VGRN-302', po_number: 'VPO-203', vendor_name: 'Machined Parts', linked_wo: 'WO-2024-003', item_name: 'Bracket', received_qty: 20, accepted_qty: 20, rejected_qty: 0, status: 'Open', grn_date: '2026-05-24' },
]
const USERS = [
  {id:1,username:'admin',email:'admin@ekoserp.com',first_name:'Admin',last_name:'User',role:'admin',is_super_admin:true,status:'Active'},
  {id:2,username:'operator1',email:'op1@ekoserp.com',first_name:'Ravi',last_name:'Kumar',role:'operator',is_super_admin:false,status:'Active'},
]
const DEPTS = ['Production','Quality','Accounts','HR','Stores','Maintenance'].map((n,i)=>({id:i+1,name:n,code:`DEPT-00${i+1}`}))
const WAREHOUSES = [{id:1,name:'Main Store',code:'WH-001',location:'Plant A'},{id:2,name:'RM Store',code:'WH-002',location:'Plant A'}]
const MOCK_USER = {id:1,username:'admin',email:'admin@ekoserp.com',first_name:'Admin',last_name:'User',role:'admin',company_id:1,company_name:'EkosERP Demo',is_super_admin:true,is_platform_superadmin:false}

function formatCurrency(value) {
  return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
}

function getItemRateByName(name) {
  return ITEMS.find((item) => item.name === name)?.rate || 0
}

function findLifecycleDocument(query) {
  const needle = String(query || '').trim().toUpperCase()
  if (!needle) return null

  const workOrder = WORKORDERS.find((row) => row.wo_number.toUpperCase() === needle)
  if (workOrder) return { type: 'work_order', record: workOrder }

  const supplierPo = SUPPLIER_PURCHASE_ORDERS.find((row) => row.po_number.toUpperCase() === needle)
  if (supplierPo) return { type: 'supplier_po', record: supplierPo }

  const vendorPo = VENDOR_PURCHASE_ORDERS.find((row) => row.po_number.toUpperCase() === needle)
  if (vendorPo) return { type: 'vendor_po', record: vendorPo }

  const supplierGrn = SUPPLIER_GRNS.find((row) => row.grn_number.toUpperCase() === needle)
  if (supplierGrn) return { type: 'supplier_grn', record: supplierGrn }

  const vendorGrn = VENDOR_GRNS.find((row) => row.grn_number.toUpperCase() === needle)
  if (vendorGrn) return { type: 'vendor_grn', record: vendorGrn }

  return null
}

function getSearchDocuments() {
  const workOrders = WORKORDERS.map((row) => ({
    id: `wo-${row.id}`,
    family: 'work_orders',
    family_title: 'Work orders',
    document_type: 'Work Order',
    document_number: row.wo_number,
    party_name: row.customer_name,
    item_name: row.item_name,
    status: row.status,
    date: row.created_at,
    amount: row.qty * getItemRateByName(row.item_name),
    target_hash: 'workorders',
    trace_query: row.wo_number,
    is_open: !['Completed', 'Cancelled'].includes(row.status),
    description: `${row.item_name} | Due ${row.due_date}`,
    search_text: `${row.wo_number} ${row.customer_name} ${row.item_name} ${row.status}`.toLowerCase(),
  }))

  const supplierPos = SUPPLIER_PURCHASE_ORDERS.map((row) => ({
    id: `spo-${row.id}`,
    family: 'purchase_orders',
    family_title: 'Purchase orders',
    document_type: 'Supplier PO',
    document_number: row.po_number,
    party_name: row.supplier_name,
    item_name: row.material_name,
    status: row.status,
    date: row.po_date,
    amount: row.amount,
    target_hash: 'supplier-purchase-orders',
    trace_query: row.po_number,
    is_open: row.status !== 'Closed',
    description: `${row.material_name} | Received ${row.received_qty}/${row.qty}`,
    search_text: `${row.po_number} ${row.supplier_name} ${row.material_name} ${row.status}`.toLowerCase(),
  }))

  const vendorPos = VENDOR_PURCHASE_ORDERS.map((row) => ({
    id: `vpo-${row.id}`,
    family: 'purchase_orders',
    family_title: 'Purchase orders',
    document_type: 'Vendor PO',
    document_number: row.po_number,
    party_name: row.vendor_name,
    item_name: row.item_name,
    status: row.status,
    date: row.po_date,
    amount: row.amount,
    target_hash: 'vendor-purchase-orders',
    trace_query: row.po_number,
    is_open: row.status !== 'Closed',
    description: `${row.process_name} | Inward ${row.inward_qty}/${row.qty}`,
    search_text: `${row.po_number} ${row.vendor_name} ${row.linked_wo} ${row.item_name} ${row.process_name} ${row.status}`.toLowerCase(),
  }))

  const supplierGrns = SUPPLIER_GRNS.map((row) => ({
    id: `sgrn-${row.id}`,
    family: 'grns',
    family_title: 'GRNs',
    document_type: 'Supplier GRN',
    document_number: row.grn_number,
    party_name: row.supplier_name,
    item_name: row.material_name,
    status: row.status,
    date: row.grn_date,
    amount: null,
    target_hash: 'supplier-grns',
    trace_query: row.grn_number,
    is_open: row.status !== 'Posted',
    description: `${row.material_name} | Accepted ${row.accepted_qty}/${row.received_qty}`,
    search_text: `${row.grn_number} ${row.po_number} ${row.supplier_name} ${row.material_name} ${row.status}`.toLowerCase(),
  }))

  const vendorGrns = VENDOR_GRNS.map((row) => ({
    id: `vgrn-${row.id}`,
    family: 'grns',
    family_title: 'GRNs',
    document_type: 'Vendor GRN',
    document_number: row.grn_number,
    party_name: row.vendor_name,
    item_name: row.item_name,
    status: row.status,
    date: row.grn_date,
    amount: null,
    target_hash: 'vendor-inward-grn',
    trace_query: row.grn_number,
    is_open: row.status !== 'Closed',
    description: `${row.item_name} | Accepted ${row.accepted_qty}/${row.received_qty}`,
    search_text: `${row.grn_number} ${row.po_number} ${row.vendor_name} ${row.linked_wo} ${row.item_name} ${row.status}`.toLowerCase(),
  }))

  return [...workOrders, ...supplierPos, ...vendorPos, ...supplierGrns, ...vendorGrns]
}

function rankSearchDocument(doc, query) {
  const q = query.toLowerCase()
  let score = doc.is_open ? 15 : 0
  const docNumber = doc.document_number.toLowerCase()
  const party = doc.party_name.toLowerCase()
  const item = String(doc.item_name || '').toLowerCase()
  const text = doc.search_text

  if (docNumber === q) score += 120
  else if (docNumber.startsWith(q)) score += 80
  if (party.startsWith(q)) score += 60
  else if (party.includes(q)) score += 35
  if (item.startsWith(q)) score += 28
  else if (item.includes(q)) score += 18
  if (text.includes(q)) score += 10

  return score
}

// ── Stable report data generators (seeded = same data every call) ─────────────
function makeDates(n) {
  return Array.from({length:n},(_,i)=>{const d=new Date('2026-05-22');d.setDate(d.getDate()-(n-i-1));return d.toISOString().slice(0,10)})
}
const D14=makeDates(14), D12=makeDates(12), D10=makeDates(10), D8=makeDates(8), D6=makeDates(6)
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const GENERATORS = {
  'daily-production-register':()=>D14.map((date,i)=>({date,work_order_no:`WO-2024-00${(i%6)+1}`,item_name:ITEMS[i%8].name,quantity:50+i*10,uom:'Pcs',operator:EMPLOYEES[i%7].name,shift:['Morning','Afternoon','Night'][i%3]})),
  'customer-outstanding-summary':()=>CUSTOMERS.map(c=>({customer_name:c.name,total_invoiced:c.outstanding_amount*4,total_paid:c.outstanding_amount*3,outstanding_amount:c.outstanding_amount})),
  'customer-outstanding-summary-with-line-items':()=>CUSTOMERS.flatMap((c,ci)=>ITEMS.slice(0,2).map((it,ii)=>({customer_name:c.name,invoice_no:`INV-${100+ci*2+ii}`,item_name:it.name,line_amount:it.rate*10}))),
  'customer-outstanding-aging-report':()=>['0-30 Days','31-60 Days','61-90 Days','90+ Days'].map((b,i)=>({aging_bucket:b,customer_count:8-i*2,amount:300000-i*60000})),
  'customer-payment-register':()=>D12.map((d,i)=>({payment_date:d,customer_name:CUSTOMERS[i%8].name,invoice_no:`INV-${100+i}`,payment_amount:20000+i*5000,mode:['NEFT','RTGS','Cheque','UPI'][i%4]})),
  'customer-payment-register-with-linked-invoice-details':()=>CUSTOMERS.map((c,i)=>({customer_name:c.name,invoice_no:`INV-${100+i}`,invoice_amount:c.outstanding_amount*2,payment_amount:c.outstanding_amount*1.5,balance:c.outstanding_amount*0.5})),
  'customer-invoice-register':()=>D12.map((d,i)=>({invoice_date:d,customer_name:CUSTOMERS[i%8].name,invoice_no:`INV-${100+i}`,invoice_amount:40000+i*12000,status:['Paid','Partial','Unpaid'][i%3]})),
  'customer-invoice-register-with-line-items':()=>ITEMS.map((it,i)=>({item_name:it.name,invoice_no:`INV-${110+i}`,qty:10+i*5,rate:it.rate,amount:it.rate*(10+i*5)})),
  'customer-debit-note-register':()=>CUSTOMERS.slice(0,5).map((c,i)=>({customer_name:c.name,debit_note_no:`DN-${10+i}`,date:'2026-05-15',reason:'Quality Issue',debit_amount:5000+i*2000})),
  'customer-ledger-summary':()=>CUSTOMERS.map((c,i)=>({customer_name:c.name,opening_balance:i*10000,total_invoiced:c.outstanding_amount*3,total_received:c.outstanding_amount*2.5,balance:c.outstanding_amount})),
  'customer-ledger-detailed':()=>D14.map((d,i)=>({transaction_date:d,customer_name:CUSTOMERS[i%8].name,type:i%2===0?'Invoice':'Payment',amount:30000+i*8000,running_balance:100000+i*5000})),
  'customer-order-conversion-summary':()=>[{status:'Converted',count:62},{status:'Pending',count:18},{status:'Cancelled',count:5}],
  'work-order-vs-invoice-vs-payment-summary':()=>CUSTOMERS.map((c,i)=>({customer_name:c.name,work_order_amount:c.outstanding_amount*4,invoice_amount:c.outstanding_amount*3.5,payment_amount:c.outstanding_amount*3})),
  'customer-wise-sales-summary':()=>CUSTOMERS.map((c,i)=>({customer_name:c.name,order_count:5+i*3,sales_amount:c.outstanding_amount*4})),
  'customer-wise-pending-delivery-summary':()=>CUSTOMERS.slice(0,5).map((c,i)=>({customer_name:c.name,pending_orders:i+1,pending_qty:20+i*15,pending_value:c.outstanding_amount})),
  'invoices-due-this-month':()=>D8.map((d,i)=>({due_date:d,customer_name:CUSTOMERS[i%8].name,invoice_no:`INV-${120+i}`,amount:25000+i*8000,days_overdue:i*3})),
  'customer-work-order-line-item-report':()=>ITEMS.map((it,i)=>({item_name:it.name,work_order_no:`WO-2024-00${(i%6)+1}`,customer_name:CUSTOMERS[i%8].name,qty:10+i*5,rate:it.rate})),
  'customer-invoice-line-item-report':()=>ITEMS.map((it,i)=>({item_name:it.name,invoice_no:`INV-${100+i}`,qty:10+i*5,rate:it.rate,amount:it.rate*(10+i*5)})),
  'dispatch-register':()=>D12.map((d,i)=>({dispatch_date:d,customer_name:CUSTOMERS[i%8].name,challan_no:`DC-${100+i}`,item_name:ITEMS[i%8].name,qty:10+i*5})),
  'customer-inward-grn-report':()=>MATERIALS.map((m,i)=>({material_name:m.name,grn_no:`GRN-${100+i}`,customer_name:CUSTOMERS[i%8].name,qty:100+i*50,date:'2026-05-20'})),
  'customer-gst-sales-summary':()=>['7308','7307','7326','8483','8484'].map((h,i)=>({hsn_code:h,description:'Iron & Steel',taxable_amount:100000+i*50000,gst_rate:'18%',gst_amount:18000+i*9000,total:118000+i*59000})),
  'supplier-po-register':()=>D10.map((d,i)=>({po_date:d,supplier_name:SUPPLIERS[i%5].name,po_no:`PO-${100+i}`,po_amount:40000+i*15000,status:['Open','Partial','Closed'][i%3]})),
  'supplier-po-line-item-report':()=>MATERIALS.map((m,i)=>({material_name:m.name,po_no:`PO-${100+i}`,supplier_name:SUPPLIERS[i%5].name,qty:200+i*100,rate:50+i*20})),
  'supplier-grn-line-item-report':()=>MATERIALS.map((m,i)=>({material_name:m.name,grn_no:`GRN-${200+i}`,received_qty:200+i*80,accepted_qty:190+i*80,rejected_qty:10})),
  'supplier-invoice-register':()=>D10.map((d,i)=>({invoice_date:d,supplier_name:SUPPLIERS[i%5].name,invoice_no:`SINV-${100+i}`,invoice_amount:45000+i*12000,status:['Paid','Partial','Unpaid'][i%3]})),
  'supplier-invoice-register-with-line-items':()=>ITEMS.map((it,i)=>({item_name:it.name,invoice_no:`SINV-${110+i}`,qty:20+i*5,rate:it.rate*0.6,amount:it.rate*0.6*(20+i*5)})),
  'supplier-payment-register':()=>D10.map((d,i)=>({payment_date:d,supplier_name:SUPPLIERS[i%5].name,payment_amount:40000+i*10000,mode:['NEFT','RTGS','Cheque'][i%3]})),
  'supplier-outstanding-summary':()=>SUPPLIERS.map((s,i)=>({supplier_name:s.name,total_invoiced:150000+i*40000,total_paid:120000+i*35000,outstanding_amount:30000+i*5000})),
  'supplier-outstanding-aging-report':()=>['0-30 Days','31-60 Days','61-90 Days','90+ Days'].map((b,i)=>({aging_bucket:b,supplier_count:5-i,amount:120000-i*25000})),
  'supplier-ledger-summary':()=>SUPPLIERS.map((s,i)=>({supplier_name:s.name,opening:i*5000,purchases:150000+i*30000,payments:130000+i*28000,balance:20000+i*2000})),
  'supplier-ledger-detailed':()=>D12.map((d,i)=>({transaction_date:d,supplier_name:SUPPLIERS[i%5].name,type:i%2===0?'Invoice':'Payment',amount:25000+i*6000})),
  'material-purchase-summary':()=>MATERIALS.map((m,i)=>({material_name:m.name,total_qty:500+i*200,total_amount:50000+i*20000,avg_rate:50+i*10,suppliers_count:2+i%3})),
  'material-wise-purchase-register':()=>MATERIALS.map((m,i)=>({material_name:m.name,po_count:3+i,total_qty:300+i*100,total_amount:30000+i*10000})),
  'supplier-gst-purchase-register':()=>['7208','7209','7210','7211'].map((h,i)=>({hsn_code:h,taxable_amount:100000+i*30000,gst_rate:'18%',gst_amount:18000+i*5400,total:118000+i*35400})),
  'vendor-po-register':()=>D10.map((d,i)=>({po_date:d,vendor_name:VENDORS[i%5].name,po_no:`VPO-${100+i}`,po_amount:20000+i*8000,status:['Open','Partial','Closed'][i%3]})),
  'vendor-po-line-item-report':()=>ITEMS.map((it,i)=>({item_name:it.name,po_no:`VPO-${100+i}`,vendor_name:VENDORS[i%5].name,qty:10+i*3,rate:it.rate*0.4})),
  'vendor-outward-grn-register':()=>D10.map((d,i)=>({dispatch_date:d,vendor_name:VENDORS[i%5].name,challan_no:`VDC-${100+i}`,qty:20+i*5,material:MATERIALS[i%7].name})),
  'vendor-inward-grn-register':()=>MATERIALS.map((m,i)=>({material_name:m.name,vendor_name:VENDORS[i%5].name,grn_no:`VGRN-${100+i}`,qty:30+i*10,date:'2026-05-18'})),
  'vendor-invoice-register':()=>D10.map((d,i)=>({invoice_date:d,vendor_name:VENDORS[i%5].name,invoice_no:`VINV-${100+i}`,invoice_amount:18000+i*5000,status:i%2===0?'Paid':'Unpaid'})),
  'vendor-invoice-register-with-line-items':()=>ITEMS.map((it,i)=>({item_name:it.name,invoice_no:`VINV-${110+i}`,qty:5+i*2,rate:it.rate*0.35,amount:it.rate*0.35*(5+i*2)})),
  'vendor-payment-register':()=>D10.map((d,i)=>({payment_date:d,vendor_name:VENDORS[i%5].name,payment_amount:15000+i*4000,mode:'NEFT'})),
  'vendor-outstanding-summary':()=>VENDORS.map((v,i)=>({vendor_name:v.name,total_invoiced:80000+i*15000,total_paid:65000+i*13000,outstanding_amount:15000+i*2000})),
  'vendor-outstanding-aging-report':()=>['0-30 Days','31-60 Days','61-90 Days','90+ Days'].map((b,i)=>({aging_bucket:b,vendor_count:5-i,amount:60000-i*12000})),
  'vendor-ledger-summary':()=>VENDORS.map((v,i)=>({vendor_name:v.name,invoices:80000+i*10000,payments:65000+i*9000,balance:15000+i*1000})),
  'vendor-ledger-detailed':()=>D10.map((d,i)=>({transaction_date:d,vendor_name:VENDORS[i%5].name,type:i%2===0?'Invoice':'Payment',amount:12000+i*3000})),
  'vendor-job-work-pending-report':()=>VENDORS.map((v,i)=>({vendor_name:v.name,pending_jobs:2+i,pending_qty:20+i*10,pending_value:15000+i*5000,avg_days:5+i*3})),
  'vendor-wip-at-vendor-report':()=>VENDORS.map((v,i)=>({vendor_name:v.name,wip_jobs:1+i,wip_qty:10+i*5,wip_value:10000+i*3000})),
  'work-order-vs-vendor-po-vs-grn-vs-invoice-summary':()=>VENDORS.map((v,i)=>({vendor_name:v.name,wo_amount:80000+i*10000,po_amount:75000+i*9000,grn_amount:70000+i*8000,invoice_amount:65000+i*7000})),
  'vendor-delay-turnaround-report':()=>VENDORS.map((v,i)=>({vendor_name:v.name,total_jobs:15+i*5,on_time:12+i*4,delayed:3+i,avg_days:8+i*2})),
  'vendor-gst-purchase-register':()=>['7308','7307','8483'].map((h,i)=>({hsn_code:h,taxable_amount:80000+i*20000,gst_rate:'18%',gst_amount:14400+i*3600})),
  'work-order-status-summary':()=>[{status:'Open',count:12},{status:'In Progress',count:24},{status:'Completed',count:48},{status:'On Hold',count:4},{status:'Cancelled',count:2}],
  'production-log-register':()=>D14.map((d,i)=>({date:d,machine_name:MACHINES[i%6].machine_name,item_name:ITEMS[i%8].name,qty_produced:40+i*8,operator:EMPLOYEES[i%7].name,shift:['Morning','Afternoon','Night'][i%3]})),
  'production-output-summary':()=>D14.map((d,i)=>({date:d,planned_qty:200+i*10,output_qty:180+i*9,rejection_qty:5+i%5})),
  'production-wip-summary':()=>WORKORDERS.filter(w=>w.status==='In Progress').map((w,i)=>({work_order_no:w.wo_number,item_name:w.item_name,total_qty:w.qty,completed_qty:w.completed_qty,wip_qty:w.qty-w.completed_qty,wip_value:(w.qty-w.completed_qty)*1500})),
  'schedule-vs-actual-production-report':()=>D10.map((d,i)=>({date:d,scheduled_qty:200+i*15,actual_qty:185+i*14,variance:-15+i})),
  'machine-utilization-from-production-logs':()=>MACHINES.map((m,i)=>({machine_name:m.machine_name,available_hrs:160,utilized_hrs:130+i*5,utilization_pct:Math.round((130+i*5)/160*100)})),
  'workflow-step-pending-report':()=>['Cutting','Welding','Drilling','Grinding','Painting','Assembly'].map((s,i)=>({step_name:s,pending_count:8-i,oldest_pending_days:3+i*2,total_value:40000-i*5000})),
  'qc-rejection-report':()=>['Dimension OOT','Surface Defect','Material Issue','Welding Defect','Wrong Grade'].map((r,i)=>({rejection_reason:r,rejected_qty:15-i*2,rejection_value:15000-i*2000,percentage:10-i})),
  'machine-master-register':()=>['CNC','VMC','Lathe','Drill','Grinder','Welder'].map((t,i)=>({machine_type:t,count:2+i%3,active:1+i%3,under_maintenance:i%3===0?1:0})),
  'instrument-calibration-due-report':()=>['Vernier Caliper','Micrometer','Height Gauge','Dial Indicator','Torque Wrench'].map((n,i)=>({instrument_name:n,last_calibrated:'2026-04-01',due_date:'2026-06-01',days_overdue:i*5-5,status:i===0?'Overdue':i===1?'Due':'OK'})),
  'machine-service-register':()=>D10.map((d,i)=>({service_date:d,machine_name:MACHINES[i%6].machine_name,service_type:['Preventive','Breakdown','Annual'][i%3],service_cost:5000+i*2000,vendor:VENDORS[i%5].name})),
  'machine-service-register-with-line-items':()=>['Labour','Spare Parts','Consumables','External Service'].map((p,i)=>({part_name:p,machine_name:MACHINES[i%6].machine_name,qty:1+i,rate:2000+i*1000,cost:2000+i*1000})),
  'calibration-register':()=>['Vernier','Micrometer','Gauge Block','Ring Gauge'].map((n,i)=>({instrument_name:n,calibration_count:2+i,last_done:'2026-03-15',agency:'NABL Lab',cost:1000+i*500})),
  'machine-vendor-invoice-register':()=>D8.map((d,i)=>({invoice_date:d,vendor_name:VENDORS[i%5].name,invoice_no:`MVINV-${100+i}`,invoice_amount:8000+i*3000})),
  'machine-vendor-payment-register':()=>D8.map((d,i)=>({payment_date:d,vendor_name:VENDORS[i%5].name,payment_amount:8000+i*3000,mode:'NEFT'})),
  'employee-master-register':()=>DEPTS.map((d,i)=>({department:d.name,employee_count:4+i*2,active:3+i*2,on_leave:1})),
  'attendance-monthly-summary':()=>MONTHS.map((m,i)=>({month:m,working_days:25,present_days:22+i%3,absent_days:3-i%3,leave_days:i%2})),
  'attendance-detailed-register':()=>D14.map((d,i)=>({date:d,present_count:30+i%5,absent_count:3-i%3,leave_count:i%2,total_strength:35})),
  'overtime-register':()=>EMPLOYEES.map((e,i)=>({employee_name:e.name,department:e.department,ot_hours:8+i*4,ot_rate:100+i*10,ot_amount:(8+i*4)*(100+i*10)})),
  'payroll-summary':()=>DEPTS.map((d,i)=>({department:d.name,employee_count:4+i*2,gross_salary:120000+i*40000,deductions:12000+i*4000,net_salary:108000+i*36000})),
  'payroll-detailed-sheet':()=>EMPLOYEES.map((e,i)=>({employee_name:e.name,department:e.department,basic:e.salary,hra:e.salary*0.4,allowances:e.salary*0.2,deductions:e.salary*0.1,net_salary:e.salary*1.5})),
  'salary-advance-register':()=>EMPLOYEES.slice(0,4).map((e,i)=>({employee_name:e.name,advance_date:'2026-05-01',advance_amount:5000+i*2000,recovered:2000+i*1000,balance:3000+i*1000})),
  'advance-recovery-report':()=>D6.map((d,i)=>({recovery_date:d,employee_name:EMPLOYEES[i%7].name,recovered_amount:2000+i*500,balance:6000-i*500})),
  'rr-request-register':()=>DEPTS.map((d,i)=>({department:d.name,request_count:5+i*2,approved:4+i,pending:1+i%2,rejected:i%2})),
  'rr-request-item-register':()=>MATERIALS.map((m,i)=>({material_name:m.name,requested_qty:100+i*50,approved_qty:90+i*50,department:DEPTS[i%6].name,status:i%3===0?'Pending':'Approved'})),
  'approval-queue-aging-report':()=>['0-3 Days','4-7 Days','8-14 Days','15+ Days'].map((b,i)=>({aging_bucket:b,count:12-i*3,value:60000-i*12000})),
  'request-vs-po-coverage-report':()=>MATERIALS.map((m,i)=>({material_name:m.name,requested_qty:200+i*50,po_qty:180+i*50,coverage_pct:90+i%5,gap:20})),
  'rr-po-register':()=>D8.map((d,i)=>({po_date:d,po_no:`RRPO-${100+i}`,material:MATERIALS[i%7].name,po_amount:15000+i*3000,status:i%2===0?'Open':'Closed'})),
  'rr-invoice-register':()=>D8.map((d,i)=>({invoice_date:d,invoice_no:`RRINV-${100+i}`,supplier_name:SUPPLIERS[i%5].name,invoice_amount:15000+i*3000})),
  'rr-payment-register':()=>D6.map((d,i)=>({payment_date:d,supplier_name:SUPPLIERS[i%5].name,payment_amount:15000+i*3000,mode:'NEFT'})),
  'request-to-closure-summary':()=>DEPTS.map((d,i)=>({department:d.name,total_requests:10+i*3,closed:8+i*3,avg_closure_days:5+i,pending:2})),
  'stock-summary':()=>MATERIALS.map((m,i)=>({material_name:m.name,uom:m.uom,opening_stock:m.current_stock+200,received:500+i*100,consumed:400+i*80,current_stock:m.current_stock,reorder_level:m.reorder_level,status:m.current_stock>m.reorder_level?'OK':'Low'})),
}

function ok(data) { return NextResponse.json({ success: true, data }) }
function okList(arr) { return NextResponse.json({ success: true, data: arr, total: arr.length }) }

function getPath(params) { const p = params?.path; return Array.isArray(p) ? p : [] }

export async function GET(request, { params }) {
  const resolvedParams = await params
  const path = getPath(resolvedParams)
  const url = new URL(request.url)

  // AUTH
  if (path[0]==='auth' && path[1]==='me') {
    return NextResponse.json({ success: true, user: MOCK_USER })
  }
  if (path[0]==='auth' && path[1]==='bootstrap-status') {
    return ok({
      bootstrap_required: false,
      registration_enabled: false,
      next_company_id: 2
    })
  }
  if (path[0]==='auth' && path[1]==='companies') return NextResponse.json({ success:true, data:[{id:1,name:'EkosERP Demo'}] })


  // DASHBOARD
  if (path[0] === 'dashboard' && path[1] === 'overview') {
    const dept = url.searchParams.get('department') || 'All'
    const bucket = (amount, count) => ({ amount, count })

    const isAll = dept === 'All'
    const isAccounts = dept === 'Accounts' || isAll
    const isProduction = dept === 'Production' || isAll
    const isQuality = dept === 'Quality' || isAll
    const isStores = dept === 'Stores' || isAll
    const isMaintenance = dept === 'Maintenance' || isAll
    const isSupplier = dept === 'Supplier' || isAll
    const isVendor = dept === 'Vendor' || isAll

    const PROFILES = {
      All: { wo: 4, rec: 1054000, pay: 318000, comp: 87.5, rrisk: 356000, prisk: 218000, pdel: 2 },
      Production: { wo: 4, rec: 0, pay: 0, comp: 87.5, rrisk: 0, prisk: 0, pdel: 2 },
      Quality: { wo: 0, rec: 0, pay: 0, comp: 94.0, rrisk: 0, prisk: 0, pdel: 0 },
      Accounts: { wo: 0, rec: 1054000, pay: 318000, comp: 73.0, rrisk: 356000, prisk: 218000, pdel: 0 },
      HR: { wo: 0, rec: 0, pay: 0, comp: 0, rrisk: 0, prisk: 0, pdel: 0 },
      Stores: { wo: 0, rec: 0, pay: 0, comp: 0, rrisk: 0, prisk: 0, pdel: 0 },
      Maintenance: { wo: 0, rec: 0, pay: 96000, comp: 0, rrisk: 0, prisk: 96000, pdel: 0 },
      Supplier: { wo: 0, rec: 0, pay: 182000, comp: 0, rrisk: 0, prisk: 182000, pdel: 0 },
      Vendor: { wo: 0, rec: 0, pay: 93000, comp: 0, rrisk: 0, prisk: 93000, pdel: 0 },
    }

    const ATTENTION = {
      All: [
        { key: 'overdue_invoices', title: 'Overdue Invoices', value: 8, tone: 'danger', description: '8 customer invoices totalling Rs 3.56L are already past due date.' },
        { key: 'low_stock', title: 'Low Stock Items', value: 2, tone: 'warning', description: 'MS Plate 5mm and Bearing 6205 are below their comfort stock level.' },
        { key: 'calibration_due', title: 'Calibration Due', value: 2, tone: 'warning', description: 'Vernier Caliper is overdue and Micrometer is due this week.' },
        { key: 'amc_overdue', title: 'AMC Overdue', value: 1, tone: 'danger', description: 'CNC Lathe 1 AMC is 26 days overdue and needs immediate closure.' },
      ],
      Production: [
        { key: 'wip_delayed', title: 'Delayed WIP', value: 2, tone: 'danger', description: 'WO-2024-001 and WO-2024-004 are behind their expected completion windows.' },
        { key: 'machine_idle', title: 'Machine Capacity Risk', value: 1, tone: 'warning', description: 'Lathe 2 is unavailable, forcing extra load onto the remaining line.' },
        { key: 'delivery_risk', title: 'Delivery Risk', value: 3, tone: 'danger', description: 'Three open jobs are close to delivery but are not ready for dispatch yet.' },
        { key: 'material_risk', title: 'Material Constraint', value: 2, tone: 'warning', description: 'Raw material availability is tight on plate and bearing lines.' },
      ],
      Quality: [
        { key: 'rejection_high', title: 'High Rejection Drivers', value: 3, tone: 'danger', description: 'Dimension OOT, surface defect, and material issue are driving most losses.' },
        { key: 'calibration_due', title: 'Calibration Overdue', value: 1, tone: 'danger', description: 'Vernier Caliper is overdue and can distort inspection confidence.' },
        { key: 'calibration_soon', title: 'Calibration Due Soon', value: 2, tone: 'warning', description: 'Micrometer and Height Gauge need attention inside the next 10 days.' },
        { key: 'inspection_pending', title: 'Pending Inspections', value: 4, tone: 'warning', description: 'Incoming lots are waiting for quality clearance before release to production.' },
      ],
      Accounts: [
        { key: 'overdue_invoices', title: 'Overdue Collections', value: 8, tone: 'danger', description: 'Patel Works and Global Metals need immediate collection follow-up.' },
        { key: 'payable_due', title: 'Payables Due Today', value: 3, tone: 'warning', description: 'Steel World, Alloy Hub, and Precision Parts are due this week.' },
        { key: 'gst_filing', title: 'GST Filing Window', value: 1, tone: 'warning', description: 'Current turnover mix needs closing checks before the next filing cycle.' },
        { key: 'cash_gap', title: 'Cash Gap Risk', value: 'Rs 1.38L', tone: 'danger', description: 'Collections are lagging behind outgoing obligations in the next 10 days.' },
      ],
      HR: [
        { key: 'attendance_low', title: 'Low Attendance', value: 3, tone: 'warning', description: 'Three employees are absent without prior leave mapping.' },
        { key: 'overtime_high', title: 'Overtime Pressure', value: 4, tone: 'warning', description: 'Four operators crossed the healthy overtime limit this month.' },
        { key: 'advance_pending', title: 'Advance Recovery', value: 'Rs 25,000', tone: 'warning', description: 'Salary advances remain open across three employees.' },
        { key: 'payroll_due', title: 'Payroll Processing', value: 1, tone: 'danger', description: 'Monthly payroll is nearing closure and still needs final review.' },
      ],
      Stores: [
        { key: 'low_stock', title: 'Low Stock', value: 2, tone: 'danger', description: 'Plate and bearing lines are below reorder comfort band.' },
        { key: 'pending_grn', title: 'Pending GRN', value: 3, tone: 'warning', description: 'Three receipts are physically in but not yet posted in the system.' },
        { key: 'rr_pending', title: 'Pending Requests', value: 5, tone: 'warning', description: 'Internal requisitions are aging in approval and issue queues.' },
        { key: 'audit_due', title: 'Stock Audit Window', value: 1, tone: 'warning', description: 'Cycle count closure is due to keep stock trust intact.' },
      ],
      Maintenance: [
        { key: 'amc_overdue', title: 'AMC Overdue', value: 1, tone: 'danger', description: 'CNC Lathe 1 is outside AMC protection.' },
        { key: 'machine_down', title: 'Machine Down', value: 1, tone: 'danger', description: 'Lathe 2 is under repair and affecting routing flexibility.' },
        { key: 'calibration_due', title: 'Calibration Impact', value: 3, tone: 'warning', description: 'Inspection tooling and upkeep tasks are both nearing escalation.' },
        { key: 'service_pending', title: 'Service Backlog', value: 2, tone: 'warning', description: 'Preventive service closure is slipping this week.' },
      ],
      Supplier: [
        { key: 'payment_exposure', title: 'Supplier Exposure', value: 'Rs 1.82L', tone: 'danger', description: 'Open supplier liability is concentrated in two steel partners.' },
        { key: 'grn_gap', title: 'PO to GRN Gap', value: 3, tone: 'warning', description: 'Material has been ordered but not yet fully landed or posted.' },
        { key: 'late_invoices', title: 'Late Supplier Bills', value: 2, tone: 'warning', description: 'Invoice matching is lagging for recent high-value receipts.' },
        { key: 'material_dependency', title: 'Single-Source Risk', value: 2, tone: 'warning', description: 'Key raw materials depend heavily on one active supplier each.' },
      ],
      Vendor: [
        { key: 'vendor_wip', title: 'Vendor WIP', value: 'Rs 78,000', tone: 'danger', description: 'Work is sitting outside the plant longer than planned.' },
        { key: 'delay_turnaround', title: 'Delay Trend', value: 3, tone: 'warning', description: 'Three vendor lanes are stretching turnaround beyond the target cycle.' },
        { key: 'pending_jobs', title: 'Pending Job Work', value: 14, tone: 'warning', description: 'Open outsourced operations need closer release and follow-up discipline.' },
        { key: 'invoice_gap', title: 'Vendor Billing Gap', value: 2, tone: 'warning', description: 'Completed outside work is not yet fully reconciled to invoices.' },
      ],
    }

    const INSIGHTS = {
      Production: {
        heading: 'Production control board',
        description: 'Track output, schedule adherence, and bottlenecks together so shop-floor action stays tied to delivery risk.',
        kpis: [
          { label: 'Scheduled today', value: '14 jobs', helper: '3 jobs are still not started.' },
          { label: 'Yesterday output', value: '394 / 450 pcs', helper: '87.5% completion against plan.' },
          { label: 'Active machines', value: '5 / 6', helper: 'One line is under maintenance.' },
          { label: 'WIP value', value: 'Rs 2.35L', helper: 'Capital currently tied up on the floor.' },
        ],
        charts: [
          {
            key: 'production-trend',
            kicker: 'Trend',
            title: 'Output vs plan',
            description: 'Seven-day production execution against the planned load.',
            type: 'line',
            xKey: 'day',
            series: [
              { key: 'planned', label: 'Planned', color: '#94a3b8' },
              { key: 'actual', label: 'Actual', color: '#15803d' },
            ],
            rows: [
              { day: 'Mon', planned: 430, actual: 402 },
              { day: 'Tue', planned: 450, actual: 394 },
              { day: 'Wed', planned: 460, actual: 438 },
              { day: 'Thu', planned: 420, actual: 405 },
              { day: 'Fri', planned: 470, actual: 441 },
              { day: 'Sat', planned: 390, actual: 356 },
              { day: 'Sun', planned: 280, actual: 244 },
            ],
          },
          {
            key: 'production-wip',
            kicker: 'Breakdown',
            title: 'WIP by process step',
            description: 'Where open work is currently stacking up.',
            type: 'bar',
            xKey: 'step',
            series: [{ key: 'jobs', label: 'Open jobs', color: '#0f766e' }],
            rows: [
              { step: 'Cutting', jobs: 6 },
              { step: 'Welding', jobs: 4 },
              { step: 'Machining', jobs: 5 },
              { step: 'Grinding', jobs: 3 },
              { step: 'Assembly', jobs: 7 },
            ],
          },
        ],
        table_title: 'Priority work orders',
        headers: ['WO No', 'Customer', 'Item', 'Progress', 'Status', 'Due Date'],
        rows: WORKORDERS.map((w) => ({
          col1: w.wo_number,
          col2: w.customer_name,
          col3: w.item_name,
          col4: `${w.completed_qty}/${w.qty}`,
          col5: w.status,
          col6: w.due_date,
        })),
      },
      Quality: {
        heading: 'Quality control board',
        description: 'Focus on rejection drivers, inspection throughput, and instrument readiness so quality action remains concrete.',
        kpis: [
          { label: 'Inspections today', value: '6', helper: '4 incoming lots still pending clearance.' },
          { label: 'Pass rate', value: '94.0%', helper: 'Current in-process acceptance rate.' },
          { label: 'Rejection value', value: 'Rs 54,000', helper: 'Month-to-date material and process loss.' },
          { label: 'Calibration due', value: '3', helper: 'One overdue and two near due instruments.' },
        ],
        charts: [
          {
            key: 'quality-trend',
            kicker: 'Trend',
            title: 'Daily inspection outcome',
            description: 'Passed quantity against rejected quantity for the last week.',
            type: 'line',
            xKey: 'day',
            series: [
              { key: 'passed', label: 'Passed', color: '#15803d' },
              { key: 'rejected', label: 'Rejected', color: '#dc2626' },
            ],
            rows: [
              { day: 'Mon', passed: 118, rejected: 6 },
              { day: 'Tue', passed: 121, rejected: 5 },
              { day: 'Wed', passed: 116, rejected: 8 },
              { day: 'Thu', passed: 124, rejected: 4 },
              { day: 'Fri', passed: 119, rejected: 7 },
              { day: 'Sat', passed: 110, rejected: 9 },
              { day: 'Sun', passed: 96, rejected: 5 },
            ],
          },
          {
            key: 'quality-loss',
            kicker: 'Breakdown',
            title: 'Rejection reason mix',
            description: 'The reasons currently driving most quality loss.',
            type: 'pie',
            xKey: 'reason',
            series: [{ key: 'qty', label: 'Rejected qty' }],
            rows: [
              { reason: 'Dimension OOT', qty: 15 },
              { reason: 'Surface Defect', qty: 13 },
              { reason: 'Material Issue', qty: 11 },
              { reason: 'Welding Defect', qty: 9 },
              { reason: 'Wrong Grade', qty: 7 },
            ],
          },
        ],
        table_title: 'Rejection summary',
        headers: ['Reason', 'Qty', 'Value', 'Share', 'Machine', 'Priority'],
        rows: [
          { col1: 'Dimension OOT', col2: '15', col3: 'Rs 15,000', col4: '10%', col5: 'CNC Lathe 1', col6: 'High' },
          { col1: 'Surface Defect', col2: '13', col3: 'Rs 13,000', col4: '8.7%', col5: 'VMC 3-Axis', col6: 'Medium' },
          { col1: 'Material Issue', col2: '11', col3: 'Rs 11,000', col4: '7.3%', col5: 'Multiple', col6: 'High' },
          { col1: 'Welding Defect', col2: '9', col3: 'Rs 9,000', col4: '6.0%', col5: 'Welding Unit', col6: 'Medium' },
          { col1: 'Wrong Grade', col2: '7', col3: 'Rs 7,000', col4: '4.7%', col5: 'Stores', col6: 'Low' },
        ],
      },
      Accounts: {
        heading: 'Accounts and cash board',
        description: 'Show collections, outgoing obligations, and aging pressure together so finance action is tied to near-term liquidity.',
        kpis: [
          { label: 'Receivables', value: 'Rs 10.54L', helper: 'Total open customer dues.' },
          { label: 'Overdue 30+ days', value: 'Rs 3.56L', helper: 'Receivables needing stronger collection action.' },
          { label: 'Payables', value: 'Rs 3.18L', helper: 'Open outgoing liability across suppliers and vendors.' },
          { label: 'Collection efficiency', value: '73%', helper: 'Current realized cash against billed value.' },
        ],
        charts: [
          {
            key: 'accounts-cash',
            kicker: 'Trend',
            title: 'Daily cash movement',
            description: 'Incoming collections vs outgoing payments across the current week.',
            type: 'line',
            xKey: 'day',
            series: [
              { key: 'collections', label: 'Collections', color: '#1d4ed8' },
              { key: 'payments', label: 'Payments', color: '#dc2626' },
            ],
            rows: [
              { day: 'Mon', collections: 82000, payments: 54000 },
              { day: 'Tue', collections: 76000, payments: 68000 },
              { day: 'Wed', collections: 91000, payments: 47000 },
              { day: 'Thu', collections: 65000, payments: 72000 },
              { day: 'Fri', collections: 108000, payments: 52000 },
              { day: 'Sat', collections: 58000, payments: 36000 },
            ],
          },
          {
            key: 'accounts-aging',
            kicker: 'Breakdown',
            title: 'Receivable aging buckets',
            description: 'Where overdue exposure is concentrated today.',
            type: 'bar',
            xKey: 'bucket',
            series: [{ key: 'amount', label: 'Amount', color: '#2563eb' }],
            rows: [
              { bucket: 'Due today', amount: 125000 },
              { bucket: '1-30', amount: 213000 },
              { bucket: '31-60', amount: 98000 },
              { bucket: '60+', amount: 45000 },
            ],
          },
        ],
        table_title: 'Top overdue customers',
        headers: ['Customer', 'Outstanding', 'Aging', 'City', 'Status', 'Action'],
        rows: [...CUSTOMERS]
          .sort((a, b) => b.outstanding_amount - a.outstanding_amount)
          .map((c) => ({
            col1: c.name,
            col2: `Rs ${c.outstanding_amount.toLocaleString('en-IN')}`,
            col3: '30+ Days',
            col4: c.city,
            col5: 'Active',
            col6: 'Follow Up',
          })),
      },
      HR: {
        heading: 'People and payroll board',
        description: 'Bring attendance, overtime, and payroll exposure into one view so labor decisions stay grounded.',
        kpis: [
          { label: 'Total employees', value: '7', helper: 'Current active workforce on record.' },
          { label: 'Present today', value: '6', helper: 'One absence is affecting shop-floor staffing.' },
          { label: 'Overtime MTD', value: '142 hrs', helper: 'Overtime pressure is concentrated in operations.' },
          { label: 'Advances open', value: 'Rs 25,000', helper: 'Recoveries pending across three employees.' },
        ],
        charts: [
          {
            key: 'hr-attendance',
            kicker: 'Breakdown',
            title: 'Attendance by department',
            description: 'Presence vs absence in the current operating day.',
            type: 'bar',
            xKey: 'department',
            series: [
              { key: 'present', label: 'Present', color: '#7c3aed' },
              { key: 'absent', label: 'Absent', color: '#f59e0b' },
            ],
            rows: [
              { department: 'Production', present: 2, absent: 0 },
              { department: 'Quality', present: 1, absent: 0 },
              { department: 'Accounts', present: 1, absent: 0 },
              { department: 'HR', present: 0, absent: 1 },
              { department: 'Stores', present: 1, absent: 0 },
              { department: 'Maintenance', present: 1, absent: 0 },
            ],
          },
          {
            key: 'hr-overtime',
            kicker: 'Trend',
            title: 'Weekly overtime hours',
            description: 'A seven-day look at overtime dependency.',
            type: 'line',
            xKey: 'day',
            series: [{ key: 'hours', label: 'Hours', color: '#7c3aed' }],
            rows: [
              { day: 'Mon', hours: 18 },
              { day: 'Tue', hours: 22 },
              { day: 'Wed', hours: 19 },
              { day: 'Thu', hours: 26 },
              { day: 'Fri', hours: 24 },
              { day: 'Sat', hours: 17 },
            ],
          },
        ],
        table_title: 'Employee summary',
        headers: ['Emp Code', 'Name', 'Dept', 'Today', 'OT (MTD)', 'Net Salary'],
        rows: EMPLOYEES.map((employee, index) => ({
          col1: employee.emp_code,
          col2: employee.name,
          col3: employee.department,
          col4: index === 3 ? 'Absent' : 'Present',
          col5: `${8 + index * 4} hrs`,
          col6: `Rs ${(employee.salary * 1.5).toLocaleString('en-IN')}`,
        })),
      },
      Stores: {
        heading: 'Stores and inventory board',
        description: 'Balance stock position, receipt flow, and request coverage so material control stays proactive.',
        kpis: [
          { label: 'Materials live', value: '7', helper: 'Tracked lines across raw material, spare, and consumable bins.' },
          { label: 'Low stock items', value: '2', helper: 'Replenishment is already due on critical items.' },
          { label: 'Stock value', value: 'Rs 12.40L', helper: 'Current estimated on-hand inventory value.' },
          { label: 'Pending RRs', value: '5', helper: 'Internal requisitions still waiting for movement.' },
        ],
        charts: [
          {
            key: 'stores-category',
            kicker: 'Breakdown',
            title: 'Stock value by category',
            description: 'Which inventory groups are carrying the highest value.',
            type: 'bar',
            xKey: 'category',
            series: [{ key: 'value', label: 'Value', color: '#0f766e' }],
            rows: [
              { category: 'Raw Material', value: 720000 },
              { category: 'Consumable', value: 210000 },
              { category: 'Spare', value: 145000 },
              { category: 'Tool', value: 165000 },
            ],
          },
          {
            key: 'stores-flow',
            kicker: 'Trend',
            title: 'Inward vs issue movement',
            description: 'Weekly material movement in and out of stores.',
            type: 'line',
            xKey: 'day',
            series: [
              { key: 'inward', label: 'Inward', color: '#0f766e' },
              { key: 'issues', label: 'Issues', color: '#ea580c' },
            ],
            rows: [
              { day: 'Mon', inward: 14, issues: 18 },
              { day: 'Tue', inward: 18, issues: 15 },
              { day: 'Wed', inward: 12, issues: 19 },
              { day: 'Thu', inward: 16, issues: 14 },
              { day: 'Fri', inward: 19, issues: 17 },
              { day: 'Sat', inward: 9, issues: 11 },
            ],
          },
        ],
        table_title: 'Current stock status',
        headers: ['Code', 'Material', 'Current Stock', 'Reorder Level', 'Status', 'Category'],
        rows: MATERIALS.map((material) => ({
          col1: material.code,
          col2: material.name,
          col3: `${material.current_stock} ${material.uom}`,
          col4: `${material.reorder_level} ${material.uom}`,
          col5: material.current_stock < material.reorder_level * 1.2 ? 'Low' : 'OK',
          col6: material.category,
        })),
      },
      Maintenance: {
        heading: 'Maintenance reliability board',
        description: 'Use this view to keep machine uptime, AMC, and service spend from drifting into production loss.',
        kpis: [
          { label: 'Machines tracked', value: '6', helper: 'Full active asset base under review.' },
          { label: 'Under repair', value: '1', helper: 'Lathe 2 is the current constrained asset.' },
          { label: 'AMC overdue', value: '1', helper: 'One critical line is outside protection.' },
          { label: 'Service spend MTD', value: 'Rs 31,000', helper: 'Current month external service burden.' },
        ],
        charts: [
          {
            key: 'maintenance-downtime',
            kicker: 'Breakdown',
            title: 'Downtime hours by machine',
            description: 'Where maintenance drag is accumulating.',
            type: 'bar',
            xKey: 'machine',
            series: [{ key: 'hours', label: 'Hours', color: '#ea580c' }],
            rows: [
              { machine: 'CNC 1', hours: 6 },
              { machine: 'VMC', hours: 3 },
              { machine: 'Drill', hours: 2 },
              { machine: 'Lathe 2', hours: 14 },
              { machine: 'Grinder', hours: 1 },
              { machine: 'Welder', hours: 2 },
            ],
          },
          {
            key: 'maintenance-cost',
            kicker: 'Trend',
            title: 'Weekly service cost',
            description: 'How maintenance spend is trending across recent weeks.',
            type: 'line',
            xKey: 'week',
            series: [{ key: 'cost', label: 'Cost', color: '#ea580c' }],
            rows: [
              { week: 'W1', cost: 8000 },
              { week: 'W2', cost: 6000 },
              { week: 'W3', cost: 9000 },
              { week: 'W4', cost: 12000 },
            ],
          },
        ],
        table_title: 'Machine status',
        headers: ['Code', 'Machine', 'Type', 'Status', 'Alert', 'Location'],
        rows: MACHINES.map((machine, index) => ({
          col1: machine.code,
          col2: machine.machine_name,
          col3: machine.type,
          col4: machine.status,
          col5: index === 0 ? 'AMC overdue 26d' : index === 3 ? 'Under repair' : 'OK',
          col6: machine.location,
        })),
      },
      Supplier: {
        heading: 'Supplier procurement board',
        description: 'Read supplier spend, liability, and receipt flow together so purchasing action stays tied to supply continuity.',
        kpis: [
          { label: 'Open supplier payables', value: 'Rs 1.82L', helper: 'Current liability across active supply partners.' },
          { label: 'Open POs', value: '7', helper: 'Three of them are still partially received.' },
          { label: 'Pending GRNs', value: '3', helper: 'Receipts landed but not fully posted in system.' },
          { label: 'Top material dependency', value: '2 items', helper: 'Two key raw materials are single-source sensitive.' },
        ],
        charts: [
          {
            key: 'supplier-flow',
            kicker: 'Trend',
            title: 'PO vs GRN vs invoice value',
            description: 'Weekly procurement funnel from order to billing.',
            type: 'line',
            xKey: 'week',
            series: [
              { key: 'po', label: 'PO Value', color: '#6d28d9' },
              { key: 'grn', label: 'GRN Value', color: '#0f766e' },
              { key: 'invoice', label: 'Invoice Value', color: '#dc2626' },
            ],
            rows: [
              { week: 'W1', po: 180000, grn: 142000, invoice: 118000 },
              { week: 'W2', po: 162000, grn: 138000, invoice: 124000 },
              { week: 'W3', po: 194000, grn: 151000, invoice: 136000 },
              { week: 'W4', po: 171000, grn: 149000, invoice: 128000 },
            ],
          },
          {
            key: 'supplier-outstanding',
            kicker: 'Breakdown',
            title: 'Outstanding by supplier',
            description: 'Which suppliers currently carry the most payment exposure.',
            type: 'bar',
            xKey: 'supplier',
            series: [{ key: 'amount', label: 'Outstanding', color: '#6d28d9' }],
            rows: [
              { supplier: 'Steel World', amount: 52000 },
              { supplier: 'Alloy Hub', amount: 43000 },
              { supplier: 'Prime Metals', amount: 35000 },
              { supplier: 'National Steel', amount: 28000 },
              { supplier: 'Bharat Alloys', amount: 24000 },
            ],
          },
        ],
        table_title: 'Supplier control view',
        headers: ['Supplier', 'Open PO Value', 'GRN Fill %', 'Outstanding', 'Primary Material', 'Action'],
        rows: [
          { col1: 'Steel World', col2: 'Rs 78,000', col3: '82%', col4: 'Rs 52,000', col5: 'MS Plate 5mm', col6: 'Follow up receipt' },
          { col1: 'Alloy Hub', col2: 'Rs 64,000', col3: '76%', col4: 'Rs 43,000', col5: 'Mild Steel Bar', col6: 'Close invoice match' },
          { col1: 'Prime Metals', col2: 'Rs 59,000', col3: '88%', col4: 'Rs 35,000', col5: 'Stainless Sheet', col6: 'Release payment plan' },
          { col1: 'National Steel', col2: 'Rs 41,000', col3: '69%', col4: 'Rs 28,000', col5: 'Hex Bolt M12', col6: 'Track landing' },
          { col1: 'Bharat Alloys', col2: 'Rs 35,000', col3: '91%', col4: 'Rs 24,000', col5: 'Bearing 6205', col6: 'Monitor dependency' },
        ],
      },
      Vendor: {
        heading: 'Vendor job-work board',
        description: 'Monitor outsourced operations, turnaround time, and WIP sitting at vendors so outside processing stays under control.',
        kpis: [
          { label: 'Open vendor payables', value: 'Rs 93,000', helper: 'Liability tied to outside processing partners.' },
          { label: 'Pending job-work lots', value: '14', helper: 'Open operations currently sitting with vendors.' },
          { label: 'WIP at vendor', value: 'Rs 78,000', helper: 'Estimated value not yet returned to plant.' },
          { label: 'Average delay', value: '9 days', helper: 'Turnaround stretch beyond expected cycle.' },
        ],
        charts: [
          {
            key: 'vendor-flow',
            kicker: 'Trend',
            title: 'VPO vs inward return vs invoice',
            description: 'Weekly outside-processing movement through the vendor funnel.',
            type: 'line',
            xKey: 'week',
            series: [
              { key: 'vpo', label: 'VPO Value', color: '#dc2626' },
              { key: 'returned', label: 'Returned Value', color: '#0f766e' },
              { key: 'invoiced', label: 'Invoiced Value', color: '#1d4ed8' },
            ],
            rows: [
              { week: 'W1', vpo: 82000, returned: 61000, invoiced: 54000 },
              { week: 'W2', vpo: 76000, returned: 58000, invoiced: 51000 },
              { week: 'W3', vpo: 91000, returned: 64000, invoiced: 57000 },
              { week: 'W4', vpo: 86000, returned: 62000, invoiced: 55000 },
            ],
          },
          {
            key: 'vendor-wip',
            kicker: 'Breakdown',
            title: 'WIP by vendor',
            description: 'Where the highest outside-processing load is sitting.',
            type: 'bar',
            xKey: 'vendor',
            series: [{ key: 'value', label: 'WIP Value', color: '#dc2626' }],
            rows: [
              { vendor: 'Precision Parts', value: 22000 },
              { vendor: 'Quality Tools', value: 16000 },
              { vendor: 'Fastener Hub', value: 12000 },
              { vendor: 'Machined Parts', value: 15000 },
              { vendor: 'Allied Works', value: 13000 },
            ],
          },
        ],
        table_title: 'Vendor execution view',
        headers: ['Vendor', 'Pending Jobs', 'WIP Value', 'Avg Delay', 'Invoice Status', 'Action'],
        rows: [
          { col1: 'Precision Parts', col2: '4', col3: 'Rs 22,000', col4: '7 days', col5: '1 invoice pending', col6: 'Follow up return' },
          { col1: 'Quality Tools', col2: '3', col3: 'Rs 16,000', col4: '9 days', col5: 'Matched', col6: 'Monitor cycle' },
          { col1: 'Fastener Hub', col2: '2', col3: 'Rs 12,000', col4: '6 days', col5: 'Invoice due', col6: 'Close billing' },
          { col1: 'Machined Parts', col2: '3', col3: 'Rs 15,000', col4: '11 days', col5: '2 invoices pending', col6: 'Escalate delay' },
          { col1: 'Allied Works', col2: '2', col3: 'Rs 13,000', col4: '10 days', col5: 'Matched', col6: 'Review turnaround' },
        ],
      },
    }

    const profile = PROFILES[dept] || PROFILES.All

    const summary = {
      active_work_orders: profile.wo,
      open_receivables_amount: profile.rec,
      open_payables_amount: profile.pay,
      yesterday_completion_rate: profile.comp,
      receivable_risk: profile.rrisk,
      payable_risk: profile.prisk,
      production_delay: profile.pdel,
    }

    const receivables = {
      buckets: {
        due_today: bucket(isAccounts ? 125000 : 0, isAccounts ? 5 : 0),
        overdue_1_30: bucket(isAccounts ? 213000 : 0, isAccounts ? 8 : 0),
        overdue_31_60: bucket(isAccounts ? 98000 : 0, isAccounts ? 4 : 0),
        overdue_60_plus: bucket(isAccounts ? 45000 : 0, isAccounts ? 3 : 0),
        unresolved: bucket(0, 0),
      },
      upcoming: isAccounts
        ? CUSTOMERS.slice(0, 3).map((customer, index) => ({
            id: index + 1,
            party_name: customer.name,
            document_number: `INV-${100 + index}`,
            external_number: `PO-${120 + index}`,
            amount: customer.outstanding_amount,
            due_date: '2026-05-30',
            days_until_due: 4 + index,
            document_type: 'Customer Invoice',
            payment_term_source: 'Invoice term',
            target_hash: 'customer-invoices',
          }))
        : [],
      overdue_30_plus: isAccounts
        ? CUSTOMERS.slice(3, 6).map((customer, index) => ({
            id: index + 4,
            party_name: customer.name,
            document_number: `INV-${110 + index}`,
            external_number: `WO-${202 + index}`,
            amount: Math.round(customer.outstanding_amount * 0.6),
            due_date: '2026-04-15',
            days_overdue: 37 + index * 5,
            document_type: 'Customer Invoice',
            payment_term_source: 'Customer master',
            target_hash: 'customer-invoices',
          }))
        : [],
      unresolved: [],
    }

    const payableCounterparties = [
      { party_name: 'Steel World', document_number: 'SINV-200', amount: 45000, kind: 'Supplier Invoice' },
      { party_name: 'Alloy Hub', document_number: 'SINV-201', amount: 60000, kind: 'Supplier Invoice' },
      { party_name: 'Precision Parts', document_number: 'VINV-300', amount: 28000, kind: 'Vendor Invoice' },
    ]

    const payables = {
      buckets: {
        due_today: bucket(isAccounts || isSupplier || isVendor || isMaintenance ? 68000 : 0, isAccounts || isSupplier || isVendor || isMaintenance ? 3 : 0),
        overdue_1_30: bucket(isAccounts || isSupplier || isVendor || isMaintenance ? 118000 : 0, isAccounts || isSupplier || isVendor || isMaintenance ? 5 : 0),
        overdue_31_60: bucket(isAccounts || isSupplier || isVendor ? 72000 : 0, isAccounts || isSupplier || isVendor ? 3 : 0),
        overdue_60_plus: bucket(isAccounts || isSupplier || isVendor ? 28000 : 0, isAccounts || isSupplier || isVendor ? 2 : 0),
        unresolved: bucket(0, 0),
      },
      upcoming: isAccounts || isSupplier || isVendor || isMaintenance
        ? payableCounterparties.map((entry, index) => ({
            id: index + 1,
            party_name: entry.party_name,
            document_number: entry.document_number,
            amount: entry.amount,
            due_date: '2026-05-29',
            days_until_due: 3 + index,
            document_type: entry.kind,
            payment_term_source: 'Invoice term',
            target_hash: index < 2 ? 'supplier-invoices' : 'vendor-invoices',
          }))
        : [],
      overdue_30_plus: isAccounts || isSupplier || isVendor
        ? [
            {
              id: 1,
              party_name: 'Prime Metals',
              document_number: 'SINV-214',
              amount: 38000,
              due_date: '2026-04-10',
              days_overdue: 42,
              document_type: 'Supplier Invoice',
              payment_term_source: 'Supplier master',
              target_hash: 'supplier-invoices',
            },
            {
              id: 2,
              party_name: 'Machined Parts',
              document_number: 'VINV-307',
              amount: 36000,
              due_date: '2026-04-04',
              days_overdue: 48,
              document_type: 'Vendor Invoice',
              payment_term_source: 'Vendor master',
              target_hash: 'vendor-invoices',
            },
          ]
        : [],
      unresolved: [],
    }

    const production = {
      yesterday: {
        scheduled_count: 12,
        completed_count: isProduction ? 10 : 0,
        planned_qty: 450,
        completed_qty: isProduction ? 394 : 0,
      },
      today_scheduled_count: isProduction ? 14 : 0,
      jobs_not_started_today_count: isProduction ? 3 : 0,
      delayed_schedule_count: isProduction ? 2 : 0,
      near_delivery_risk_count: isProduction ? 3 : 0,
      today_scheduled_jobs: isProduction
        ? WORKORDERS.slice(0, 3).map((workOrder, index) => ({
            id: index + 1,
            wo_number: workOrder.wo_number,
            customer_name: workOrder.customer_name,
            item_name: workOrder.item_name,
            process_name: ['Cutting', 'Welding', 'Drilling'][index % 3],
            machine_name: MACHINES[index % 6].machine_name,
            scheduled_start: '2026-05-26T08:00:00',
            scheduled_end: '2026-05-26T16:00:00',
            work_status: index === 0 ? 'In Progress' : 'Scheduled',
            target_hash: 'production-scheduler',
          }))
        : [],
      delayed_schedules: isProduction
        ? WORKORDERS.filter((workOrder) => workOrder.status === 'In Progress').slice(0, 2).map((workOrder, index) => ({
            id: index + 1,
            wo_number: workOrder.wo_number,
            customer_name: workOrder.customer_name,
            item_name: workOrder.item_name,
            process_name: 'Assembly',
            machine_name: MACHINES[index % 6].machine_name,
            scheduled_end: '2026-05-24T16:00:00',
            work_status: 'Delayed',
            target_hash: 'production-scheduler',
          }))
        : [],
      near_delivery_work_orders: isProduction
        ? WORKORDERS.filter((workOrder) => workOrder.status !== 'Completed').slice(0, 2).map((workOrder) => ({
            id: workOrder.id,
            wo_number: workOrder.wo_number,
            customer_name: workOrder.customer_name,
            item_name: workOrder.item_name,
            ordered_qty: workOrder.qty,
            delivered_qty: workOrder.completed_qty,
            delivery_date: '2026-06-02',
            target_hash: 'workorders',
          }))
        : [],
    }

    const maintenance = {
      has_any_alerts: isAll || dept === 'Maintenance' || dept === 'Quality',
      amc_overdue: isAll || dept === 'Maintenance'
        ? [
            {
              id: 1,
              machine_name: 'CNC Lathe 1',
              machine_code: 'MCH-001',
              due_date: '2026-04-30',
              days_overdue: 26,
              target_hash: 'machine-service',
            },
          ]
        : [],
      amc_upcoming: isAll || dept === 'Maintenance'
        ? [
            {
              id: 2,
              machine_name: 'VMC 3-Axis',
              machine_code: 'MCH-002',
              due_date: '2026-06-10',
              days_until_due: 15,
              target_hash: 'machine-service',
            },
          ]
        : [],
      calibration_overdue: isAll || dept === 'Quality' || dept === 'Maintenance'
        ? [
            {
              id: 3,
              machine_name: 'Vernier Caliper',
              machine_code: 'INS-001',
              due_date: '2026-05-10',
              days_overdue: 16,
              target_hash: 'calibrations',
            },
          ]
        : [],
      calibration_upcoming: isAll || dept === 'Quality' || dept === 'Maintenance'
        ? [
            {
              id: 4,
              machine_name: 'Micrometer',
              machine_code: 'INS-002',
              due_date: '2026-06-01',
              days_until_due: 6,
              target_hash: 'calibrations',
            },
            {
              id: 5,
              machine_name: 'Height Gauge',
              machine_code: 'INS-003',
              due_date: '2026-06-05',
              days_until_due: 10,
              target_hash: 'calibrations',
            },
          ]
        : [],
    }

    const departments = ['All', 'Production', 'Quality', 'Accounts', 'HR', 'Stores', 'Maintenance', 'Supplier', 'Vendor']

    return ok({
      summary,
      receivables,
      payables,
      production,
      maintenance,
      attention_cards: ATTENTION[dept] || ATTENTION.All,
      dept_insight: INSIGHTS[dept] || null,
      departments,
      generated_at: new Date().toISOString(),
    })
  }
  if (path[0]==='dashboard' && path[1]==='search-suggestions') {
    return ok(buildDashboardSuggestionsPayload(url.searchParams.get('q') || ''))
  }

  if (path[0]==='dashboard' && path[1]==='search') {
    return ok(buildDashboardSearchPayload(url.searchParams.get('q') || ''))
  }

  if (path[0]==='dashboard' && path[1]==='document-trace') {
    const query = url.searchParams.get('q') || ''
    const trace = buildDashboardDocumentTracePayload(query)
    if (!trace) {
      return NextResponse.json(
        { success: false, error: `No lifecycle found for "${String(query).trim().toUpperCase()}".` },
        { status: 404 }
      )
    }
    return ok(trace)
  }

  if (path[0]==='dashboard' && path[1]==='wo-trace') {
    const query = url.searchParams.get('q') || ''
    const trace = buildDashboardWoTracePayload(query)
    if (!trace) {
      return NextResponse.json(
        { success: false, error: `Work order "${String(query).trim().toUpperCase()}" not found.` },
        { status: 404 }
      )
    }
    return ok(trace)
  }

  // WO TRACE — full lifecycle tree for a single work order
  if (path[0]==='dashboard' && path[1]==='wo-trace') {
    const q = (url.searchParams.get('q') || '').trim().toUpperCase()
    const wo = WORKORDERS.find(w => w.wo_number.toUpperCase() === q)
    if (!wo) return NextResponse.json({ success: false, error: `Work order "${q}" not found.` }, { status: 404 })

    const customer = CUSTOMERS.find(c => c.name === wo.customer_name) || CUSTOMERS[0]
    const woIdx = WORKORDERS.indexOf(wo)

    // Production schedules linked to this WO
    const schedules = [
      { id:1, process:'Cutting',  machine: MACHINES[woIdx%6].machine_name, operator: EMPLOYEES[woIdx%7].name, scheduled_start:'2026-05-'+String(1+woIdx).padStart(2,'0')+'T08:00:00', scheduled_end:'2026-05-'+String(1+woIdx).padStart(2,'0')+'T12:00:00', status: wo.status==='Completed'?'Completed':'Done', qty: Math.round(wo.qty*0.3) },
      { id:2, process:'Drilling', machine: MACHINES[(woIdx+1)%6].machine_name, operator: EMPLOYEES[(woIdx+1)%7].name, scheduled_start:'2026-05-'+String(2+woIdx).padStart(2,'0')+'T08:00:00', scheduled_end:'2026-05-'+String(2+woIdx).padStart(2,'0')+'T14:00:00', status: wo.status==='Completed'?'Completed': wo.status==='In Progress'?'In Progress':'Pending', qty: Math.round(wo.qty*0.4) },
      { id:3, process:'Grinding', machine: MACHINES[(woIdx+2)%6].machine_name, operator: EMPLOYEES[(woIdx+2)%7].name, scheduled_start:'2026-05-'+String(4+woIdx).padStart(2,'0')+'T09:00:00', scheduled_end:'2026-05-'+String(4+woIdx).padStart(2,'0')+'T17:00:00', status: wo.status==='Completed'?'Completed':'Pending', qty: Math.round(wo.qty*0.3) },
      { id:4, process:'Assembly', machine: MACHINES[(woIdx+3)%6].machine_name, operator: EMPLOYEES[(woIdx+3)%7].name, scheduled_start:'2026-05-'+String(6+woIdx).padStart(2,'0')+'T08:00:00', scheduled_end:'2026-05-'+String(6+woIdx).padStart(2,'0')+'T16:00:00', status: wo.status==='Completed'?'Completed':'Pending', qty: wo.qty },
    ]

    // QC events
    const qcEvents = wo.status === 'Open' ? [] : [
      { id:1, stage:'Incoming Inspection', result:'Pass', inspector: EMPLOYEES[1].name, date:'2026-05-'+String(3+woIdx).padStart(2,'0'), remarks:'Material grade verified OK' },
      { id:2, stage:'In-Process QC',       result: wo.status==='Completed'?'Pass':'Fail', inspector: EMPLOYEES[1].name, date:'2026-05-'+String(5+woIdx).padStart(2,'0'), remarks: wo.status==='Completed'?'Dimensions within tolerance':'2 pcs rejected — Dimension OOT' },
      { id:3, stage:'Final Inspection',    result: wo.status==='Completed'?'Pass':'Pending', inspector: EMPLOYEES[1].name, date: wo.status==='Completed'?'2026-05-'+String(8+woIdx).padStart(2,'0'):'—', remarks: wo.status==='Completed'?'All clear — approved for dispatch':'Awaiting completion' },
    ]

    // Vendor POs raised for this WO
    const vendorPos = [
      { id:1, po_number:`VPO-${200+woIdx}`, vendor: VENDORS[woIdx%5].name, process:'Cutting', qty: Math.round(wo.qty*0.3), amount: Math.round(wo.qty*0.3)*ITEMS[woIdx%8].rate*0.4, status:'Closed', date:'2026-05-'+String(1+woIdx).padStart(2,'0') },
      { id:2, po_number:`VPO-${201+woIdx}`, vendor: VENDORS[(woIdx+1)%5].name, process:'Surface Treatment', qty: wo.qty, amount: wo.qty*350, status: wo.status==='Completed'?'Closed':'Open', date:'2026-05-'+String(3+woIdx).padStart(2,'0') },
    ]

    // Invoices raised against this WO
    const invoices = wo.status === 'Open' ? [] : [
      { id:1, invoice_number:`INV-${300+woIdx}`, amount: wo.qty * ITEMS[woIdx%8].rate, status: wo.status==='Completed'?'Paid':'Partial', date:'2026-05-'+String(10+woIdx).padStart(2,'0'), payment_received: wo.status==='Completed' ? wo.qty*ITEMS[woIdx%8].rate : Math.round(wo.qty*ITEMS[woIdx%8].rate*0.5) },
    ]

    // Dispatch / outward GRN
    const dispatches = wo.status === 'Completed' ? [
      { id:1, challan_number:`DC-${400+woIdx}`, qty: wo.completed_qty, date:'2026-05-'+String(12+woIdx).padStart(2,'0'), vehicle:'MH-12-AB-'+String(1234+woIdx), receiver: customer.name }
    ] : []

    // Status-change audit trail
    const statusLog = [
      { date: wo.created_at+'T09:00:00', event:'Work Order Created', by:'admin', detail:`${wo.item_name} × ${wo.qty} for ${wo.customer_name}` },
      { date: wo.created_at+'T11:30:00', event:'BOM Attached',       by:'admin', detail:`${MATERIALS[woIdx%7].name} — ${wo.qty*2} Kg allocated` },
      { date:'2026-05-'+String(1+woIdx).padStart(2,'0')+'T08:00:00', event:'Production Started', by: EMPLOYEES[woIdx%7].name, detail:`First schedule: Cutting on ${MACHINES[woIdx%6].machine_name}` },
      ...(wo.status !== 'Open' ? [{ date:'2026-05-'+String(3+woIdx).padStart(2,'0')+'T14:00:00', event:'QC Checkpoint', by: EMPLOYEES[1].name, detail:'Incoming inspection passed' }] : []),
      ...(wo.status === 'In Progress' ? [{ date:'2026-05-'+String(5+woIdx).padStart(2,'0')+'T10:00:00', event:'Partial Completion', by: EMPLOYEES[woIdx%7].name, detail:`${wo.completed_qty} of ${wo.qty} pcs completed` }] : []),
      ...(wo.status === 'Completed' ? [
        { date:'2026-05-'+String(8+woIdx).padStart(2,'0')+'T16:00:00', event:'Production Completed', by: EMPLOYEES[woIdx%7].name, detail:`All ${wo.qty} pcs completed` },
        { date:'2026-05-'+String(10+woIdx).padStart(2,'0')+'T10:00:00', event:'Invoice Raised', by: EMPLOYEES[2].name, detail:`INV-${300+woIdx} — Rs ${(wo.qty*ITEMS[woIdx%8].rate).toLocaleString('en-IN')}` },
        { date:'2026-05-'+String(12+woIdx).padStart(2,'0')+'T09:00:00', event:'Dispatched', by: EMPLOYEES[4].name, detail:`DC-${400+woIdx} — ${wo.completed_qty} pcs to ${customer.name}` },
      ] : []),
    ]

    const phases = [
      { key:'order',      label:'Work Order',       status: 'done',                                          data: { wo_number: wo.wo_number, customer: wo.customer_name, item: wo.item_name, qty: wo.qty, completed_qty: wo.completed_qty, due_date: wo.due_date, created_at: wo.created_at, wo_status: wo.status } },
      { key:'bom',        label:'BOM & Materials',  status: 'done',                                          data: { material: MATERIALS[woIdx%7].name, allocated_qty: wo.qty*2, uom: 'Kg', stock_available: MATERIALS[woIdx%7].current_stock } },
      { key:'production', label:'Production',        status: wo.status==='Open'?'pending': wo.status==='Completed'?'done':'in_progress', data: { schedules } },
      { key:'qc',         label:'Quality Control',  status: wo.status==='Open'?'pending': wo.status==='Completed'?'done': qcEvents.some(e=>e.result==='Fail')?'issue':'in_progress', data: { events: qcEvents } },
      { key:'vendor',     label:'Vendor Job Work',  status: vendorPos.every(p=>p.status==='Closed')?'done':'in_progress', data: { pos: vendorPos } },
      { key:'invoice',    label:'Invoicing',        status: invoices.length===0?'pending': invoices.every(i=>i.status==='Paid')?'done':'in_progress', data: { invoices } },
      { key:'dispatch',   label:'Dispatch',         status: dispatches.length>0?'done':'pending',            data: { dispatches } },
    ]

    return ok({ wo_number: wo.wo_number, customer, item: ITEMS[woIdx%8], phases, status_log: statusLog })
  }

  // REPORTS
  if (path[0]==='reports' && path[1]==='meta') return ok(Object.keys(GENERATORS).map(key=>({key,name:key.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())})))
  if (path[0]==='reports' && path[2]==='preview') {
    const gen = GENERATORS[path[1]]
    const rows = gen ? gen() : []
    return ok({ rows })
  }
  if (path[0]==='reports' && path[2]==='export') {
    const gen = GENERATORS[path[1]]
    const rows = gen ? gen() : []
    if (!rows.length) return new NextResponse('No data',{status:200})
    const cols = Object.keys(rows[0])
    const csv = [cols.join(','),...rows.map(r=>cols.map(c=>`"${r[c]??''}"`).join(','))].join('\n')
    return new NextResponse(csv,{headers:{'Content-Type':'text/csv','Content-Disposition':`attachment; filename="${path[1]}.csv"`}})
  }

  // MODULE LISTS — return arrays so .map() works
  if (path[0]==='customers') return path[1] ? ok(CUSTOMERS.find(c=>c.id===+path[1])||CUSTOMERS[0]) : okList(CUSTOMERS)
  if (path[0]==='suppliers') return path[1] ? ok(SUPPLIERS.find(s=>s.id===+path[1])||SUPPLIERS[0]) : okList(SUPPLIERS)
  if (path[0]==='vendors') return path[1] ? ok(VENDORS.find(v=>v.id===+path[1])||VENDORS[0]) : okList(VENDORS)
  if (path[0]==='materials') return path[1] ? ok(MATERIALS.find(m=>m.id===+path[1])||MATERIALS[0]) : okList(MATERIALS)
  if (path[0]==='machines') return path[1] ? ok(MACHINES.find(m=>m.id===+path[1])||MACHINES[0]) : okList(MACHINES)
  if (path[0]==='items') return path[1] ? ok(ITEMS.find(i=>i.id===+path[1])||ITEMS[0]) : okList(ITEMS)
  if (path[0]==='employees') return path[1] ? ok(EMPLOYEES.find(e=>e.id===+path[1])||EMPLOYEES[0]) : okList(EMPLOYEES)
  if (path[0]==='workorders') return path[1] ? ok(WORKORDERS.find(w=>w.id===+path[1])||WORKORDERS[0]) : okList(WORKORDERS)
  if (path[0]==='departments') return okList(DEPTS)
  if (path[0]==='warehouses') return okList(WAREHOUSES)
  if (path[0]==='users') return okList(USERS)
  if (path[0]==='hsn') return okList([{id:1,code:'7308',description:'Iron & Steel',gst_rate:18},{id:2,code:'7307',description:'Tube Fittings',gst_rate:18}])
  if (path[0]==='company') return ok({id:1,name:'EkosERP Demo',gstin:'27AABCE1234F1Z5',address:'Pune, Maharashtra',subscription:{plan:'pro',active:true}})
  if (path[0]==='invoices') return okList([])
  if (path[0]==='production-jobs') return okList([])
  if (path[0]==='instruments') return okList([])
  if (path[0]==='calibrations') return okList([])
  if (path[0]==='machine-services') return okList([])
  if (path[0]==='machine-vendors') return okList(VENDORS)
  if (path[0]==='machine-vendor-invoices') return okList([])
  if (path[0]==='machine-vendor-payments') return okList([])
  if (path[0]==='boms' || path[0]==='bom-templates') return okList([])
  if (path[0]==='supplier-purchase-orders') return okList([])
  if (path[0]==='supplier-pos-for-grn') return okList([])
  if (path[0]==='supplier-grns') return okList([])
  if (path[0]==='supplier-invoices' || path[0]==='supplier-invoices-for-payment') return okList([])
  if (path[0]==='supplier-payments') return okList([])
  if (path[0]==='vendor-purchase-orders') return okList([])
  if (path[0]==='vendor-outward-grn') return okList([])
  if (path[0]==='vendor-inward-grn') return okList([])
  if (path[0]==='vendor-invoices' || path[0]==='vendor-invoices-for-payment') return okList([])
  if (path[0]==='vendor-payments') return okList([])
  if (path[0]==='customer-payments') return okList([])
  if (path[0]==='customer-inward-grn') return okList([])
  if (path[0]==='customer-outward-grn') return okList([])
  if (path[0]==='customer-debit-notes') return okList([])
  if (path[0]==='proforma-invoices') return okList([])
  if (path[0]==='material-inspections') return okList([])
  if (path[0]==='holidays') return okList([])
  if (path[0]==='weekly-off-days') return okList([])
  if (path[0]==='attendance') return okList([])
  if (path[0]==='entity-addresses') return okList([])
  if (path[0]==='audit-log') return okList([])
  if (path[0]==='whatsapp') return ok({status:'disconnected'})
  if (path[0]==='superadmin') return okList([{id:1,name:'EkosERP Demo'}])

  // fallback
  return okList([])
}

export async function POST(request, { params }) {
  const resolvedParams = await params
  const path = getPath(resolvedParams)
  if (path[0]==='auth' && path[1]==='login') {
    const token = 'mock-token-ekoserp'
    const res = NextResponse.json({ success:true, token, user:MOCK_USER })
    res.cookies.set('auth_token', token, { path:'/', httpOnly:true })
    return res
  }
  if (path[0]==='auth' && path[1]==='logout') return ok({ message:'logged out' })
  return NextResponse.json({ success:true, data:{id:1}, message:'Created' })
}
export async function PUT() { return NextResponse.json({ success:true, message:'Updated' }) }
export async function PATCH() { return NextResponse.json({ success:true, message:'Updated' }) }
export async function DELETE() { return NextResponse.json({ success:true, message:'Deleted' }) }
