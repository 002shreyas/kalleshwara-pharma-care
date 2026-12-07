import React, { useEffect, useState } from 'react'
import { Building2, Plus, Search, X } from 'lucide-react'
import { apiGet, apiPatch, apiPost } from '../../services/api'
import { Supplier } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'
import { formatDateIST, formatINR } from '../../utils/format'

export function SuppliersPage() {
  const [items, setItems] = useState<Supplier[]>([])
  const [q, setQ] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [selected, setSelected] = useState<any>(null)
  const [notice, setNotice] = useState('')

  async function load() {
    const res = await apiGet<Supplier[]>(`/suppliers${q ? `?q=${encodeURIComponent(q)}` : ''}`)
    setItems(res)
  }

  useEffect(() => {
    load()
  }, [q])

  async function createSupplier(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    try {
      await apiPost('/suppliers', Object.fromEntries(fd.entries()))
      setModalOpen(false)
      setNotice('Supplier added.')
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to save supplier')
    }
  }

  async function viewDetail(id: number) {
    const detail = await apiGet(`/suppliers/${id}`)
    setSelected(detail)
  }

  async function toggleActive(s: Supplier) {
    await apiPatch(`/suppliers/${s.id}`, { active: !s.active })
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Pharmaceutical Suppliers</h1>
          <p className="text-sm text-[#64748B]">Manage manufacturers, wholesale distributors, and purchase history</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#147D73] text-xs font-semibold text-white hover:bg-[#0F665E]"
        >
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search company, contact person, GSTIN…"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>

        {items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Company Name</th>
                  <th className="px-4 py-3">Contact Person</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">GSTIN</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#172D4A]">
                      <button onClick={() => viewDetail(s.id)} className="hover:text-[#147D73] text-left">
                        {s.company_name}
                      </button>
                    </td>
                    <td className="px-4 py-3">{s.contact_person || '—'}</td>
                    <td className="px-4 py-3">{s.phone || '—'}</td>
                    <td className="px-4 py-3 font-mono">{s.gstin || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={s.active ? 'APPROVED' : 'DEPLETED'} /></td>
                    <td className="px-4 py-3 text-right space-x-3">
                      <button onClick={() => viewDetail(s.id)} className="text-[#147D73] font-semibold hover:underline">Profile</button>
                      <button onClick={() => toggleActive(s)} className="text-[#64748B] hover:text-[#172D4A]">
                        {s.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={Building2} title="No suppliers yet" description="Add pharmaceutical manufacturers or stockists to record purchases." />
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-[#172D4A]">{selected.company_name}</h2>
                <p className="text-xs text-[#64748B]">GSTIN: {selected.gstin || 'N/A'} • {selected.phone}</p>
              </div>
              <button onClick={() => setSelected(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {selected.total_purchase_value !== null && (
              <div className="p-3 rounded-lg bg-slate-50 border text-xs">
                Total Purchase Value: <strong className="text-[#172D4A]">{formatINR(selected.total_purchase_value)}</strong>
              </div>
            )}
            <h3 className="text-xs font-bold uppercase text-[#64748B]">Purchase History</h3>
            {selected.purchases?.length ? (
              <div className="divide-y text-xs">
                {selected.purchases.map((p: any) => (
                  <div key={p.id} className="py-2 flex justify-between">
                    <div>
                      <div className="font-semibold">{p.purchase_number} • Inv {p.supplier_invoice}</div>
                      <div className="text-[#64748B]">{formatDateIST(p.received_at)}</div>
                    </div>
                    <div className="text-right">
                      {p.total_amount !== null && <div className="font-semibold">{formatINR(p.total_amount)}</div>}
                      <StatusBadge status={p.payment_status} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">No purchases recorded from this supplier yet.</p>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={createSupplier} className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Add Supplier</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <label className="block">Company Name *<input name="company_name" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">Contact Person<input name="contact_person" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">Phone<input name="phone" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">Email<input name="email" type="email" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
              <label className="block">GSTIN<input name="gstin" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            </div>
            <label className="block">Address<textarea name="address" rows={2} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Save Supplier</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
