'use client'
import { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import Sidebar from '../components/layout/Sidebar'
import Dashboard from '../components/dashboard/Dashboard'
import DepartmentList from '../components/departments/DepartmentList'
import UserList from '../components/users/UserList'
import CustomerList from '../components/customers/CustomerList'
import SupplierList from '../components/suppliers/SupplierList'
import VendorList from '../components/vendors/VendorList'
import MachineList from '../components/machines/MachineList'
import MachineServiceList from '../components/machines/MachineServiceList'
import InstrumentList from '../components/instruments/InstrumentList'
import CalibrationList from '../components/calibrations/CalibrationList'
import HsnList from '../components/hsn/HsnList'
import WorkOrderList from '../components/workorders/WorkOrderList'
import CompanySettings from '../components/company/CompanySettings'
import InvoiceList from '../components/invoices/InvoiceList'
import CustomerPaymentList from '../components/payments/CustomerPaymentList'
import CustomerDebitNoteList from '../components/debitnotes/CustomerDebitNoteList'
import SupplierDebitNoteList from '../components/debitnotes/SupplierDebitNoteList'
import VendorDebitNoteList from '../components/debitnotes/VendorDebitNoteList'
import CustomerOutwardGRNList from '../components/customers/CustomerOutwardGRNList'
import CustomerInwardGRNList from '../components/customers/customer-inward-grn/CustomerInwardGRNList'
import SupplierPOList from '../components/suppliers/SupplierPOList'
import BOMList from '../components/bom/BOMList'
import BOMTemplateManager from '../components/bom/BOMTemplateManager'
import SupplierGRNList from '../components/inventory/SupplierGRNList'
import MaterialList from '../components/inventory/MaterialList'
import MaterialCreate from '../components/inventory/MaterialCreate'
import MaterialView from '../components/inventory/MaterialView'
import WarehouseInventory from '../components/inventory/WarehouseInventory'
import SupplierInvoiceList from '../components/suppliers/SupplierInvoiceList'
import SupplierPaymentList from '../components/suppliers/SupplierPaymentList'
import VendorPOList from '../components/vendors/VendorPOList'
import VendorInvoiceList from '../components/vendors/VendorInvoiceList'
import VendorOutwardGRNList from '../components/vendors/VendorOutwardGRNList'
import VendorInwardGRNList from '../components/vendors/VendorInwardGRNList'
import VendorPaymentList from '../components/vendors/VendorPaymentList'
import EmployeeList from '../components/hr/EmployeeList'
import AttendanceGrid from '../components/hr/AttendanceGrid'
import OvertimeGrid from '../components/hr/OvertimeGrid'
import SalaryCalculator from '../components/hr/SalaryCalculator'
import PayrollSettings from '../components/hr/PayrollSettings'
import SalaryAdvanceRegister from '../components/hr/SalaryAdvanceRegister'
import QualityLossRecovery from '../components/hr/QualityLossRecovery'
import PayslipList from '../components/hr/PayslipList'
import LeaveManagement from '../components/hr/LeaveManagement'
import RecruitmentManager from '../components/hr/RecruitmentManager'
import ProductionLog from '../components/production/ProductionLog'
import ProcessMaster from '../components/production/ProcessMaster'
import WOWorkflow from '../components/production/WOWorkflow'
import ProductionWOBOM from '../components/production/ProductionWOBOM'
import ProductionScheduler from '../components/production/ProductionScheduler'
import WorkflowTemplateManager from '../components/production/WorkflowTemplateManager'
import DailyProductionLog from '../components/production/DailyProductionLog'
import MachineVendorList from '../components/machine_vendors/MachineVendorList'
import MachineVendorInvoiceList from '../components/machine_vendors/MachineVendorInvoiceList'
import MachineVendorPaymentList from '../components/machine_vendors/MachineVendorPaymentList'
import ProformaInvoiceList from '../components/proforma/ProformaInvoiceList'
import SalesRFQModule from '../components/sales/SalesRFQModule'
import RFQLifecycleManager from '../components/sales/RFQLifecycleManager'
import AuthScreen from '../components/auth/AuthScreen'
import { AuthProvider, useAuth } from '../components/auth/AuthContext'
import InternalProcurementManager from '../components/internal_procurement/InternalProcurementManager'
import AllCompaniesList from '../components/superadmin/AllCompaniesList'
import ReportsModule from '../components/reports/ReportsModule'
import KpiDashboard from '../components/reports/KpiDashboard'
import ErrorBoundary from '../components/ErrorBoundary'
import LandingPage from '@/components/landing/LandingPage'
import AskEkos from '@/components/ai/AskEkos'
import WhatsAppSettings from '@/components/whatsapp/WhatsAppSettings'
import { getAccessibleTabIdsForUser, getFirstAccessibleTabForUser } from '../lib/module-access'

function AppShell() {
  const { user, logout, isLoading } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const syncFromHash = () => {
      const hash = window.location.hash.replace('#', '').split('?')[0]
      if (hash === 'login') setShowAuth(true)
    }
    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  // Close auth modal with Escape
  useEffect(() => {
    if (!showAuth) return
    const onKey = (event) => {
      if (event.key === 'Escape') setShowAuth(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showAuth])
  const accessibleTabs = useMemo(() => new Set(getAccessibleTabIdsForUser(user)), [user])
  const firstAccessibleTab = useMemo(() => getFirstAccessibleTabForUser(user), [user])
  const hashAliases = useMemo(() => ({
    invoices: 'customer-invoices',
    'customer-credit-notes': 'customer-invoices',
    'holiday-calendar': 'leave-management',
    'salary-calculator': 'payroll-run'
  }), [])

  useEffect(() => {
    if (!user) return

    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').split('?')[0]
      const requestedTab = hashAliases[hash] || hash
      const requestedParentTab = requestedTab.includes('/') ? requestedTab.split('/')[0] : null

      if (requestedTab && accessibleTabs.has(requestedTab)) {
        setActiveTab(requestedTab)
      } else if (requestedParentTab && accessibleTabs.has(requestedParentTab)) {
        setActiveTab(requestedParentTab)
      } else {
        setActiveTab(firstAccessibleTab)
        if (window.location.hash.replace('#', '').split('?')[0] !== firstAccessibleTab) {
          window.location.hash = firstAccessibleTab
        }
      }
    }

    handleHashChange()
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [user, accessibleTabs, firstAccessibleTab, hashAliases])

  useEffect(() => {
    const nextCollapsed = activeTab === 'production-scheduler'
    queueMicrotask(() => setIsSidebarCollapsed(nextCollapsed))
  }, [activeTab])

  const getQueryParam = (param) => {
    const hash = window.location.hash
    const queryStart = hash.indexOf('?')
    if (queryStart === -1) return null
    const params = new URLSearchParams(hash.substring(queryStart + 1))
    return params.get(param)
  }

  const handleMaterialNavigate = (action, id = null) => {
    if (action === 'material-create') {
      window.location.hash = 'material-create'
      setActiveTab('material-create')
    } else if (action === 'material-view' && id) {
      window.location.hash = `material-view?id=${id}`
      setActiveTab('material-view')
    } else if (action === 'material-edit' && id) {
      window.location.hash = `material-edit?id=${id}`
      setActiveTab('material-edit')
    }
  }

  if (isLoading) {
    return (
      <div className="erp-shell flex h-screen items-center justify-center">
        <div className="erp-panel rounded-lg border border-border px-8 py-7 text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600"></div>
          <p className="text-sm font-semibold text-slate-800">Loading workspace</p>
          <p className="mt-1 text-xs text-slate-500">Preparing your manufacturing desk.</p>
        </div>
      </div>
    )
  }

  if (!user && !isLoading) {
    return (
      <>
        <LandingPage onSignIn={() => setShowAuth(true)} />
        {showAuth && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="relative z-10 w-full">
              <AuthScreen />
            </div>
            {/* Close button — pinned to viewport so it's always visible while scrolling */}
            <button
              type="button"
              onClick={() => setShowAuth(false)}
              aria-label="Close sign in"
              className="fixed right-5 top-5 z-20 inline-flex items-center gap-2 rounded-xl bg-[#1A1C1E] px-4 py-2.5 text-sm font-semibold text-white shadow-lg ring-1 ring-white/10 transition-all hover:bg-black hover:shadow-xl active:scale-95"
            >
              <X className="size-5" strokeWidth={2.5} />
              Close
            </button>
          </div>
        )}
      </>
    )
  }

  if (!user) {
    return <AuthScreen />
  }

  const effectiveActiveTab = accessibleTabs.has(activeTab) ? activeTab : firstAccessibleTab

  const renderContent = () => {
    switch (effectiveActiveTab) {
      case 'dashboard':
        return <Dashboard />
      case 'company':
        return <CompanySettings />
      case 'whatsapp':
        return <WhatsAppSettings />
      case 'departments':
        return <DepartmentList />
      case 'users':
        return <UserList />
      case 'customers':
        return <CustomerList />
      case 'suppliers':
        return <SupplierList />
      case 'vendors':
        return <VendorList />
      case 'machines':
        return <MachineList />
      case 'instruments':
        return <InstrumentList />
      case 'machine-service':
        return <MachineServiceList />
      case 'calibrations':
        return <CalibrationList />
      case 'machine-vendors':
        return <MachineVendorList />
      case 'machine-vendor-invoices':
        return <MachineVendorInvoiceList />
      case 'machine-vendor-payments':
        return <MachineVendorPaymentList />
      case 'sales-rfq':
        return <SalesRFQModule />
      case 'rfq-lifecycle':
        return <RFQLifecycleManager />
      case 'proforma-customer':
        return <ProformaInvoiceList piType="customer" />
      case 'proforma-vendor':
        return <ProformaInvoiceList piType="vendor" />
      case 'hsn':
        return <HsnList />
      case 'workorders':
        return <WorkOrderList />
      case 'bom':
        return <BOMList />
      case 'bom-templates':
        return <BOMTemplateManager />
      case 'customer-invoices':
        return <InvoiceList />
      case 'customer-payments':
        return <CustomerPaymentList />
      case 'customer-debit-notes':
        return <CustomerDebitNoteList />
      case 'customer-outward-grn':
        return <CustomerOutwardGRNList />
      case 'customer-inward-grn':
        return <CustomerInwardGRNList />
      case 'supplier-purchase-orders':
        return <SupplierPOList />
      case 'supplier-invoices':
        return <SupplierInvoiceList />
      case 'supplier-payments':
        return <SupplierPaymentList />
      case 'supplier-debit-notes':
        return <SupplierDebitNoteList />
      case 'supplier-grn':
        return <SupplierGRNList />
      case 'material-master':
        return <MaterialList onNavigate={handleMaterialNavigate} />
      case 'material-create':
        return <MaterialCreate onBack={() => setActiveTab('material-master')} />
      case 'material-edit':
        return <MaterialCreate editingId={getQueryParam('id')} onBack={() => setActiveTab('material-master')} />
      case 'material-view':
        return (
          <MaterialView
            materialId={getQueryParam('id')}
            onBack={() => setActiveTab('material-master')}
            onEdit={(id) => { window.location.hash = `material-edit?id=${id}`; setActiveTab('material-edit') }}
          />
        )
      case 'warehouse-inventory':
        if (typeof window !== 'undefined') {
          return <WarehouseInventory onAddMaterial={() => handleMaterialNavigate('material-create')} />
        }
        return null
      case 'vendor-purchase-orders':
        return <VendorPOList />
      case 'vendor-invoices':
        return <VendorInvoiceList />
      case 'vendor-outward-grn':
        return <VendorOutwardGRNList />
      case 'vendor-inward-grn':
        return <VendorInwardGRNList />
      case 'vendor-payments':
        return <VendorPaymentList />
      case 'vendor-debit-notes':
        return <VendorDebitNoteList />
      case 'employees':
        return <EmployeeList seedRecruitmentId={getQueryParam('recruitment_id')} />
      case 'leave-management':
        return <LeaveManagement />
      case 'attendance':
        return <AttendanceGrid />
      case 'overtime':
        return <OvertimeGrid />
      case 'payroll-settings':
        return <PayrollSettings />
      case 'salary-advances':
        return <SalaryAdvanceRegister />
      case 'quality-loss-recovery':
        return <QualityLossRecovery />
      case 'payroll-run':
      case 'salary-calculator':
        return <SalaryCalculator />
      case 'payslips':
        return <PayslipList />
      case 'interview-schedule':
        return <RecruitmentManager defaultTab="scheduled" />
      case 'interview-lifecycle':
        return <RecruitmentManager defaultTab="lifecycle" />
      case 'daily-production':
        return <DailyProductionLog />
      case 'quality-control':
        return <ProductionLog />
      case 'process-master':
        return <ProcessMaster />
      case 'wo-workflow':
        return <WOWorkflow />
      case 'production-wo-bom':
        return <ProductionWOBOM />
      case 'production-scheduler':
        return (
          <ProductionScheduler
            sidebarCollapsed={isSidebarCollapsed}
            onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
          />
        )
      case 'workflow-templates':
        return <WorkflowTemplateManager />
      case 'internal-procurement-requests':
        return <InternalProcurementManager key="internal-procurement-requests" defaultSection="requests" />
      case 'internal-procurement-approvals':
        return <InternalProcurementManager key="internal-procurement-approvals" defaultSection="approvals" />
      case 'internal-procurement-vendors':
        return <InternalProcurementManager key="internal-procurement-vendors" defaultSection="vendors" />
      case 'internal-procurement-pos':
        return <InternalProcurementManager key="internal-procurement-pos" defaultSection="pos" />
      case 'internal-procurement-invoices':
        return <InternalProcurementManager key="internal-procurement-invoices" defaultSection="invoices" />
      case 'internal-procurement-payments':
        return <InternalProcurementManager key="internal-procurement-payments" defaultSection="payments" />
      case 'daily-reports':
        return <ReportsModule />
      case 'kpi-dashboard':
        return <KpiDashboard />
      case 'superadmin-all-companies':
        return <AllCompaniesList />
      default:
        return <Dashboard />
    }
  }

  const splitPanePages = ['wo-workflow', 'production-scheduler', 'daily-production']
  const isSplitPane = splitPanePages.includes(effectiveActiveTab)
  const schedulerOverlaySidebar = false
  const userInitials = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.trim().toUpperCase() || user.username?.slice(0, 2).toUpperCase() || 'MK'

  return (
    <div className="erp-shell flex min-h-screen">
      <Sidebar
        activeTab={effectiveActiveTab}
        setActiveTab={setActiveTab}
      />

      <div className="hidden">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
          {userInitials}
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-sm font-semibold text-slate-900">{user.full_name || user.username}</p>
          <p className="truncate text-xs text-slate-500">{user.company_name} • ID {user.company_id}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Logout
        </button>
      </div>

      <main className={`flex min-w-0 flex-1 flex-col ${schedulerOverlaySidebar ? 'ml-0' : 'ml-14'} ${isSplitPane ? 'overflow-hidden' : ''}`}>
        <div
          className="sticky top-0 z-30 border-b border-border/60 px-8 py-4"
          style={{
            background: 'rgba(247,248,245,0.85)',
            backdropFilter: 'saturate(140%) blur(12px)',
            WebkitBackdropFilter: 'saturate(140%) blur(12px)',
            boxShadow: '0 1px 0 rgba(0,0,0,0.02), 0 4px 16px -8px rgba(0,0,0,0.04)'
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-3">
              <div className="flex h-2 w-2 rounded-full" style={{ background: '#A8C5A0', boxShadow: '0 0 0 4px rgba(168,197,160,0.18)' }} />
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.2em] text-slate-500 uppercase">EKOS ERP</p>
                <p className="truncate text-sm font-semibold text-slate-900">{user.company_name || 'Manufacturing workspace'}</p>
              </div>
            </div>
            <div
              className="flex items-center gap-3 rounded-xl border border-border/60 bg-white/80 px-2 py-1.5 transition-all duration-200 hover:shadow-md hover:-translate-y-px"
              style={{
                boxShadow: '0 1px 2px rgba(0,0,0,0.04), 0 4px 12px -4px rgba(0,0,0,0.04)'
              }}
            >
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-[#1A1C1E] transition-transform hover:scale-105"
                style={{
                  background: 'linear-gradient(135deg, #A8C5A0 0%, #88A683 100%)',
                  boxShadow: '0 2px 8px rgba(168,197,160,0.4), inset 0 1px 0 rgba(255,255,255,0.3)'
                }}
              >
                {userInitials}
              </div>
              <div className="hidden min-w-0 sm:block pr-1">
                <p className="truncate text-sm font-semibold text-slate-900 leading-tight">{user.full_name || user.username}</p>
                <p className="truncate text-[11px] text-slate-500 leading-tight">{user.company_name} · ID {user.company_id}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition-all duration-150 hover:bg-slate-100 hover:text-slate-900 active:scale-95"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
        <div className={isSplitPane ? 'min-h-0 min-w-0 flex-1 overflow-hidden' : 'min-w-0 flex-1 p-6 lg:p-8'}>
          <ErrorBoundary resetKey={effectiveActiveTab}>
            {renderContent()}
          </ErrorBoundary>
        </div>
      </main>
      {(user?.is_platform_superadmin || user?.is_super_admin) && <AskEkos />}
    </div>
  )
}

export default function Page() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  )
}
