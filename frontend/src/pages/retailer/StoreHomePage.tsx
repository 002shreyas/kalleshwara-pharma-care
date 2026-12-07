import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ClipboardList, Package, Search, ShoppingCart } from 'lucide-react'
import { apiGet } from '../../services/api'
import { formatDateIST, formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'

export function StoreHomePage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<any>(null)
  const [orders, setOrders] = useState<any[]>([])
  const [ledger, setLedger] = useState<any>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    apiGet('/retailer-portal/profile').then(setProfile).catch(() => {})
    apiGet<any[]>('/orders').then((res) => setOrders(res.slice(0, 5))).catch(() => {})
    apiGet<any[]>('/ledger').then((res) => setLedger(res[0] || null)).catch(() => {})
  }, [])

  function submitSearch(e: React.FormEvent) {
    e.preventDefault()
    navigate(`/store/catalogue?q=${encodeURIComponent(search)}`)
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#172D4A] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-teal-300 uppercase tracking-wider">Approved B2B Partner</div>
          <h1 className="text-2xl font-bold mt-1">{profile?.store_name || 'Welcome to Kalleshwara Pharma Care'}</h1>
          <p className="text-xs text-slate-300 mt-1">
            Licence: {profile?.licence_number || '—'} • Valid until {profile?.licence_valid_until || '—'}
          </p>
        </div>
        <form onSubmit={submitSearch} className="flex w-full md:w-96 bg-white rounded-xl overflow-hidden p-1">
          <div className="flex items-center pl-3 text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search medicines, composition, brand…"
            className="flex-1 px-3 py-2 text-xs text-[#172D4A] focus:outline-none"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
            Search
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-[#64748B]">Credit Limit</div>
          <div className="text-xl font-bold text-[#172D4A] mt-1">{formatINR(ledger?.credit_limit ?? profile?.credit_limit)}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-[#64748B]">Outstanding Balance</div>
          <div className="text-xl font-bold text-[#D97706] mt-1">{formatINR(ledger?.outstanding)}</div>
        </div>
        <Link to="/store/catalogue" className="bg-teal-50 border border-teal-200 rounded-xl p-4 flex items-center justify-between hover:bg-teal-100/70">
          <div>
            <div className="text-xs font-semibold text-[#147D73]">Browse Wholesale Catalogue</div>
            <div className="text-sm font-bold text-[#172D4A] mt-1">Order Medicines Online</div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#147D73]" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#172D4A] flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#147D73]" /> Recent Orders
            </h2>
            <Link to="/store/orders" className="text-xs font-semibold text-[#147D73]">View all</Link>
          </div>
          {orders.length ? (
            <div className="divide-y text-xs">
              {orders.map((o) => (
                <Link key={o.id} to={`/store/orders/${o.id}`} className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-1 rounded">
                  <div>
                    <div className="font-semibold text-[#172D4A]">{o.order_number}</div>
                    <div className="text-[#64748B]">{formatDateIST(o.created_at)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatINR(o.total)}</div>
                    <StatusBadge status={o.status} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">No orders placed yet.</p>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#172D4A] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#147D73]" /> Quick Actions
            </h2>
            <p className="text-xs text-[#64748B] mt-1">Manage your cart, invoices, and store profile.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4 text-xs font-semibold">
            <Link to="/store/cart" className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#147D73]" /> Open Cart
            </Link>
            <Link to="/store/invoices" className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center gap-2">
              Download Invoices
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
