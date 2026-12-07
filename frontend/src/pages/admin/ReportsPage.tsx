import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { API_BASE, apiGet } from '../../services/api'
import { formatINR } from '../../utils/format'

export function ReportsPage() {
  const [profit, setProfit] = useState<any>(null)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  async function load() {
    const p = new URLSearchParams()
    if (fromDate) p.set('from_date', fromDate)
    if (toDate) p.set('to_date', toDate)
    setProfit(await apiGet(`/reports/profitability?${p.toString()}`))
  }

  useEffect(() => {
    load()
  }, [fromDate, toDate])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Reports & Business Analytics</h1>
          <p className="text-sm text-[#64748B]">Revenue, collections, COGS, and gross margin calculated from database records</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['orders', 'inventory', 'payments'].map((rt) => (
            <a
              key={rt}
              href={`${API_BASE}/reports/export/${rt}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#172D4A] hover:bg-slate-50 capitalize"
            >
              <Download className="w-3.5 h-3.5 text-[#147D73]" /> Export {rt}
            </a>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center text-xs">
        <label className="flex items-center gap-2">From<input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-2.5 py-1.5 border rounded-lg" /></label>
        <label className="flex items-center gap-2">To<input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-2.5 py-1.5 border rounded-lg" /></label>
      </div>

      {profit && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Revenue (excl. GST)</div><div className="text-xl font-bold mt-1">{formatINR(profit.revenue_excl_gst)}</div></div>
            <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">GST Collected</div><div className="text-xl font-bold mt-1">{formatINR(profit.gst_collected)}</div></div>
            <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Cash Collections</div><div className="text-xl font-bold text-[#147D73] mt-1">{formatINR(profit.cash_collections)}</div></div>
            <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Cost of Goods Sold</div><div className="text-xl font-bold mt-1">{formatINR(profit.cost_of_goods_sold)}</div></div>
            <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Gross Margin ({profit.gross_margin_pct}%)</div><div className="text-xl font-bold text-[#16A34A] mt-1">{formatINR(profit.gross_margin)}</div></div>
          </div>

          <div className="bg-white rounded-xl border p-5">
            <h2 className="text-sm font-bold text-[#172D4A] mb-4">Sales by Ordering Channel</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={profit.by_source || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Total (₹)" fill="#147D73" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
