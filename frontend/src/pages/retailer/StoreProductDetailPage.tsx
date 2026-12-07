import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ShoppingCart } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { Medicine } from '../../types'
import { formatINR } from '../../utils/format'

export function StoreProductDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [med, setMed] = useState<Medicine | null>(null)
  const [qty, setQty] = useState(1)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    apiGet<Medicine>(`/medicines/${id}`).then((m) => {
      setMed(m)
      setQty(m.min_order_qty || 1)
    })
  }, [id])

  if (!med) return <div className="p-8 text-center text-xs text-[#64748B]">Loading product…</div>

  async function addToCart() {
    if (!med) return
    await apiPost('/cart', { medicine_id: med.id, quantity: qty })
    setNotice('Added to cart.')
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Link to="/store/catalogue" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#147D73]">
        <ArrowLeft className="w-4 h-4" /> Back to Catalogue
      </Link>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-100 text-[#64748B]">{med.category}</span>
            <h1 className="text-2xl font-bold text-[#172D4A] mt-2">{med.name}</h1>
            <p className="text-sm text-[#64748B]">{med.brand} • {med.manufacturer}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-[#147D73]">{formatINR(med.wholesale_price)}</div>
            <div className="text-xs text-[#64748B]">MRP {formatINR(med.mrp)} • GST {med.gst_rate}%</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl text-xs">
          <div><span className="text-[#64748B]">Composition</span><div className="font-semibold mt-0.5">{med.composition || '—'}</div></div>
          <div><span className="text-[#64748B]">Strength</span><div className="font-semibold mt-0.5">{med.strength || '—'}</div></div>
          <div><span className="text-[#64748B]">Pack Size</span><div className="font-semibold mt-0.5">{med.pack_size || '—'}</div></div>
          <div><span className="text-[#64748B]">Available</span><div className="font-semibold mt-0.5 text-[#16A34A]">{med.available} units</div></div>
        </div>

        {med.description && <p className="text-xs text-[#64748B]">{med.description}</p>}

        {notice && <div className="p-3 rounded-lg bg-teal-50 text-xs text-[#172D4A] font-medium">{notice}</div>}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t">
          <label className="text-xs font-semibold text-[#172D4A] flex items-center gap-2">
            Quantity
            <input
              type="number"
              min={med.min_order_qty || 1}
              max={Math.max(1, med.available)}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="w-24 px-3 py-2 border rounded-lg"
            />
          </label>
          <button
            disabled={med.available <= 0}
            onClick={addToCart}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#147D73] text-white text-xs font-semibold disabled:opacity-40"
          >
            <ShoppingCart className="w-4 h-4" /> Add to Cart
          </button>
          <button onClick={() => navigate('/store/cart')} className="px-4 py-2.5 rounded-lg border text-xs font-semibold text-[#172D4A]">
            Go to Cart
          </button>
        </div>
      </div>
    </div>
  )
}
