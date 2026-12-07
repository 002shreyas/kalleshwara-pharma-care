import React, { useEffect, useState } from 'react'
import { Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { Medicine, Supplier } from '../../types'
import { formatDateIST, formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'

export function PurchasesPage() {
  const [purchases, setPurchases] = useState<any[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [medicines, setMedicines] = useState<Medicine[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [supplierInvoice, setSupplierInvoice] = useState('')
  const [lines, setLines] = useState<any[]>([
    { medicine_id: '', batch_number: '', expiry_date: '', quantity: 10, free_quantity: 0, purchase_rate: 0, mrp: 0, wholesale_rate: 0 },
  ])
  const [notice, setNotice] = useState('')

  async function load() {
    const [p, s, m] = await Promise.all([
      apiGet<any[]>('/purchases'),
      apiGet<Supplier[]>('/suppliers'),
      apiGet<{ items: Medicine[] }>('/medicines?page_size=200'),
    ])
    setPurchases(p)
    setSuppliers(s)
    setMedicines(m.items)
  }

  useEffect(() => {
    load()
  }, [])

  function updateLine(idx: number, field: string, value: any) {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l
        const next = { ...l, [field]: value }
        if (field === 'medicine_id') {
          const med = medicines.find((m) => m.id === Number(value))
          if (med) {
            next.mrp = med.mrp
            next.wholesale_rate = med.wholesale_price
          }
        }
        return next
      })
    )
  }

  async function submitPurchase(e: React.FormEvent) {
    e.preventDefault()
    try {
      await apiPost('/purchases', {
        supplier_id: Number(supplierId),
        supplier_invoice: supplierInvoice,
        lines: lines.map((l) => ({
          medicine_id: Number(l.medicine_id),
          batch_number: l.batch_number,
          expiry_date: l.expiry_date,
          quantity: Number(l.quantity),
          free_quantity: Number(l.free_quantity || 0),
          purchase_rate: Number(l.purchase_rate),
          mrp: Number(l.mrp),
          wholesale_rate: Number(l.wholesale_rate),
        })),
      })
      setModalOpen(false)
      setNotice('Purchase recorded and batch inventory updated.')
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Purchase failed')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Purchases & Stock Receipt</h1>
          <p className="text-sm text-[#64748B]">Receive supplier invoices into batch-tracked wholesale inventory</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#147D73] text-xs font-semibold text-white hover:bg-[#0F665E]"
        >
          <Plus className="w-4 h-4" /> Record Purchase
        </button>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {purchases.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Purchase No.</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Supplier Invoice</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Received</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#172D4A]">{p.purchase_number}</td>
                    <td className="px-4 py-3">{p.supplier}</td>
                    <td className="px-4 py-3 font-mono">{p.supplier_invoice}</td>
                    <td className="px-4 py-3">{p.items?.length || 0} batches</td>
                    <td className="px-4 py-3 font-semibold">{p.total_amount !== null ? formatINR(p.total_amount) : 'Restricted'}</td>
                    <td className="px-4 py-3 text-[#64748B]">{formatDateIST(p.received_at)}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={ShoppingBag} title="No purchases recorded" description="Record a supplier purchase to add medicine batches." />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={submitPurchase} className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Record Bulk Purchase</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                Supplier *
                <select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg">
                  <option value="">Select supplier…</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.company_name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                Supplier Invoice Number *
                <input required value={supplierInvoice} onChange={(e) => setSupplierInvoice(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg" />
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#172D4A]">Batch Line Items</span>
                <button
                  type="button"
                  onClick={() => setLines((p) => [...p, { medicine_id: '', batch_number: '', expiry_date: '', quantity: 10, free_quantity: 0, purchase_rate: 0, mrp: 0, wholesale_rate: 0 }])}
                  className="text-[#147D73] font-semibold"
                >
                  + Add Line
                </button>
              </div>
              {lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-8 gap-2 p-3 bg-slate-50 rounded-xl items-end">
                  <label className="col-span-2">
                    Medicine *
                    <select required value={l.medicine_id} onChange={(e) => updateLine(idx, 'medicine_id', e.target.value)} className="mt-1 w-full px-2 py-1.5 border rounded bg-white">
                      <option value="">Select…</option>
                      {medicines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </label>
                  <label>
                    Batch *
                    <input required value={l.batch_number} onChange={(e) => updateLine(idx, 'batch_number', e.target.value)} className="mt-1 w-full px-2 py-1.5 border rounded bg-white" />
                  </label>
                  <label>
                    Expiry *
                    <input type="date" required value={l.expiry_date} onChange={(e) => updateLine(idx, 'expiry_date', e.target.value)} className="mt-1 w-full px-2 py-1.5 border rounded bg-white" />
                  </label>
                  <label>
                    Qty *
                    <input type="number" min={1} required value={l.quantity} onChange={(e) => updateLine(idx, 'quantity', e.target.value)} className="mt-1 w-full px-2 py-1.5 border rounded bg-white" />
                  </label>
                  <label>
                    Pur. Rate
                    <input type="number" step="0.01" required value={l.purchase_rate} onChange={(e) => updateLine(idx, 'purchase_rate', e.target.value)} className="mt-1 w-full px-2 py-1.5 border rounded bg-white" />
                  </label>
                  <label>
                    Wholesale
                    <input type="number" step="0.01" required value={l.wholesale_rate} onChange={(e) => updateLine(idx, 'wholesale_rate', e.target.value)} className="mt-1 w-full px-2 py-1.5 border rounded bg-white" />
                  </label>
                  <div className="flex justify-end">
                    {lines.length > 1 && (
                      <button type="button" onClick={() => setLines((p) => p.filter((_, i) => i !== idx))} className="p-2 text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Confirm & Receive Stock</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
