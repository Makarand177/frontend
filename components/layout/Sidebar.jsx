'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  AlertTriangle,
  Banknote,
  Building2,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  FileText,
  FileSpreadsheet,
  Gauge,
  GitBranch,
  Home,
  LayoutTemplate,
  Lightbulb,
  LogOut,
  MessageCircle,
  Package,
  Ruler,
  Search,
  Settings,
  Shield,
  Store,
  Truck,
  UserCheck,
  Users,
  UsersRound,
  Warehouse,
  Wrench,
  X
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { getVisibleModuleAccessSections } from '@/lib/module-access'
import { fetchProtectedFileObjectUrl, revokeObjectUrl } from '@/lib/auth-url'

const sectionIcons = {
  main: Home,
  organization: Building2,
  masterData: Store,
  machineManagement: Wrench,
  salesManagement: ClipboardList,
  sales: FileText,
  production: Wrench,
  purchase: Truck,
  subcontracting: UsersRound,
  inventory: Warehouse,
  internalProcurement: ClipboardList,
  reports: FileSpreadsheet,
  hr: UserCheck,
  superadmin: Shield
}

const itemIcons = {
  dashboard: Home,
  company: Building2,
  departments: UsersRound,
  users: Users,
  whatsapp: MessageCircle,
  customers: Store,
  suppliers: Truck,
  vendors: UsersRound,
  hsn: Package,
  machines: Wrench,
  instruments: Ruler,
  'machine-service': Wrench,
  calibrations: Gauge,
  'machine-vendors': Wrench,
  'machine-vendor-invoices': FileText,
  'machine-vendor-payments': Banknote,
  'sales-rfq': ClipboardList,
  'rfq-lifecycle': GitBranch,
  workorders: FileText,
  bom: Package,
  'customer-inward-grn': Download,
  'customer-outward-grn': Truck,
  'customer-invoices': FileText,
  'customer-payments': FileText,
  'customer-debit-notes': FileText,
  'proforma-customer': Banknote,
  'process-master': Settings,
  'workflow-templates': LayoutTemplate,
  'wo-workflow': GitBranch,
  'production-scheduler': Calendar,
  'daily-production': FileText,
  'quality-control': UserCheck,
  'supplier-purchase-orders': FileText,
  'supplier-grn': Truck,
  'supplier-invoices': FileText,
  'supplier-payments': FileText,
  'supplier-debit-notes': FileText,
  'vendor-purchase-orders': FileText,
  'vendor-invoices': FileText,
  'vendor-outward-grn': Truck,
  'vendor-inward-grn': Truck,
  'vendor-payments': FileText,
  'vendor-debit-notes': FileText,
  'proforma-vendor': Banknote,
  'material-master': Package,
  'warehouse-inventory': Warehouse,
  'internal-procurement-requests': ClipboardList,
  'internal-procurement-approvals': UserCheck,
  'internal-procurement-vendors': UsersRound,
  'internal-procurement-pos': FileText,
  'internal-procurement-invoices': FileText,
  'internal-procurement-payments': Banknote,
  'daily-reports': FileSpreadsheet,
  'kpi-dashboard': FileSpreadsheet,
  employees: Users,
  attendance: UserCheck,
  overtime: Clock,
  'payroll-settings': Settings,
  'salary-advances': Banknote,
  'quality-loss-recovery': AlertTriangle,
  'leave-management': Calendar,
  'payroll-run': Calculator,
  payslips: FileText,
  'interview-schedule': Calendar,
  'interview-lifecycle': GitBranch,
  'platform-superadmin-all-companies': Shield
}

const SAGE = '#A8C5A0'
const RAIL_BG = '#23262A'
const PANEL_BG = '#2A2D32'

