import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Package, Plus, Search, ShoppingCart } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { Medicine } from '../../types'
import { formatINR } from '../../utils/format'
import { EmptyState } from '../../components/common/EmptyState'

export function StoreCataloguePage() {
  const [searchParams] = useSearchParams()
  const [q, setQ] = useState(searchParams.get('q') || '')
  const [category, setCategory] = useState('')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [items, setItems] = useState<Medicine[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [notice, setNotice] = useState('')

  async function load() {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (category) params.set('category', category)
    if (inStockOnly) params.set('in_stock_only', 'true')
    const [res, cats] = await Promise.all([
      apiGet<{ items: Medicine[] }>(`/medicines?${params.toString()}`),
      apiGet<string[]>('/medicines/categories'),
    ])
    setItems(res.items)
    setCategories(cats)
  }

  useEffect(() => {
    load()
  }, [q, category, inStockOnly])

  async function addToCart(m: Medicine) {
    try {
      await apiPost('/cart', { medicine_id: m.id, quantity: m.min_order_qty || 1 })
      setNotice(`Added ${m.name} to cart.`)
      setTimeout(() => setNotice(''), 2500)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not add to cart')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Wholesale Medicine Catalogue</h1>
          <p className="text-sm text-[#64748B]">Search by medicine name, brand, manufacturer, or composition</p>
        </div>
        <Link
          to="/store/cart"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold"
        >
          <ShoppingCart className="w-4 h-4" /> View Cart
        </Link>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search medicines, brand, composition…"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
        >
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-[#172D4A] cursor-pointer">
          <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
          In stock only
        </label>
      </div>

      {items.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((m) => (
            <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-[#64748B]">{m.category}</span>
                  <span className={`text-[11px] font-semibold ${m.available > 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                    {m.available > 0 ? `${m.available} in stock` : 'Out of stock'}
                  </span>
                </div>
                <Link to={`/store/product/${m.id}`} className="block mt-2 text-sm font-bold text-[#172D4A] hover:text-[#147D73]">
                  {m.name}
                </Link>
                <div className="text-xs text-[#64748B] mt-0.5">{m.brand} • {m.pack_size}</div>
                <div className="text-[11px] text-[#64748B] mt-1 line-clamp-1">{m.composition}</div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-base font-bold text-[#147D73]">{formatINR(m.wholesale_price)}</div>
                  <div className="text-[10px] text-[#64748B]">MRP {formatINR(m.mrp)} • GST {m.gst_rate}%</div>
                </div>
                <button
                  disabled={m.available <= 0}
                  onClick={() => addToCart(m)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#172D4A] text-white text-xs font-semibold hover:bg-[#147D73] disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={Package} title="No medicines matched" description="Try a different search term or category filter." />
      )}
    </div>
  )
}
