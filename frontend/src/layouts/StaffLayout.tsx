import {
  Boxes,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  PlusCircle,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react'
import { NavItem, PortalShell } from './PortalShell'

const STAFF_NAV: NavItem[] = [
  { to: '/staff/dashboard', label: 'Staff Dashboard', icon: LayoutDashboard },
  { to: '/staff/orders/new', label: 'New Phone / WA Order', icon: PlusCircle },
  { to: '/staff/orders', label: 'Orders Queue', icon: ClipboardList },
  { to: '/staff/purchases', label: 'Receive Purchases', icon: ShoppingBag },
  { to: '/staff/inventory', label: 'Batch Inventory', icon: Boxes },
  { to: '/staff/dispatch', label: 'Packing & Dispatch', icon: Truck },
  { to: '/staff/payments', label: 'Record Payments', icon: CreditCard },
  { to: '/staff/retailers', label: 'Medical Stores', icon: Users },
]

export function StaffLayout() {
  return <PortalShell portalLabel="Staff Operations" navItems={STAFF_NAV} />
}
