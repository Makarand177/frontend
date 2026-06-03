const CUSTOMERS = [
  { id: 1, name: 'Rajan Industries', city: 'Mumbai' },
  { id: 2, name: 'Mehta Corp', city: 'Pune' },
  { id: 3, name: 'Global Metals', city: 'Nashik' },
  { id: 4, name: 'Apex Forge', city: 'Aurangabad' },
  { id: 5, name: 'Sterling Ltd', city: 'Nagpur' },
  { id: 6, name: 'Krishna Mfg', city: 'Kolhapur' },
  { id: 7, name: 'Patel Works', city: 'Surat' },
  { id: 8, name: 'Horizon Co', city: 'Ahmedabad' },
]

const SUPPLIERS = [
  { id: 1, name: 'Steel World', city: 'Mumbai' },
  { id: 2, name: 'Alloy Hub', city: 'Pune' },
  { id: 3, name: 'Prime Metals', city: 'Nashik' },
  { id: 4, name: 'National Steel', city: 'Raipur' },
  { id: 5, name: 'Bharat Alloys', city: 'Jamshedpur' },
]

const VENDORS = [
  { id: 1, name: 'Precision Parts', city: 'Pune' },
  { id: 2, name: 'Quality Tools', city: 'Mumbai' },
  { id: 3, name: 'Fastener Hub', city: 'Nashik' },
  { id: 4, name: 'Machined Parts', city: 'Aurangabad' },
  { id: 5, name: 'Allied Works', city: 'Kolhapur' },
]

const ITEMS = [
  { id: 1, name: 'Shaft', code: 'ITM-001', uom: 'Pcs', rate: 1500 },
  { id: 2, name: 'Flange', code: 'ITM-002', uom: 'Pcs', rate: 2200 },
  { id: 3, name: 'Bracket', code: 'ITM-003', uom: 'Pcs', rate: 800 },
  { id: 4, name: 'Housing', code: 'ITM-004', uom: 'Pcs', rate: 3500 },
  { id: 5, name: 'Coupling', code: 'ITM-005', uom: 'Pcs', rate: 1800 },
  { id: 6, name: 'Gear', code: 'ITM-006', uom: 'Pcs', rate: 4200 },
  { id: 7, name: 'Pulley', code: 'ITM-007', uom: 'Pcs', rate: 950 },
  { id: 8, name: 'Sprocket', code: 'ITM-008', uom: 'Pcs', rate: 1100 },
]

const MATERIALS = [
  { id: 1, name: 'MS Plate 5mm', code: 'MAT-001', uom: 'Kg', current_stock: 2500 },
  { id: 2, name: 'Mild Steel Bar', code: 'MAT-002', uom: 'Kg', current_stock: 1800 },
  { id: 3, name: 'Stainless Sheet', code: 'MAT-003', uom: 'Kg', current_stock: 900 },
  { id: 4, name: 'Hex Bolt M12', code: 'MAT-004', uom: 'Pcs', current_stock: 5000 },
  { id: 5, name: 'Allen Key Set', code: 'MAT-005', uom: 'Set', current_stock: 50 },
  { id: 6, name: 'Bearing 6205', code: 'MAT-006', uom: 'Pcs', current_stock: 200 },
  { id: 7, name: 'Seal Ring', code: 'MAT-007', uom: 'Pcs', current_stock: 800 },
]

const MACHINES = [
  { id: 1, machine_name: 'CNC Lathe 1' },
  { id: 2, machine_name: 'VMC 3-Axis' },
  { id: 3, machine_name: 'Drill Press' },
  { id: 4, machine_name: 'Lathe 2' },
  { id: 5, machine_name: 'Grinding M/c' },
  { id: 6, machine_name: 'Welding Unit' },
]

const EMPLOYEES = [
  { id: 1, name: 'Ravi Kumar', department: 'Production' },
  { id: 2, name: 'Sanjay Patil', department: 'Quality' },
  { id: 3, name: 'Priya Shah', department: 'Accounts' },
  { id: 4, name: 'Amit Joshi', department: 'HR' },
  { id: 5, name: 'Neha Desai', department: 'Stores' },
  { id: 6, name: 'Vijay More', department: 'Maintenance' },
  { id: 7, name: 'Rekha Nair', department: 'Production' },
]

