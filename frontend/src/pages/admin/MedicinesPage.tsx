import React, { useEffect, useState } from 'react'
import { Download, Plus, Search, X } from 'lucide-react'
import { API_BASE, apiGet, apiPatch, apiPost } from '../../services/api'
import { Medicine } from '../../types'
import { formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'

export function MedicinesPage() {
  const [items, setItems] = useState<Medicine[]>([])
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Medicine | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const params = new URLSearchParams({ include_inactive: 'true' })
    if (q) params.set('q', q)
    if (category) params.set('category', category)
    const [res, cats] = await Promise.all([
      apiGet<{ items: Medicine[] }>(`/medicines?${params.toString()}`),
      apiGet<string[]>('/medicines/categories'),
    ])
    setItems(res.items)
    setCategories(cats)
  }

  useEffect(() => {
    load()
  }, [q, category])

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    const fd = new FormData(e.currentTarget)
    const raw = Object.fromEntries(fd.entries())
    const payload = {
      product_code: String(raw.product_code || ''),
      name: String(raw.name || ''),
      brand: String(raw.brand || ''),
      manufacturer: String(raw.manufacturer || ''),
      composition: String(raw.composition || ''),
      dosage_form: String(raw.dosage_form || ''),
      strength: String(raw.strength || ''),
      pack_size: String(raw.pack_size || ''),
      category: String(raw.category || 'General'),
      hsn_code: String(raw.hsn_code || ''),
      gst_rate: Number(raw.gst_rate || 0),
      mrp: Number(raw.mrp || 0),
      wholesale_price: Number(raw.wholesale_price || 0),
      reorder_level: Number(raw.reorder_level || 0),
      min_order_qty: Number(raw.min_order_qty || 1),
    }
    try {
      if (editing) {
        await apiPatch(`/medicines/${editing.id}`, payload)
        setNotice('Medicine updated.')
      } else {
        await apiPost('/medicines', payload)
        setNotice('Medicine created.')
      }
      setModalOpen(false)
      setEditing(null)
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(m: Medicine) {
    await apiPatch(`/medicines/${m.id}`, { active: !m.active })
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Medicine Catalogue</h1>
          <p className="text-sm text-[#64748B]">Manage wholesale products, HSN/GST rates, and pricing</p>
        </div>
        <div className="flex gap-2">
          <a
            href={`${API_BASE}/medicines/export`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#172D4A] hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> Export Excel
          </a>
          <button
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#147D73] text-xs font-semibold text-white hover:bg-[#0F665E]"
          >
            <Plus className="w-4 h-4" /> Add Medicine
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-[#172D4A]">
          {notice}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, brand, composition, manufacturer, code…"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#147D73]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#172D4A]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Composition</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">MRP</th>
                  <th className="px-4 py-3">Wholesale</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-[#172D4A]">{m.product_code}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#172D4A]">{m.name}</div>
                      <div className="text-[11px] text-[#64748B]">{m.brand} • {m.pack_size}</div>
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{m.composition || '—'}</td>
                    <td className="px-4 py-3">{m.category}</td>
                    <td className="px-4 py-3">{formatINR(m.mrp)}</td>
                    <td className="px-4 py-3 font-semibold text-[#147D73]">{formatINR(m.wholesale_price)}</td>
                    <td className="px-4 py-3 font-semibold">{m.available}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.active ? 'APPROVED' : 'DEPLETED'} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => {
                          setEditing(m)
                          setModalOpen(true)
                        }}
                        className="text-[#147D73] font-semibold hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => toggleActive(m)}
                        className="text-[#64748B] hover:text-[#172D4A]"
                      >
                        {m.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No medicines found" description="Add medicines to your wholesale catalogue or adjust search filters." />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-[#172D4A]">{editing ? 'Edit Medicine' : 'Add Medicine'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs">
              <label className="block">Product Code *<input name="product_code" required defaultValue={editing?.product_code} readOnly={!!editing} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Medicine Name *<input name="name" required defaultValue={editing?.name} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Brand<input name="brand" defaultValue={editing?.brand} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Manufacturer<input name="manufacturer" defaultValue={editing?.manufacturer} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Composition<input name="composition" defaultValue={editing?.composition} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Category<input name="category" defaultValue={editing?.category || 'General'} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Strength<input name="strength" defaultValue={editing?.strength} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Pack Size<input name="pack_size" defaultValue={editing?.pack_size} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">HSN Code<input name="hsn_code" defaultValue={editing?.hsn_code} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">GST Rate (%)<input name="gst_rate" type="number" step="0.01" defaultValue={editing?.gst_rate ?? 12} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">MRP (₹)<input name="mrp" type="number" step="0.01" defaultValue={editing?.mrp ?? 0} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Wholesale Price (₹)<input name="wholesale_price" type="number" step="0.01" defaultValue={editing?.wholesale_price ?? 0} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Reorder Level<input name="reorder_level" type="number" defaultValue={editing?.reorder_level ?? 10} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Min Order Qty<input name="min_order_qty" type="number" min={1} defaultValue={editing?.min_order_qty ?? 1} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
                {busy ? 'Saving…' : 'Save Medicine'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
