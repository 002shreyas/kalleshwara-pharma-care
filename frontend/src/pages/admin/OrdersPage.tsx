import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ClipboardList, Copy, MessageCircle, PackageCheck, Truck, XCircle } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { OrderSummary } from '../../types'
import { formatDateIST, formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'

export function OrdersPage() {
  const { user } = useAuth()
  const basePath = user?.role === 'staff' ? '/staff/orders' : '/admin/orders'
  const [orders, setOrders] = useState<OrderSummary[]>([])
  const [status, setStatus] = useState('')
  const [source, setSource] = useState('')

  async function load() {
    const p = new URLSearchParams()
    if (status) p.set('status', status)
    if (source) p.set('source', source)
    setOrders(await apiGet<OrderSummary[]>(`/orders?${p.toString()}`))
  }

  useEffect(() => {
    load()
  }, [status, source])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Orders Management</h1>
          <p className="text-sm text-[#64748B]">Online portal, WhatsApp, phone, and staff-entered orders</p>
        </div>
        <div className="flex gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-lg border bg-white text-xs">
            <option value="">All Statuses</option>
            {['CONFIRMED', 'PACKING', 'DISPATCHED', 'DELIVERED', 'CANCELLED'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={source} onChange={(e) => setSource(e.target.value)} className="px-3 py-2 rounded-lg border bg-white text-xs">
            <option value="">All Sources</option>
            {['ONLINE_PORTAL', 'WHATSAPP', 'PHONE', 'STAFF_ENTRY'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Order No.</th>
                  <th className="px-4 py-3">Retailer</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#172D4A]">{o.order_number}</td>
                    <td className="px-4 py-3">{o.retailer}</td>
                    <td className="px-4 py-3">{o.source}</td>
                    <td className="px-4 py-3 text-[#64748B]">{formatDateIST(o.created_at)}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(o.total)}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`${basePath}/${o.id}`} className="text-[#147D73] font-semibold hover:underline">Manage →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={ClipboardList} title="No orders found" description="Orders will appear here once created." />
        )}
      </div>
    </div>
  )
}

export function OrderDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const backPath = user?.role === 'staff' ? '/staff/orders' : '/admin/orders'
  const [order, setOrder] = useState<any>(null)
  const [waText, setWaText] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setOrder(await apiGet(`/orders/${id}`))
  }

  useEffect(() => {
    load()
  }, [id])

  async function action(endpoint: string, msg: string) {
    try {
      await apiPost(`/orders/${id}/${endpoint}`)
      setNotice(msg)
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Action failed')
    }
  }

  async function loadWa() {
    const res: any = await apiGet(`/orders/${id}/whatsapp-text`)
    setWaText(res.message)
  }

  if (!order) return <div className="p-8 text-center text-xs text-[#64748B]">Loading order…</div>

  return (
    <div className="space-y-5">
      <Link to={backPath} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#147D73]">
        <ArrowLeft className="w-4 h-4" /> Back to Orders
      </Link>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div>
            <h1 className="text-xl font-bold text-[#172D4A]">{order.order_number}</h1>
            <p className="text-xs text-[#64748B]">{order.retailer} • Source: {order.source} • {formatDateIST(order.created_at)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            {order.status === 'CONFIRMED' && (
              <button onClick={() => action('pack', 'Order moved to PACKING.')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
                <PackageCheck className="w-3.5 h-3.5" /> Start Packing
              </button>
            )}
            {(order.status === 'CONFIRMED' || order.status === 'PACKING') && (
              <button onClick={() => action('dispatch', 'Order dispatched and stock deducted.')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
                <Truck className="w-3.5 h-3.5" /> Dispatch
              </button>
            )}
            {order.status === 'DISPATCHED' && (
              <button onClick={() => action('deliver', 'Order marked as DELIVERED.')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold">
                Mark Delivered
              </button>
            )}
            {['CONFIRMED', 'PACKING'].includes(order.status) && (
              <button onClick={() => action('cancel', 'Order cancelled and reserved stock released.')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold">
                <XCircle className="w-3.5 h-3.5" /> Cancel
              </button>
            )}
            <button onClick={loadWa} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#172D4A]">
              <MessageCircle className="w-3.5 h-3.5 text-[#16A34A]" /> WhatsApp Summary
            </button>
          </div>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Batch (FEFO)</th>
              <th className="px-3 py-2">Qty</th>
              <th className="px-3 py-2">Unit Price</th>
              <th className="px-3 py-2">GST</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {order.lines.map((l: any) => (
              <tr key={l.id}>
                <td className="px-3 py-2.5 font-semibold">{l.product_name}</td>
                <td className="px-3 py-2.5 font-mono">{l.batch_number}</td>
                <td className="px-3 py-2.5">{l.quantity}</td>
                <td className="px-3 py-2.5">{formatINR(l.unit_price)}</td>
                <td className="px-3 py-2.5">{l.gst_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end gap-6 text-xs pt-3 border-t">
          <span>Subtotal: <strong>{formatINR(order.subtotal)}</strong></span>
          <span>GST: <strong>{formatINR(order.tax_amount)}</strong></span>
          <span className="text-sm text-[#172D4A]">Total: <strong>{formatINR(order.total)}</strong></span>
        </div>

        {waText && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold text-[#172D4A]">
              <span>Ready-to-Send WhatsApp Confirmation</span>
              <button
                onClick={() => navigator.clipboard.writeText(waText)}
                className="inline-flex items-center gap-1 text-[#147D73]"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-[#172D4A]">{waText}</pre>
          </div>
        )}
      </div>
    </div>
  )
}