const WORKORDERS = [
  { id: 1, wo_number: 'WO-2024-001', customer_name: 'Rajan Industries', item_name: 'Shaft', qty: 100, completed_qty: 75, status: 'In Progress', due_date: '2026-06-15', created_at: '2026-05-01' },
  { id: 2, wo_number: 'WO-2024-002', customer_name: 'Mehta Corp', item_name: 'Flange', qty: 50, completed_qty: 50, status: 'Completed', due_date: '2026-05-30', created_at: '2026-05-03' },
  { id: 3, wo_number: 'WO-2024-003', customer_name: 'Global Metals', item_name: 'Bracket', qty: 200, completed_qty: 0, status: 'Open', due_date: '2026-07-01', created_at: '2026-05-10' },
  { id: 4, wo_number: 'WO-2024-004', customer_name: 'Apex Forge', item_name: 'Housing', qty: 30, completed_qty: 15, status: 'In Progress', due_date: '2026-06-20', created_at: '2026-05-08' },
  { id: 5, wo_number: 'WO-2024-005', customer_name: 'Sterling Ltd', item_name: 'Gear', qty: 80, completed_qty: 80, status: 'Completed', due_date: '2026-05-25', created_at: '2026-05-02' },
  { id: 6, wo_number: 'WO-2024-006', customer_name: 'Patel Works', item_name: 'Pulley', qty: 150, completed_qty: 60, status: 'In Progress', due_date: '2026-06-30', created_at: '2026-05-12' },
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

function formatCurrency(value) {
  return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
}

function getItemByName(name) {
  return ITEMS.find((item) => item.name === name) || null
}

function getMaterialByName(name) {
  return MATERIALS.find((material) => material.name === name) || null
}

function getCustomerByName(name) {
  return CUSTOMERS.find((customer) => customer.name === name) || null
}

function getSupplierByName(name) {
  return SUPPLIERS.find((supplier) => supplier.name === name) || null
}

function getVendorByName(name) {
  return VENDORS.find((vendor) => vendor.name === name) || null
}

function statusTone(value) {
  const status = String(value || '').toLowerCase()
  if (status.includes('fail') || status.includes('reject') || status.includes('overdue')) return 'issue'
  if (status.includes('complete') || status.includes('closed') || status.includes('posted') || status.includes('paid') || status.includes('pass')) return 'done'
  if (status.includes('open') || status.includes('pending') || status.includes('scheduled')) return 'pending'
  return 'in_progress'
}

function grid(fields) {
  return { type: 'grid', fields }
}

function table(columns, rows, emptyMessage) {
  return { type: 'table', columns, rows, emptyMessage }
}

function list(items, emptyMessage) {
  return { type: 'list', items, emptyMessage }
}

function note(message, tone = 'neutral') {
  return { type: 'note', message, tone }
}

function field(label, value) {
  return { label, value: value == null || value === '' ? '-' : String(value) }
}

function buildSearchDocuments() {
  const workOrders = WORKORDERS.map((row) => {
    const item = getItemByName(row.item_name)
    return {
      id: `wo-${row.id}`,
      family: 'work_orders',
      family_title: 'Work orders',
      document_type: 'Work Order',
      document_number: row.wo_number,
      party_name: row.customer_name,
      item_name: row.item_name,
      status: row.status,
      date: row.created_at,
      amount: row.qty * (item?.rate || 0),
      target_hash: 'workorders',
      trace_query: row.wo_number,
      is_open: row.status !== 'Completed',
      description: `${row.item_name} | Due ${row.due_date}`,
      search_text: `${row.wo_number} ${row.customer_name} ${row.item_name} ${row.status}`.toLowerCase(),
    }
  })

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
    search_text: `${row.po_number} ${row.supplier_name} ${row.material_name} ${row.requesting_dept} ${row.status}`.toLowerCase(),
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
  let score = doc.is_open ? 12 : 0
  const docNumber = doc.document_number.toLowerCase()
  const party = doc.party_name.toLowerCase()
  const item = String(doc.item_name || '').toLowerCase()

  if (docNumber === q) score += 140
  else if (docNumber.startsWith(q)) score += 90
  else if (docNumber.includes(q)) score += 50

  if (party === q) score += 95
  else if (party.startsWith(q)) score += 75
  else if (party.includes(q)) score += 45

  if (item.startsWith(q)) score += 28
  else if (item.includes(q)) score += 18

  if (doc.search_text.includes(q)) score += 8
  return score
}

function toResultItem(doc) {
  return {
    id: doc.id,
    title: doc.document_number,
    document_type: doc.document_type,
    document_number: doc.document_number,
    party: doc.party_name,
    status: doc.status,
    date: doc.date,
    amount: doc.amount,
    description: doc.description,
    target_hash: doc.target_hash,
    trace_query: doc.trace_query,
  }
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

function buildWorkOrderSchedules(workOrder, index) {
  const machine = (offset) => MACHINES[(index + offset) % MACHINES.length]
  const operator = (offset) => EMPLOYEES[(index + offset) % EMPLOYEES.length]
  return [
    {
      process: 'Cutting',
      machine: machine(0).machine_name,
      operator: operator(0).name,
      scheduled_start: `2026-05-${String(11 + index).padStart(2, '0')} 08:00`,
      scheduled_end: `2026-05-${String(11 + index).padStart(2, '0')} 12:00`,
      qty: Math.round(workOrder.qty * 0.3),
      status: workOrder.status === 'Completed' ? 'Completed' : 'Done',
    },
    {
      process: 'Machining',
      machine: machine(1).machine_name,
      operator: operator(1).name,
      scheduled_start: `2026-05-${String(12 + index).padStart(2, '0')} 09:00`,
      scheduled_end: `2026-05-${String(12 + index).padStart(2, '0')} 16:00`,
      qty: Math.round(workOrder.qty * 0.4),
      status: workOrder.status === 'Completed' ? 'Completed' : workOrder.status === 'In Progress' ? 'In Progress' : 'Scheduled',
    },
    {
      process: 'Assembly',
      machine: machine(2).machine_name,
      operator: operator(2).name,
      scheduled_start: `2026-05-${String(14 + index).padStart(2, '0')} 10:00`,
      scheduled_end: `2026-05-${String(14 + index).padStart(2, '0')} 17:00`,
      qty: workOrder.qty,
      status: workOrder.status === 'Completed' ? 'Completed' : 'Pending',
    },
  ]
}

function buildInvoicesForWorkOrder(workOrder, index) {
  const item = getItemByName(workOrder.item_name)
  if (!item || workOrder.status === 'Open') return []
  const amount = workOrder.qty * item.rate
  return [
    {
      invoice_number: `INV-${300 + index}`,
      amount: formatCurrency(amount),
      payment_received: formatCurrency(workOrder.status === 'Completed' ? amount : Math.round(amount * 0.55)),
      status: workOrder.status === 'Completed' ? 'Paid' : 'Partially Paid',
      date: `2026-05-${String(20 + index).padStart(2, '0')}`,
    },
  ]
}

function buildDispatchForWorkOrder(workOrder, index) {
  if (workOrder.status !== 'Completed') return []
  return [
    {
      title: `Dispatch challan DC-${400 + index}`,
      tone: 'done',
      meta: `Sent on 2026-05-${String(22 + index).padStart(2, '0')}`,
      fields: [
        field('Quantity dispatched', `${workOrder.completed_qty} Pcs`),
        field('Vehicle', `MH-12-AB-${1234 + index}`),
        field('Receiver', workOrder.customer_name),
      ],
    },
  ]
}

function buildWorkOrderTrace(workOrder) {
  const index = WORKORDERS.findIndex((row) => row.id === workOrder.id)
  const customer = getCustomerByName(workOrder.customer_name)
  const item = getItemByName(workOrder.item_name)
  const material = MATERIALS[index % MATERIALS.length]
  const vendorPos = VENDOR_PURCHASE_ORDERS.filter((row) => row.linked_wo === workOrder.wo_number)
  const vendorGrns = VENDOR_GRNS.filter((row) => row.linked_wo === workOrder.wo_number)
  const qcEvents = workOrder.status === 'Open'
    ? []
    : [
        {
          title: 'Incoming inspection',
          tone: 'done',
          meta: `Inspected by ${EMPLOYEES[1].name}`,
          body: 'Material grade and incoming dimensions verified.',
          fields: [field('Result', 'Pass'), field('Date', `2026-05-${String(14 + index).padStart(2, '0')}`)],
        },
        {
          title: 'In-process inspection',
          tone: workOrder.status === 'Completed' ? 'done' : 'in_progress',
          meta: `Checkpoint on ${item?.name}`,
          body: workOrder.status === 'Completed' ? 'Critical dimensions held within tolerance.' : 'Runout and finish are under watch on open quantity.',
          fields: [field('Completed qty', `${workOrder.completed_qty}/${workOrder.qty}`), field('Status', workOrder.status === 'Completed' ? 'Released' : 'Recheck after next batch')],
        },
      ]
  const invoices = buildInvoicesForWorkOrder(workOrder, index)
  const dispatches = buildDispatchForWorkOrder(workOrder, index)

  return {
    trace_label: 'Work Order Trace',
    reference_number: workOrder.wo_number,
    subtitle_primary: workOrder.customer_name,
    subtitle_secondary: workOrder.item_name,
    summary_fields: [
      field('Customer', workOrder.customer_name),
      field('Item', workOrder.item_name),
      field('Order qty', `${workOrder.qty} ${item?.uom || 'Pcs'}`),
      field('Status', workOrder.status),
      field('Due date', workOrder.due_date),
      field('City', customer?.city || '-'),
    ],
    phases: [
      {
        key: 'order',
        label: 'Order release',
        status: 'done',
        data: grid([
          field('Work order', workOrder.wo_number),
          field('Created', workOrder.created_at),
          field('Ordered qty', `${workOrder.qty} ${item?.uom || 'Pcs'}`),
          field('Completed qty', `${workOrder.completed_qty} ${item?.uom || 'Pcs'}`),
          field('Customer', workOrder.customer_name),
          field('Item rate', item ? formatCurrency(item.rate) : '-'),
        ]),
      },
      {
        key: 'bom',
        label: 'Material readiness',
        status: 'done',
        data: grid([
          field('Primary material', material.name),
          field('Allocation', `${workOrder.qty * 2} ${material.uom}`),
          field('Current stock', `${material.current_stock} ${material.uom}`),
          field('Availability', material.current_stock >= workOrder.qty * 2 ? 'Ready to issue' : 'Short'),
        ]),
      },
      {
        key: 'production',
        label: 'Production execution',
        status: statusTone(workOrder.status),
        data: table(
          ['Process', 'Machine', 'Operator', 'Start', 'End', 'Qty', 'Status'],
          buildWorkOrderSchedules(workOrder, index).map((schedule) => ({
            Process: schedule.process,
            Machine: schedule.machine,
            Operator: schedule.operator,
            Start: schedule.scheduled_start,
            End: schedule.scheduled_end,
            Qty: schedule.qty,
            Status: schedule.status,
          })),
          'Production schedules have not been released yet.'
        ),
      },
      {
        key: 'qc',
        label: 'Quality control',
        status: workOrder.status === 'Open' ? 'pending' : workOrder.status === 'Completed' ? 'done' : 'in_progress',
        data: list(qcEvents, 'Quality checkpoints will appear after the first production batch starts.'),
      },
      {
        key: 'vendor',
        label: 'Vendor job work',
        status: !vendorPos.length ? 'pending' : vendorPos.every((row) => row.status === 'Closed') ? 'done' : 'in_progress',
        data: table(
          ['Vendor PO', 'Vendor', 'Process', 'Qty', 'Inward', 'Amount', 'Status'],
          vendorPos.map((row) => ({
            'Vendor PO': row.po_number,
            Vendor: row.vendor_name,
            Process: row.process_name,
            Qty: row.qty,
            Inward: `${row.inward_qty}/${row.qty}`,
            Amount: formatCurrency(row.amount),
            Status: row.status,
          })),
          'No vendor job work is linked to this work order.'
        ),
      },
      {
        key: 'receipt',
        label: 'Vendor inward',
        status: !vendorGrns.length ? 'pending' : vendorGrns.every((row) => row.status === 'Closed') ? 'done' : 'in_progress',
        data: table(
          ['Vendor GRN', 'Vendor', 'Linked PO', 'Received', 'Accepted', 'Rejected', 'Status'],
          vendorGrns.map((row) => ({
            'Vendor GRN': row.grn_number,
            Vendor: row.vendor_name,
            'Linked PO': row.po_number,
            Received: row.received_qty,
            Accepted: row.accepted_qty,
            Rejected: row.rejected_qty,
            Status: row.status,
          })),
          'No vendor inward has been posted for this work order yet.'
        ),
      },
      {
        key: 'invoice',
        label: 'Commercial closure',
        status: !invoices.length ? 'pending' : workOrder.status === 'Completed' ? 'done' : 'in_progress',
        data: list(
          invoices.map((invoice) => ({
            title: invoice.invoice_number,
            tone: invoice.status === 'Paid' ? 'done' : 'in_progress',
            meta: `Raised on ${invoice.date}`,
            fields: [
              field('Amount', invoice.amount),
              field('Payment received', invoice.payment_received),
              field('Status', invoice.status),
            ],
          })),
          'Invoice will be raised once the work order reaches dispatch-ready status.'
        ),
      },
      {
        key: 'dispatch',
        label: 'Dispatch',
        status: dispatches.length ? 'done' : 'pending',
        data: list(dispatches, 'Finished goods are still pending dispatch confirmation.'),
      },
    ],
    status_log: [
      { date: `${workOrder.created_at}T09:00:00`, event: 'Work order created', by: 'admin', detail: `${workOrder.item_name} x ${workOrder.qty} for ${workOrder.customer_name}` },
      { date: `${workOrder.created_at}T11:30:00`, event: 'Material committed', by: 'Stores', detail: `${material.name} reserved against BOM.` },
      { date: `2026-05-${String(12 + index).padStart(2, '0')}T08:15:00`, event: 'Production released', by: EMPLOYEES[index % EMPLOYEES.length].name, detail: 'Shop-floor sequence posted to the scheduler.' },
      ...(vendorPos.length ? [{ date: `2026-05-${String(15 + index).padStart(2, '0')}T14:00:00`, event: 'Vendor PO issued', by: 'Purchase', detail: `${vendorPos.length} vendor process step(s) outsourced.` }] : []),
      ...(dispatches.length ? [{ date: `2026-05-${String(22 + index).padStart(2, '0')}T09:20:00`, event: 'Dispatch completed', by: EMPLOYEES[4].name, detail: `${workOrder.completed_qty} pcs moved out with dispatch challan.` }] : []),
    ],
  }
}

function buildSupplierPoTrace(purchaseOrder) {
  const supplier = getSupplierByName(purchaseOrder.supplier_name)
  const material = getMaterialByName(purchaseOrder.material_name)
  const linkedGrns = SUPPLIER_GRNS.filter((row) => row.po_number === purchaseOrder.po_number)
  const pendingQty = Math.max(0, purchaseOrder.qty - purchaseOrder.received_qty)
  const acceptedQty = linkedGrns.reduce((total, row) => total + row.accepted_qty, 0)
  const rejectedQty = linkedGrns.reduce((total, row) => total + row.rejected_qty, 0)

  return {
    trace_label: 'Supplier PO Trace',
    reference_number: purchaseOrder.po_number,
    subtitle_primary: purchaseOrder.supplier_name,
    subtitle_secondary: purchaseOrder.material_name,
    summary_fields: [
      field('Supplier', purchaseOrder.supplier_name),
      field('Material', purchaseOrder.material_name),
      field('Ordered qty', `${purchaseOrder.qty} ${material?.uom || ''}`.trim()),
      field('Received qty', `${purchaseOrder.received_qty} ${material?.uom || ''}`.trim()),
      field('Department', purchaseOrder.requesting_dept),
      field('Status', purchaseOrder.status),
    ],
    phases: [
      {
        key: 'order',
        label: 'Purchase order raised',
        status: 'done',
        data: grid([
          field('PO date', purchaseOrder.po_date),
          field('Supplier city', supplier?.city || '-'),
          field('Ordered qty', `${purchaseOrder.qty} ${material?.uom || ''}`.trim()),
          field('Amount', formatCurrency(purchaseOrder.amount)),
          field('Requesting section', purchaseOrder.requesting_dept),
          field('Material stock now', `${material?.current_stock || 0} ${material?.uom || ''}`.trim()),
        ]),
      },
      {
        key: 'receipt',
        label: 'Goods receipt',
        status: !linkedGrns.length ? 'pending' : purchaseOrder.status === 'Closed' ? 'done' : 'in_progress',
        data: table(
          ['GRN', 'Date', 'Received', 'Accepted', 'Rejected', 'Status'],
          linkedGrns.map((row) => ({
            GRN: row.grn_number,
            Date: row.grn_date,
            Received: row.received_qty,
            Accepted: row.accepted_qty,
            Rejected: row.rejected_qty,
            Status: row.status,
          })),
          'No GRN has been posted against this purchase order yet.'
        ),
      },
      {
        key: 'qc',
        label: 'Inspection and acceptance',
        status: !linkedGrns.length ? 'pending' : linkedGrns.some((row) => row.status === 'Inspection Pending') ? 'in_progress' : 'done',
        data: grid([
          field('Accepted qty', `${acceptedQty} ${material?.uom || ''}`.trim()),
          field('Rejected qty', `${rejectedQty} ${material?.uom || ''}`.trim()),
          field('Pending inspection', linkedGrns.some((row) => row.status === 'Inspection Pending') ? 'Yes' : 'No'),
          field('Receipt balance', `${pendingQty} ${material?.uom || ''}`.trim()),
        ]),
      },
      {
        key: 'availability',
        label: 'Consumption readiness',
        status: pendingQty === 0 ? 'done' : linkedGrns.length ? 'in_progress' : 'pending',
        data: note(
          pendingQty === 0
            ? `All ordered stock is now available to ${purchaseOrder.requesting_dept}.`
            : `${pendingQty} ${material?.uom || ''}`.trim() + ` is still pending from the supplier for ${purchaseOrder.requesting_dept}.`,
          pendingQty === 0 ? 'success' : 'neutral'
        ),
      },
    ],
    status_log: [
      { date: `${purchaseOrder.po_date}T10:10:00`, event: 'PO approved', by: 'Purchase', detail: `${purchaseOrder.material_name} ordered from ${purchaseOrder.supplier_name}.` },
      ...(linkedGrns.length ? [{ date: `${linkedGrns[0].grn_date}T13:15:00`, event: 'First GRN posted', by: 'Stores', detail: `${linkedGrns[0].received_qty} units received.` }] : []),
      ...(linkedGrns.some((row) => row.status === 'Inspection Pending') ? [{ date: `${linkedGrns[0].grn_date}T16:30:00`, event: 'Inspection pending', by: 'Quality', detail: 'Receipt is waiting for inspection signoff.' }] : []),
    ],
  }
}

function buildVendorPoTrace(purchaseOrder) {
  const vendor = getVendorByName(purchaseOrder.vendor_name)
  const linkedWorkOrder = WORKORDERS.find((row) => row.wo_number === purchaseOrder.linked_wo)
  const linkedGrns = VENDOR_GRNS.filter((row) => row.po_number === purchaseOrder.po_number)
  const pendingQty = Math.max(0, purchaseOrder.qty - purchaseOrder.inward_qty)

  return {
    trace_label: 'Vendor PO Trace',
    reference_number: purchaseOrder.po_number,
    subtitle_primary: purchaseOrder.vendor_name,
    subtitle_secondary: `${purchaseOrder.process_name} | ${purchaseOrder.item_name}`,
    summary_fields: [
      field('Vendor', purchaseOrder.vendor_name),
      field('Linked WO', purchaseOrder.linked_wo),
      field('Process', purchaseOrder.process_name),
      field('Item', purchaseOrder.item_name),
      field('PO value', formatCurrency(purchaseOrder.amount)),
      field('Status', purchaseOrder.status),
    ],
    phases: [
      {
        key: 'order',
        label: 'Vendor order issued',
        status: 'done',
        data: grid([
          field('PO date', purchaseOrder.po_date),
          field('Vendor city', vendor?.city || '-'),
          field('Ordered qty', `${purchaseOrder.qty} Pcs`),
          field('Current inward', `${purchaseOrder.inward_qty}/${purchaseOrder.qty}`),
          field('Process', purchaseOrder.process_name),
          field('Linked customer order', linkedWorkOrder?.customer_name || '-'),
        ]),
      },
      {
        key: 'production',
        label: 'Outsourced execution',
        status: purchaseOrder.status === 'Closed' ? 'done' : purchaseOrder.status === 'Open' ? 'pending' : 'in_progress',
        data: grid([
          field('Work order', purchaseOrder.linked_wo),
          field('Vendor stage', purchaseOrder.process_name),
          field('Pending qty', `${pendingQty} Pcs`),
          field('Commercial value', formatCurrency(purchaseOrder.amount)),
        ]),
      },
      {
        key: 'receipt',
        label: 'Vendor inward GRN',
        status: !linkedGrns.length ? 'pending' : purchaseOrder.status === 'Closed' ? 'done' : 'in_progress',
        data: table(
          ['Vendor GRN', 'Date', 'Received', 'Accepted', 'Rejected', 'Status'],
          linkedGrns.map((row) => ({
            'Vendor GRN': row.grn_number,
            Date: row.grn_date,
            Received: row.received_qty,
            Accepted: row.accepted_qty,
            Rejected: row.rejected_qty,
            Status: row.status,
          })),
          'No inward GRN has been posted for this vendor PO yet.'
        ),
      },
      {
        key: 'qc',
        label: 'Incoming verification',
        status: !linkedGrns.length ? 'pending' : linkedGrns.some((row) => row.status === 'Inspection Pending') ? 'in_progress' : 'done',
        data: note(
          !linkedGrns.length
            ? 'Vendor return material has not yet arrived for inspection.'
            : linkedGrns.some((row) => row.status === 'Inspection Pending')
              ? 'Returned quantity is under inspection before release back into production.'
              : 'Inward quantity has cleared verification and is available to the linked work order.'
        ),
      },
    ],
    status_log: [
      { date: `${purchaseOrder.po_date}T09:40:00`, event: 'Vendor PO released', by: 'Purchase', detail: `${purchaseOrder.process_name} moved to ${purchaseOrder.vendor_name}.` },
      { date: `${purchaseOrder.po_date}T12:00:00`, event: 'WO linked', by: 'Production', detail: `${purchaseOrder.linked_wo} tagged for outsourced processing.` },
      ...(linkedGrns.length ? [{ date: `${linkedGrns[0].grn_date}T15:10:00`, event: 'First inward posted', by: 'Stores', detail: `${linkedGrns[0].received_qty} pcs received back from vendor.` }] : []),
    ],
  }
}

function buildSupplierGrnTrace(grn) {
  const purchaseOrder = SUPPLIER_PURCHASE_ORDERS.find((row) => row.po_number === grn.po_number)
  const material = getMaterialByName(grn.material_name)
  const pendingInspection = grn.status === 'Inspection Pending'

  return {
    trace_label: 'Supplier GRN Trace',
    reference_number: grn.grn_number,
    subtitle_primary: grn.supplier_name,
    subtitle_secondary: grn.material_name,
    summary_fields: [
      field('Supplier', grn.supplier_name),
      field('PO number', grn.po_number),
      field('Material', grn.material_name),
      field('Received qty', `${grn.received_qty} ${material?.uom || ''}`.trim()),
      field('Accepted qty', `${grn.accepted_qty} ${material?.uom || ''}`.trim()),
      field('Status', grn.status),
    ],
    phases: [
      {
        key: 'order',
        label: 'Source PO',
        status: 'done',
        data: grid([
          field('PO number', grn.po_number),
          field('PO date', purchaseOrder?.po_date || '-'),
          field('Ordered qty', `${purchaseOrder?.qty || 0} ${material?.uom || ''}`.trim()),
          field('Department', purchaseOrder?.requesting_dept || '-'),
        ]),
      },
      {
        key: 'receipt',
        label: 'Receipt posting',
        status: 'done',
        data: grid([
          field('GRN date', grn.grn_date),
          field('Received qty', `${grn.received_qty} ${material?.uom || ''}`.trim()),
          field('Accepted qty', `${grn.accepted_qty} ${material?.uom || ''}`.trim()),
          field('Rejected qty', `${grn.rejected_qty} ${material?.uom || ''}`.trim()),
        ]),
      },
      {
        key: 'qc',
        label: 'Inspection decision',
        status: pendingInspection ? 'in_progress' : grn.rejected_qty > 0 ? 'issue' : 'done',
        data: note(
          pendingInspection
            ? 'Receipt is waiting for inspection approval before inventory posting.'
            : grn.rejected_qty > 0
              ? `${grn.rejected_qty} units are blocked for supplier feedback.`
              : 'Receipt has been inspected and fully accepted.'
        ),
      },
      {
        key: 'availability',
        label: 'Inventory availability',
        status: pendingInspection ? 'pending' : 'done',
        data: note(
          pendingInspection
            ? 'Accepted stock will appear in available inventory after inspection closure.'
            : `${grn.accepted_qty} ${material?.uom || ''}`.trim() + ' is now available in stores.',
          pendingInspection ? 'neutral' : 'success'
        ),
      },
    ],
    status_log: [
      { date: `${grn.grn_date}T10:20:00`, event: 'GRN created', by: 'Stores', detail: `${grn.received_qty} units received against ${grn.po_number}.` },
      { date: `${grn.grn_date}T15:05:00`, event: pendingInspection ? 'Inspection queued' : 'Inspection cleared', by: 'Quality', detail: pendingInspection ? 'Awaiting QA signoff.' : `${grn.accepted_qty} units released to stock.` },
    ],
  }
}

function buildVendorGrnTrace(grn) {
  const purchaseOrder = VENDOR_PURCHASE_ORDERS.find((row) => row.po_number === grn.po_number)
  const linkedWorkOrder = WORKORDERS.find((row) => row.wo_number === grn.linked_wo)
  const pendingInspection = grn.status === 'Inspection Pending'

  return {
    trace_label: 'Vendor GRN Trace',
    reference_number: grn.grn_number,
    subtitle_primary: grn.vendor_name,
    subtitle_secondary: `${grn.item_name} | ${grn.linked_wo}`,
    summary_fields: [
      field('Vendor', grn.vendor_name),
      field('Vendor PO', grn.po_number),
      field('Linked WO', grn.linked_wo),
      field('Received qty', `${grn.received_qty} Pcs`),
      field('Accepted qty', `${grn.accepted_qty} Pcs`),
      field('Status', grn.status),
    ],
    phases: [
      {
        key: 'order',
        label: 'Source vendor PO',
        status: 'done',
        data: grid([
          field('Vendor PO', grn.po_number),
          field('PO date', purchaseOrder?.po_date || '-'),
          field('Process', purchaseOrder?.process_name || '-'),
          field('Linked customer', linkedWorkOrder?.customer_name || '-'),
        ]),
      },
      {
        key: 'receipt',
        label: 'Material inward',
        status: 'done',
        data: grid([
          field('GRN date', grn.grn_date),
          field('Received qty', `${grn.received_qty} Pcs`),
          field('Accepted qty', `${grn.accepted_qty} Pcs`),
          field('Rejected qty', `${grn.rejected_qty} Pcs`),
        ]),
      },
      {
        key: 'qc',
        label: 'Return inspection',
        status: pendingInspection ? 'in_progress' : grn.rejected_qty > 0 ? 'issue' : 'done',
        data: note(
          pendingInspection
            ? 'Returned parts are under inspection before they can re-enter production.'
            : grn.rejected_qty > 0
              ? `${grn.rejected_qty} pcs are blocked for rework or vendor feedback.`
              : 'Returned parts passed inspection and are ready for the next internal process.'
        ),
      },
      {
        key: 'production',
        label: 'Back to work order',
        status: pendingInspection ? 'pending' : 'done',
        data: note(
          pendingInspection
            ? `Release back to ${grn.linked_wo} will happen after inspection closure.`
            : `${grn.accepted_qty} pcs are now available again to continue ${grn.linked_wo}.`,
          pendingInspection ? 'neutral' : 'success'
        ),
      },
    ],
    status_log: [
      { date: `${grn.grn_date}T09:55:00`, event: 'Vendor inward posted', by: 'Stores', detail: `${grn.received_qty} pcs received from ${grn.vendor_name}.` },
      { date: `${grn.grn_date}T14:25:00`, event: pendingInspection ? 'Inspection queued' : 'Inspection closed', by: 'Quality', detail: pendingInspection ? 'Waiting for final acceptance entry.' : `${grn.accepted_qty} pcs cleared for production use.` },
    ],
  }
}

function buildTraceForMatch(match) {
  if (!match) return null
  if (match.type === 'work_order') return buildWorkOrderTrace(match.record)
  if (match.type === 'supplier_po') return buildSupplierPoTrace(match.record)
  if (match.type === 'vendor_po') return buildVendorPoTrace(match.record)
  if (match.type === 'supplier_grn') return buildSupplierGrnTrace(match.record)
  if (match.type === 'vendor_grn') return buildVendorGrnTrace(match.record)
  return null
}

export function buildDashboardSuggestionsPayload(query) {
  const normalized = String(query || '').trim()
  if (normalized.length < 2) {
    return { query: normalized, items: [] }
  }

  const items = buildSearchDocuments()
    .filter((doc) => doc.is_open)
    .map((doc) => ({ doc, score: rankSearchDocument(doc, normalized) }))
    .filter((entry) => entry.score > 14)
    .sort((left, right) => right.score - left.score)
    .slice(0, 8)
    .map(({ doc }) => ({
      id: doc.id,
      document_number: doc.document_number,
      document_type: doc.document_type,
      party_name: doc.party_name,
      status: doc.status,
      description: doc.description,
      trace_query: doc.trace_query,
      target_hash: doc.target_hash,
    }))

  return { query: normalized, items }
}

export function buildDashboardSearchPayload(query) {
  const normalized = String(query || '').trim()
  const exact = findLifecycleDocument(normalized)
  const matches = buildSearchDocuments()
    .map((doc) => ({ doc, score: rankSearchDocument(doc, normalized) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 24)

  const groupsMap = new Map()
  for (const { doc } of matches) {
    if (!groupsMap.has(doc.family)) {
      groupsMap.set(doc.family, { key: doc.family, title: doc.family_title, items: [] })
    }
    groupsMap.get(doc.family).items.push(toResultItem(doc))
  }

  return {
    query: normalized,
    found: Boolean(exact) || matches.length > 0,
    total_results: matches.length,
    exact_match: exact
      ? {
          trace_query: exact.record.wo_number || exact.record.po_number || exact.record.grn_number,
          document_type: exact.type,
        }
      : null,
    groups: Array.from(groupsMap.values()),
  }
}

export function buildDashboardDocumentTracePayload(query) {
  return buildTraceForMatch(findLifecycleDocument(query))
}

export function buildDashboardWoTracePayload(query) {
  const match = findLifecycleDocument(query)
  if (!match || match.type !== 'work_order') return null
  return buildTraceForMatch(match)
}
