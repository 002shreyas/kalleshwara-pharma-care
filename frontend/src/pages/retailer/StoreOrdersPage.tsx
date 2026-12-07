import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ClipboardList, FileText } from 'lucide-react'
import { API_BASE, apiGet } from '../../services/api'
import { OrderSummary } from '../../types'
import { formatDateIST, formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'

export function StoreOrdersPage() {
  const [orders, setOrders] = useState<OrderSummary[]>([])
  useEffect(() => {
    apiGet<OrderSummary[]>('/orders').then(setOrders)
  }, [])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#172D4A]">My Orders</h1>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {orders.length ? (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-3">Order No.</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-[#172D4A]">{o.order_number}</td>
                  <td className="px-4 py-3 text-[#64748B]">{formatDateIST(o.created_at)}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(o.total)}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/store/orders/${o.id}`} className="text-[#147D73] font-semibold hover:underline">View →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState icon={ClipboardList} title="No orders yet" description="Orders you place will appear here." />
        )}
      </div>
    </div>
  )
}

export function StoreOrderDetailPage() {
  const { id } = useParams()
  const [order, setOrder] = useState<any>(null)
  useEffect(() => {
    apiGet(`/orders/${id}`).then(setOrder)
  }, [id])

  if (!order) return <div className="p-8 text-center text-xs text-[#64748B]">Loading order…</div>

  return (
    <div className="space-y-5">
      <Link to="/store/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#147D73]">
        <ArrowLeft className="w-4 h-4" /> Back to Orders
      </Link>
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div>
            <h1 className="text-xl font-bold text-[#172D4A]">Order {order.order_number}</h1>
            <p className="text-xs text-[#64748B]">Placed {formatDateIST(order.created_at)}</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={order.status} />
            {order.invoice && (
              <a
                href={`${API_BASE}/invoices/${order.invoice.id}/pdf`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172D4A] text-white text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" /> Invoice PDF
              </a>
            )}
          </div>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Batch</th>
              <th className="px-3 py-2">Qty</th>
              <th className="px-3 py-2">Rate</th>
              <th className="px-3 py-2">GST</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {order.lines.map((l: any) => (
              <tr key={l.id}>
                <td className="px-3 py-2 font-semibold">{l.product_name}</td>
                <td className="px-3 py-2 font-mono">{l.batch_number}</td>
                <td className="px-3 py-2">{l.quantity}</td>
                <td className="px-3 py-2">{formatINR(l.unit_price)}</td>
                <td className="px-3 py-2">{l.gst_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end text-sm font-bold text-[#172D4A] pt-2 border-t">
          Total (incl. GST): {formatINR(order.total)}
        </div>
      </div>
    </div>
  )
}
