import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  Boxes,
  ClipboardList,
  CreditCard,
  IndianRupee,
  Package,
  ShoppingBag,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiGet } from '../../services/api'
import { KpiCard } from '../../components/common/KpiCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'
import { formatDateIST, formatINR } from '../../utils/format'

const PIE_COLORS = ['#147D73', '#172D4A', '#D97706', '#16A34A', '#DC2626', '#64748B']

export function AdminDashboardPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiGet('/dashboard')
      .then(setData)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="text-sm text-[#64748B] py-12 text-center">Loading live analytics…</div>
  }

  const k = data?.kpis || {}
  const charts = data?.charts || {}
  const recent = data?.recent_orders || []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Business Overview</h1>
          <p className="text-sm text-[#64748B]">Live wholesale metrics calculated from database records</p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/purchases"
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#172D4A] hover:bg-slate-50"
          >
            + Record Purchase
          </Link>
          <Link
            to="/admin/orders"
            className="px-3.5 py-2 rounded-lg bg-[#147D73] text-xs font-semibold text-white hover:bg-[#0F665E]"
          >
            View Orders
          </Link>
        </div>
      </div>

      {/* 12 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Today's Sales" value={formatINR(k.today_sales)} icon={IndianRupee} tone="teal" />
        <KpiCard title="Monthly Sales" value={formatINR(k.month_sales)} icon={TrendingUp} tone="navy" />
        <KpiCard title="Total Orders" value={k.orders ?? 0} subtitle={`${k.pending_orders ?? 0} pending`} icon={ClipboardList} tone="navy" />
        <KpiCard title="Pending Orders" value={k.pending_orders ?? 0} icon={Activity} tone="amber" />
        <KpiCard title="Registered Retailers" value={k.retailers ?? 0} subtitle={`${k.pending_retailers ?? 0} awaiting approval`} icon={Users} tone="navy" />
        <KpiCard title="Active Retailers" value={k.active_retailers ?? 0} icon={UserCheck} tone="green" />
        <KpiCard title="Medicine Products" value={k.products ?? 0} icon={Package} tone="navy" />
        <KpiCard title="Available Stock Units" value={(k.stock_units ?? 0).toLocaleString('en-IN')} subtitle={`Valuation: ${formatINR(k.inventory_valuation)}`} icon={Boxes} tone="teal" />
        <KpiCard title="Low-Stock Products" value={k.low_stock ?? 0} icon={AlertTriangle} tone="amber" />
        <KpiCard title="Expiring Batches (90d)" value={k.expiring_batches ?? 0} subtitle={`${k.expired_batches ?? 0} expired`} icon={AlertTriangle} tone="red" />
        <KpiCard title="Outstanding Receivables" value={formatINR(k.outstanding)} icon={CreditCard} tone="amber" />
        <KpiCard title="Total Purchases" value={k.purchases ?? 0} icon={ShoppingBag} tone="navy" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-[#172D4A] mb-4">Purchase vs Sales (Monthly)</h2>
          {charts.purchase_vs_sales?.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.purchase_vs_sales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="sales" name="Sales (₹)" fill="#147D73" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="purchases" name="Purchases (₹)" fill="#172D4A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No monthly trend data yet" description="Record purchases and orders to populate the comparison chart." />
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-[#172D4A] mb-4">Order Status Distribution</h2>
          {charts.order_status_distribution?.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.order_status_distribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {charts.order_status_distribution.map((_: any, idx: number) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No orders yet" description="Order status breakdown will appear once orders are created." />
          )}
        </div>
      </div>

      {/* Recent Orders & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172D4A]">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-[#147D73] hover:underline">
              View all →
            </Link>
          </div>
          {recent.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[#64748B] uppercase">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Retailer</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.map((o: any) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#172D4A]">
                        <Link to={`/admin/orders/${o.id}`} className="hover:text-[#147D73]">
                          {o.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{o.retailer}</td>
                      <td className="px-4 py-3">{o.source}</td>
                      <td className="px-4 py-3 text-[#64748B]">{formatDateIST(o.date)}</td>
                      <td className="px-4 py-3 font-medium">{formatINR(o.total)}</td>
                      <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No recent orders" description="Orders placed via portal, phone, or WhatsApp will appear here." />
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#172D4A]">Operations Watch</h2>
          <Link to="/admin/retailers/pending" className="flex items-center justify-between p-3 rounded-lg bg-amber-50/70 border border-amber-200/60 hover:bg-amber-50">
            <span className="text-xs font-medium text-[#172D4A]">Pending retailer approvals</span>
            <span className="text-sm font-bold text-[#D97706]">{k.pending_retailers ?? 0}</span>
          </Link>
          <Link to="/admin/inventory/expiring" className="flex items-center justify-between p-3 rounded-lg bg-red-50/70 border border-red-200/60 hover:bg-red-50">
            <span className="text-xs font-medium text-[#172D4A]">Expiring / expired batches</span>
            <span className="text-sm font-bold text-[#DC2626]">{(k.expiring_batches ?? 0) + (k.expired_batches ?? 0)}</span>
          </Link>
          <Link to="/admin/medicines" className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100">
            <span className="text-xs font-medium text-[#172D4A]">Low-stock products</span>
            <span className="text-sm font-bold text-[#172D4A]">{k.low_stock ?? 0}</span>
          </Link>
          <Link to="/admin/orders" className="flex items-center justify-between p-3 rounded-lg bg-teal-50/60 border border-teal-200/60 hover:bg-teal-50">
            <span className="text-xs font-medium text-[#172D4A]">Orders awaiting dispatch</span>
            <span className="text-sm font-bold text-[#147D73]">{k.pending_orders ?? 0}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
