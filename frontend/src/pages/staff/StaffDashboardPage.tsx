import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, ClipboardList, Package, PlusCircle, ShoppingBag, Truck, Users } from 'lucide-react'
import { apiGet } from '../../services/api'
import { KpiCard } from '../../components/common/KpiCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import { formatDateIST } from '../../utils/format'

export function StaffDashboardPage() {
  const [data, setData] = useState<any>(null)

  useEffect(() => {
    apiGet('/dashboard').then(setData).catch(() => {})
  }, [])

  const k = data?.kpis || {}
  const recent = data?.recent_orders || []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Staff Operations Workspace</h1>
          <p className="text-sm text-[#64748B]">Process orders, receive stock, pack dispatches, and record payments</p>
        </div>
        <Link to="/staff/orders/new" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
          <PlusCircle className="w-4 h-4" /> New Phone / WhatsApp Order
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Pending Orders" value={k.pending_orders ?? 0} icon={ClipboardList} tone="amber" />
        <KpiCard title="Active Retailers" value={k.active_retailers ?? 0} icon={Users} tone="green" />
        <KpiCard title="Available Stock Units" value={(k.stock_units ?? 0).toLocaleString('en-IN')} icon={Boxes} tone="teal" />
        <KpiCard title="Expiring Batches (90d)" value={k.expiring_batches ?? 0} icon={Package} tone="red" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-semibold">
        <Link to="/staff/purchases" className="bg-white border rounded-xl p-4 flex items-center gap-3 hover:border-[#147D73]">
          <ShoppingBag className="w-5 h-5 text-[#147D73]" /> Receive Incoming Purchase Stock
        </Link>
        <Link to="/staff/dispatch" className="bg-white border rounded-xl p-4 flex items-center gap-3 hover:border-[#147D73]">
          <Truck className="w-5 h-5 text-[#147D73]" /> Packing & Dispatch Queue
        </Link>
        <Link to="/staff/payments" className="bg-white border rounded-xl p-4 flex items-center gap-3 hover:border-[#147D73]">
          Record Customer Payment
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b font-bold text-sm text-[#172D4A]">Recent Orders Queue</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Retailer</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {recent.map((o: any) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-semibold"><Link to={`/staff/orders/${o.id}`} className="text-[#147D73] hover:underline">{o.order_number}</Link></td>
                <td className="px-4 py-3">{o.retailer}</td>
                <td className="px-4 py-3">{o.source}</td>
                <td className="px-4 py-3 text-[#64748B]">{formatDateIST(o.date)}</td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
