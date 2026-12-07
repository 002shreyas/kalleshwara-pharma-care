import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Truck } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'
import { formatDateIST } from '../../utils/format'

export function DispatchPage() {
  const { user } = useAuth()
  const orderBase = user?.role === 'staff' ? '/staff/orders' : '/admin/orders'
  const [items, setItems] = useState<any[]>([])

  async function load() {
    setItems(await apiGet<any[]>('/dispatches'))
  }

  useEffect(() => {
    load()
  }, [])

  async function markDispatched(orderId: number) {
    await apiPost(`/orders/${orderId}/dispatch`)
    await load()
  }

  async function markDelivered(orderId: number) {
    await apiPost(`/orders/${orderId}/deliver`)
    await load()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#172D4A]">Dispatch & Delivery Management</h1>
        <p className="text-sm text-[#64748B]">Pack orders, dispatch batches, and confirm medical store deliveries</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Dispatch No.</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Retailer</th>
                  <th className="px-4 py-3">Dispatched At</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#172D4A]">{d.dispatch_number}</td>
                    <td className="px-4 py-3">
                      <Link to={`${orderBase}/${d.order_id}`} className="text-[#147D73] font-semibold hover:underline">
                        {d.order_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{d.retailer}</td>
                    <td className="px-4 py-3 text-[#64748B]">{formatDateIST(d.dispatched_at)}</td>
                    <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {(d.status === 'READY_TO_PACK' || d.status === 'PACKING') && (
                        <button onClick={() => markDispatched(d.order_id)} className="px-2.5 py-1 rounded bg-[#147D73] text-white font-semibold">
                          Dispatch
                        </button>
                      )}
                      {d.status === 'DISPATCHED' && (
                        <button onClick={() => markDelivered(d.order_id)} className="px-2.5 py-1 rounded bg-[#16A34A] text-white font-semibold">
                          Delivered
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={Truck} title="No dispatches yet" description="Confirmed orders automatically enter the packing & dispatch queue." />
        )}
      </div>
    </div>
  )
}