export default function Sidebar({ activeTab, setActiveTab, collapsed = false, overlayMode = false, onClose = null }) {
  const { user, logout } = useAuth()
  const [companyLogoUrl, setCompanyLogoUrl] = useState(null)
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef(null)
  const [expandedSections, setExpandedSections] = useState({})

  const getInitials = (name) => {
    if (!name) return 'EK'
    const words = name.split(' ').filter((word) => word.length > 0)
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase()
    return (words[0][0] + words[words.length - 1][0]).toUpperCase()
  }

  useEffect(() => {
    let isCancelled = false
    const companyLogoRecordId = user?.company_id ? String(user.company_id) : 'current'

    setCompanyLogoUrl((previousUrl) => {
      if (previousUrl?.startsWith('blob:')) {
        revokeObjectUrl(previousUrl)
      }
      return null
    })

    if (!user?.company_logo_path) {
      return () => { isCancelled = true }
    }

    fetchProtectedFileObjectUrl('company-logo', companyLogoRecordId)
      .then(({ objectUrl }) => {
        if (isCancelled) {
          revokeObjectUrl(objectUrl)
          return
        }
        setCompanyLogoUrl(objectUrl)
      })
      .catch(() => {
        if (!isCancelled) setCompanyLogoUrl(null)
      })

    return () => { isCancelled = true }
  }, [user?.company_id, user?.company_logo_path])

  useEffect(() => () => {
    if (companyLogoUrl?.startsWith('blob:')) revokeObjectUrl(companyLogoUrl)
  }, [companyLogoUrl])

  // Close account menu on outside click
  useEffect(() => {
    if (!accountMenuOpen) return undefined
    const handler = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [accountMenuOpen])

  const menuItems = useMemo(() => (
    getVisibleModuleAccessSections(user)
      .map((section) => ({
        ...section,
        icon: sectionIcons[section.section] || FileText,
        items: section.items.map((item) => ({
          id: item.tabId,
          label: item.label,
          icon: itemIcons[item.key] || itemIcons[item.tabId] || FileText,
          key: item.key
        }))
      }))
  ), [user])

  // Auto-expand the section containing activeTab whenever the panel opens
  const activeSection = useMemo(() => {
    return menuItems.find((s) => s.items.some((i) => i.id === activeTab))?.section || null
  }, [menuItems, activeTab])

  useEffect(() => {
    if (isPanelOpen && activeSection) {
      setExpandedSections((prev) => ({ ...prev, [activeSection]: true }))
    }
  }, [isPanelOpen, activeSection])

  const filteredMenuItems = useMemo(() => {
    if (!searchQuery.trim()) return menuItems
    const query = searchQuery.toLowerCase()
    return menuItems
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => item.label.toLowerCase().includes(query) || section.title.toLowerCase().includes(query))
      }))
      .filter((section) => section.items.length > 0)
  }, [menuItems, searchQuery])

  const visibleExpandedSections = searchQuery.trim()
    ? filteredMenuItems.reduce((acc, section) => ({ ...acc, [section.section]: true }), { ...expandedSections })
    : expandedSections

  const toggleSection = (sectionKey) => {
    setExpandedSections((prev) => {
      const isCurrentlyOpen = prev[sectionKey]
      // Close all others, toggle the clicked one
      return menuItems.reduce((acc, section) => {
        acc[section.section] = section.section === sectionKey ? !isCurrentlyOpen : false
        return acc
      }, {})
    })
  }

  const closePanel = () => {
    setIsPanelOpen(false)
  }

  const handleNavigate = (tabId) => {
    window.location.hash = tabId
    setActiveTab(tabId)
    closePanel()
    if (overlayMode && typeof onClose === 'function') onClose()
  }

  return (
    <>
      {/* Backdrop when panel is open */}
      <AnimatePresence>
        {isPanelOpen && (
          <motion.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closePanel}
            className="fixed inset-0 z-40"
            style={{ background: 'rgba(15,17,19,0.4)', backdropFilter: 'blur(2px)' }}
          />
        )}
      </AnimatePresence>

      {/* RAIL — always visible, 56px wide */}
      <motion.div
        initial={{ x: -20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="fixed left-0 top-0 z-50 flex h-[100dvh] w-14 flex-col items-center justify-between py-4"
        style={{
          background: RAIL_BG,
          boxShadow: '4px 0 20px rgba(0,0,0,0.18)'
        }}
      >
        {/* Top: logo */}
        <motion.button
          whileHover={{ scale: 1.06, rotate: -3 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handleNavigate('dashboard')}
          className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl text-xs font-black text-[#1A1C1E] shadow-lg"
          style={{
            background: `linear-gradient(135deg, ${SAGE} 0%, #88A683 100%)`,
            boxShadow: '0 4px 16px rgba(168,197,160,0.35)'
          }}
          title={user?.company_name || 'EKOS'}
        >
          {companyLogoUrl ? (
            <img src={companyLogoUrl} alt={`${user?.company_name || 'Company'} logo`} className="h-full w-full object-contain bg-white/95 p-1" />
          ) : (
            getInitials(user?.company_name || 'EKOS')
          )}
        </motion.button>

        {/* Middle: vertical line + ALL MODULES pill */}
        <div className="relative flex flex-1 items-center justify-center">
          <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-white/[0.08]" />
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setIsPanelOpen((open) => !open)}
            className="relative z-10 flex h-44 w-9 flex-col items-center justify-center rounded-full border transition-colors"
            style={{
              background: isPanelOpen ? `${SAGE}1f` : 'rgba(255,255,255,0.02)',
              borderColor: isPanelOpen ? `${SAGE}66` : 'rgba(255,255,255,0.10)'
            }}
            title="All modules"
          >
            <span
              className="text-[10px] font-bold tracking-[0.18em] uppercase select-none"
              style={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
                color: SAGE
              }}
            >
              All Modules
            </span>
          </motion.button>
        </div>

        {/* Bottom: account menu */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative" ref={accountMenuRef}>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setAccountMenuOpen((open) => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[10px] font-bold text-white shadow-sm transition-all"
              style={{
                background: accountMenuOpen ? `${SAGE}1f` : 'rgba(255,255,255,0.08)',
                border: `1px solid ${accountMenuOpen ? SAGE + '66' : 'rgba(255,255,255,0.12)'}`
              }}
              title={user?.full_name || user?.username || 'Account'}
            >
              {getInitials(user?.full_name || user?.username || 'AN')}
            </motion.button>
            <AnimatePresence>
              {accountMenuOpen && (
                <motion.div
                  key="account-menu"
                  initial={{ opacity: 0, x: -8, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -8, scale: 0.95 }}
                  transition={{ duration: 0.16 }}
                  className="absolute bottom-0 left-12 z-[60] w-56 origin-bottom-left rounded-xl border border-white/[0.08] py-2"
                  style={{
                    background: PANEL_BG,
                    boxShadow: '0 12px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04)'
                  }}
                >
                  <div className="px-4 py-2 border-b border-white/[0.06]">
                    <p className="text-sm font-semibold text-white truncate">{user?.full_name || user?.username}</p>
                    <p className="text-[11px] text-white/55 truncate">{user?.company_name} · ID {user?.company_id}</p>
                  </div>
                  <button
                    onClick={() => { setAccountMenuOpen(false); logout() }}
                    className="mt-1 flex w-full items-center gap-3 px-4 py-2 text-sm text-white/80 hover:bg-white/[0.05] hover:text-white transition-colors"
                  >
                    <LogOut size={14} />
                    Logout
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>

      {/* MODULES PANEL — single panel with inline accordion */}
      <AnimatePresence>
        {isPanelOpen && (
          <motion.div
            key="modules-panel"
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="fixed left-14 top-0 z-50 flex h-[100dvh] w-72 flex-col"
            style={{
              background: PANEL_BG,
              boxShadow: '8px 0 32px rgba(0,0,0,0.25)',
              borderLeft: '1px solid rgba(255,255,255,0.04)'
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.18em] text-white/40 uppercase">EKOS ERP</p>
                <p className="mt-0.5 truncate text-sm font-bold text-white">{user?.company_name || 'Workspace'}</p>
              </div>
              <button
                onClick={closePanel}
                className="flex h-7 w-7 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
                title="Close"
              >
                <X size={14} />
              </button>
            </div>

            {/* Search */}
            <div className="border-b border-white/[0.06] p-3">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search modules..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] py-2.5 pl-9 pr-3 text-sm text-white placeholder-white/35 transition-all focus:border-transparent focus:bg-white/[0.07] focus:outline-none focus:ring-2"
                  style={{
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)',
                    '--tw-ring-color': `${SAGE}55`
                  }}
                />
              </div>
            </div>

            {/* Sections — inline accordion */}
            <nav className="slim-scrollbar flex-1 overflow-y-auto p-2">
              {filteredMenuItems.map((section, sectionIndex) => {
                const SectionIcon = section.icon
                const isSectionOpen = visibleExpandedSections[section.section]
                const hasActiveChild = section.items.some((item) => item.id === activeTab)

                return (
                  <motion.div
                    key={section.section}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: sectionIndex * 0.025, duration: 0.22 }}
                    className="mb-1"
                  >
                    <button
                      onClick={() => toggleSection(section.section)}
                      className={`group relative flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                        hasActiveChild
                          ? 'bg-white/[0.06] text-white'
                          : 'text-white/75 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      {hasActiveChild && (
                        <motion.div
                          layoutId="active-section-rail-v2"
                          className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full"
                          style={{ background: SAGE }}
                        />
                      )}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SectionIcon
                          size={16}
                          className="flex-shrink-0"
                          style={{ color: hasActiveChild ? SAGE : undefined }}
                        />
                        <span className="truncate text-[13px] font-semibold">{section.title}</span>
                      </div>
                      <motion.div
                        animate={{ rotate: isSectionOpen ? 0 : -90 }}
                        transition={{ duration: 0.2 }}
                      >
                        <ChevronDown size={13} className="text-white/40" />
                      </motion.div>
                    </button>

                    <AnimatePresence initial={false}>
                      {isSectionOpen && (
                        <motion.div
                          key="content"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{
                            height: { duration: 0.25, ease: [0.16, 1, 0.3, 1] },
                            opacity: { duration: 0.18 }
                          }}
                          className="overflow-hidden"
                        >
                          <div className="ml-4 mt-1 space-y-0.5 border-l border-white/[0.06] pl-2 pb-1">
                            {section.items.map((item, itemIndex) => {
                              const ItemIcon = item.icon
                              const isActive = activeTab === item.id

                              return (
                                <motion.button
                                  key={item.id}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: itemIndex * 0.025, duration: 0.18 }}
                                  whileHover={{ x: 2 }}
                                  onClick={() => handleNavigate(item.id)}
                                  className={`relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition-colors ${
                                    isActive
                                      ? 'font-semibold text-[#1A1C1E]'
                                      : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                                  }`}
                                  style={isActive ? {
                                    background: SAGE,
                                    boxShadow: `0 2px 12px ${SAGE}40, inset 0 1px 0 rgba(255,255,255,0.2)`
                                  } : undefined}
                                >
                                  <ItemIcon size={13} className="flex-shrink-0" />
                                  <span className="truncate">{item.label}</span>
                                </motion.button>
                              )
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )
              })}

              {searchQuery && filteredMenuItems.length === 0 && (
                <div className="py-8 text-center text-sm text-white/40">
                  No modules found for &quot;{searchQuery}&quot;
                </div>
              )}
            </nav>

            {/* Footer accent */}
            <div className="h-px" style={{ background: `linear-gradient(90deg, transparent 0%, ${SAGE}40 50%, transparent 100%)` }} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
