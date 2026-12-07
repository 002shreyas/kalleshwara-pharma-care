import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Trash2 } from 'lucide-react'
import { apiDelete, apiGet, apiPost } from '../../services/api'
import { formatINR } from '../../utils/format'
import { EmptyState } from '../../components/common/EmptyState'

export function StoreCartCheckoutPage({ checkout = false }: { checkout?: boolean }) {
  const navigate = useNavigate()
  const [cart, setCart] = useState<any>({ items: [], subtotal: 0, tax_amount: 0, total: 0 })
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const [c, prof]: any = await Promise.all([apiGet('/cart'), apiGet('/retailer-portal/profile')])
    setCart(c)
    if (!deliveryAddress && prof?.address) {
      setDeliveryAddress(`${prof.address}, ${prof.city || ''} ${prof.pincode || ''}`.trim())
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function updateQty(medicineId: number, qty: number) {
    if (qty <= 0) {
      await apiDelete(`/cart/${medicineId}`)
    } else {
      await apiPost('/cart', { medicine_id: medicineId, quantity: qty })
    }
    await load()
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const order: any = await apiPost('/orders', {
        source: 'ONLINE_PORTAL',
        delivery_address: deliveryAddress,
        notes,
        lines: cart.items.map((i: any) => ({ medicine_id: i.medicine_id, quantity: i.quantity })),
      })
      navigate(`/store/orders/${order.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed')
    } finally {
      setBusy(false)
    }
  }

  if (!cart.items.length) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8">
        <EmptyState icon={ShoppingCart} title="Your cart is empty" description="Browse the wholesale catalogue to add medicines." />
        <div className="text-center">
          <Link to="/store/catalogue" className="inline-block px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
            Browse Catalogue
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b font-bold text-sm text-[#172D4A]">
          {checkout ? 'Review Order Items' : 'Shopping Cart'}
        </div>
        <div className="divide-y divide-slate-100">
          {cart.items.map((item: any) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-bold text-[#172D4A]">{item.name}</div>
                <div className="text-[#64748B]">{item.brand} • {item.pack_size} • {formatINR(item.unit_price)} + {item.gst_rate}% GST</div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => updateQty(item.medicine_id, Number(e.target.value))}
                  className="w-16 px-2 py-1 border rounded text-center"
                />
                <div className="w-24 text-right font-bold">{formatINR(item.line_total)}</div>
                <button onClick={() => updateQty(item.medicine_id, 0)} className="text-slate-400 hover:text-[#DC2626]">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={placeOrder} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit text-xs">
        <h2 className="text-sm font-bold text-[#172D4A]">Order Summary</h2>
        <div className="space-y-2 border-b pb-3">
          <div className="flex justify-between"><span className="text-[#64748B]">Subtotal</span><span>{formatINR(cart.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-[#64748B]">GST</span><span>{formatINR(cart.tax_amount)}</span></div>
          <div className="flex justify-between text-sm font-bold text-[#172D4A]"><span>Total</span><span>{formatINR(cart.total)}</span></div>
        </div>

        <label className="block">
          Delivery Address *
          <textarea required rows={2} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg" />
        </label>
        <label className="block">
          Delivery Instructions
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes…" className="mt-1 w-full px-3 py-2 border rounded-lg" />
        </label>

        {error && <div className="p-2.5 rounded-lg bg-red-50 text-[#DC2626]">{error}</div>}

        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-lg bg-[#147D73] text-white font-semibold hover:bg-[#0F665E]"
        >
          {busy ? 'Placing Order…' : 'Confirm & Place Order'}
        </button>
      </form>
    </div>
  )
}
