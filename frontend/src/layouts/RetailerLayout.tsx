import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ClipboardList, CreditCard, FileText, Home, LogOut, Package, ShoppingCart, User } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { BrandLogo } from '../components/common/BrandLogo'

const STORE_NAV = [
  { to: '/store/home', label: 'Home', icon: Home },
  { to: '/store/catalogue', label: 'Catalogue', icon: Package },
  { to: '/store/cart', label: 'Cart', icon: ShoppingCart },
  { to: '/store/orders', label: 'Orders', icon: ClipboardList },
  { to: '/store/invoices', label: 'Invoices', icon: FileText },
  { to: '/store/payments', label: 'Payments', icon: CreditCard },
  { to: '/store/profile', label: 'Profile', icon: User },
]

export function RetailerLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/store/login')
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA] pb-16 md:pb-0">
      <header className="bg-[#172D4A] text-white sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <BrandLogo dark />
          <nav className="hidden md:flex items-center gap-1">
            {STORE_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive ? 'bg-[#147D73] text-white' : 'text-slate-200 hover:bg-white/10'
                  }`
                }
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="text-xs text-teal-200 hidden sm:inline truncate max-w-[160px]">
              {user?.full_name || user?.email}
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 flex justify-around py-1.5 z-30">
        {STORE_NAV.slice(0, 5).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
                isActive ? 'text-[#147D73]' : 'text-[#64748B]'
              }`
            }
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
