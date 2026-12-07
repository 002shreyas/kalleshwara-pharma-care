import {
  Activity,
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  Package,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react'
import { NavItem, PortalShell } from './PortalShell'

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/medicines', label: 'Medicines', icon: Package },
  { to: '/admin/inventory', label: 'Inventory & Import', icon: Boxes },
  { to: '/admin/inventory/batches', label: 'Batches', icon: FileSpreadsheet },
  { to: '/admin/inventory/expiring', label: 'Expiring Stock', icon: Activity },
  { to: '/admin/inventory/movements', label: 'Stock Ledger', icon: History },
  { to: '/admin/suppliers', label: 'Suppliers', icon: Building2 },
  { to: '/admin/purchases', label: 'Purchases', icon: ShoppingBag },
  { to: '/admin/retailers', label: 'Retailers', icon: Users },
  { to: '/admin/retailers/pending', label: 'Pending Approvals', icon: UserCheck },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/dispatch', label: 'Dispatch', icon: Truck },
  { to: '/admin/invoices', label: 'Invoices & Billing', icon: FileText },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/ledger', label: 'Credit Ledger', icon: BookOpen },
  { to: '/admin/returns', label: 'Returns & Quarantine', icon: RotateCcw },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/admin/staff', label: 'Staff & Permissions', icon: ShieldCheck },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: History },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export function AdminLayout() {
  return <PortalShell portalLabel="Owner / Admin" navItems={ADMIN_NAV} />
}
