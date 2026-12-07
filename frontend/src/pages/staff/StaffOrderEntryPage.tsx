import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { Medicine, Retailer } from '../../types'
import { formatINR } from '../../utils/format'

export function StaffOrderEntryPage() {
  const navigate = useNavigate()
  const [retailers, setRetailers] = useState<Retailer[]>([])
  const [medicines, setMedicines] = useState<Medicine[]>([])
  const [retailerId, setRetailerId] = useState('')
  const [source, setSource] = useState<'WHATSAPP' | 'PHONE' | 'STAFF_ENTRY'>('WHATSAPP')
  const [whatsappRef, setWhatsappRef] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([{ medicine_id: '', quantity: 1 }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    apiGet<Retailer[]>('/retailers?status=APPROVED').then(setRetailers)
    apiGet<{ items: Medicine[] }>('/medicines?page_size=200').then((r) => setMedicines(r.items))
  }, [])

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const created: any = await apiPost('/orders', {
        retailer_id: Number(retailerId),
        source,
        whatsapp_ref: whatsappRef,
        notes,
        lines: lines.map((l) => ({ medicine_id: Number(l.medicine_id), quantity: Number(l.quantity) })),
      })
      navigate(`/staff/orders/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order creation failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#172D4A]">Quick Phone / WhatsApp Order Entry</h1>
        <p className="text-sm text-[#64748B]">Enter orders received via telephone or WhatsApp with live FEFO stock reservation</p>
      </div>

      <form onSubmit={submitOrder} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            Approved Medical Store *
            <select required value={retailerId} onChange={(e) => setRetailerId(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg">
              <option value="">Select retailer…</option>
              {retailers.map((r) => (
                <option key={r.id} value={r.id}>{r.store_name} ({r.phone})</option>
              ))}
            </select>
          </label>
          <label className="block">
            Order Source *
            <select value={source} onChange={(e) => setSource(e.target.value as any)} className="mt-1 w-full px-3 py-2 border rounded-lg">
              <option value="WHATSAPP">WHATSAPP</option>
              <option value="PHONE">PHONE</option>
              <option value="STAFF_ENTRY">STAFF_ENTRY</option>
            </select>
          </label>
          <label className="block">
            WhatsApp / Call Reference
            <input value={whatsappRef} onChange={(e) => setWhatsappRef(e.target.value)} placeholder="e.g. Call log or WA msg ref" className="mt-1 w-full px-3 py-2 border rounded-lg" />
          </label>
          <label className="block">
            Notes
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional delivery notes" className="mt-1 w-full px-3 py-2 border rounded-lg" />
          </label>
        </div>

        <div className="space-y-2 pt-2 border-t">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#172D4A]">Order Lines</span>
            <button type="button" onClick={() => setLines((p) => [...p, { medicine_id: '', quantity: 1 }])} className="inline-flex items-center gap-1 text-[#147D73] font-semibold">
              <Plus className="w-3.5 h-3.5" /> Add Item
            </button>
          </div>
          {lines.map((l, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <select
                required
                value={l.medicine_id}
                onChange={(e) => setLines((p) => p.map((x, i) => (i === idx ? { ...x, medicine_id: e.target.value } : x)))}
                className="flex-1 px-3 py-2 border rounded-lg"
              >
                <option value="">Select medicine…</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.available} avail • {formatINR(m.wholesale_price)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                required
                value={l.quantity}
                onChange={(e) => setLines((p) => p.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))}
                className="w-24 px-3 py-2 border rounded-lg"
              />
              {lines.length > 1 && (
                <button type="button" onClick={() => setLines((p) => p.filter((_, i) => i !== idx))} className="p-2 text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {error && <div className="p-3 rounded-lg bg-red-50 text-[#DC2626]">{error}</div>}

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-lg bg-[#147D73] text-white font-semibold hover:bg-[#0F665E]">
            {busy ? 'Creating Order…' : 'Confirm & Reserve Stock'}
          </button>
        </div>
      </form>
    </div>
  )
}
