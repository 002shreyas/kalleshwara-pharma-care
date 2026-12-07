import React, { useEffect, useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { Batch, Retailer } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'
import { formatDateIST } from '../../utils/format'

export function ReturnsPage() {
  const { user } = useAuth()
  const isOwner = user?.role === 'owner'
  const [returns, setReturns] = useState<any[]>([])
  const [retailers, setRetailers] = useState<Retailer[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [notice, setNotice] = useState('')

  async function load() {
    const [ret, r, b] = await Promise.all([
      apiGet<any[]>('/returns'),
      apiGet<Retailer[]>('/retailers'),
      apiGet<Batch[]>('/inventory/batches'),
    ])
    setReturns(ret)
    setRetailers(r)
    setBatches(b)
  }

  useEffect(() => {
    load()
  }, [])

  async function createReturn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const batch = batches.find((b) => b.id === Number(fd.get('batch_id')))
    if (!batch) return
    await apiPost('/returns', {
      retailer_id: Number(fd.get('retailer_id')),
      medicine_id: batch.medicine_id,
      batch_id: batch.id,
      quantity: Number(fd.get('quantity')),
      reason: fd.get('reason'),
    })
    setModalOpen(false)
    setNotice('Sales return recorded into QUARANTINE pending inspection.')
    await load()
  }

  async function inspect(id: number, status: string) {
    await apiPost(`/returns/${id}/inspect`, { inspection_status: status })
    setNotice(`Return marked ${status}.`)
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Returns & Quarantine</h1>
          <p className="text-sm text-[#64748B]">Returned medicines enter quarantine first and require owner inspection before restock</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
          + Record Sales Return
        </button>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {returns.length ? (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-3">Return No.</th>
                <th className="px-4 py-3">Retailer</th>
                <th className="px-4 py-3">Medicine / Batch</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                {isOwner && <th className="px-4 py-3 text-right">Inspection</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {returns.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold">{r.return_number}</td>
                  <td className="px-4 py-3">{r.retailer}</td>
                  <td className="px-4 py-3">{r.medicine} <span className="font-mono text-[#64748B]">({r.batch_number})</span></td>
                  <td className="px-4 py-3 font-semibold">{r.quantity}</td>
                  <td className="px-4 py-3 text-[#64748B]">{r.reason}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.inspection_status} /></td>
                  {isOwner && (
                    <td className="px-4 py-3 text-right space-x-2">
                      {r.inspection_status === 'QUARANTINE' ? (
                        <>
                          <button onClick={() => inspect(r.id, 'APPROVED_RESTOCK')} className="text-[#16A34A] font-semibold hover:underline">Restock</button>
                          <button onClick={() => inspect(r.id, 'DAMAGED_WRITE_OFF')} className="text-[#DC2626] font-semibold hover:underline">Write Off</button>
                        </>
                      ) : (
                        <span className="text-[#64748B]">{formatDateIST(r.created_at)}</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState icon={RotateCcw} title="No returns recorded" description="Sales returns enter quarantine here for inspection." />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={createReturn} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Record Sales Return (Quarantine)</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <label className="block">Retailer *
              <select name="retailer_id" required className="mt-1 w-full px-3 py-2 border rounded-lg">
                <option value="">Select…</option>
                {retailers.map((r) => <option key={r.id} value={r.id}>{r.store_name}</option>)}
              </select>
            </label>
            <label className="block">Batch *
              <select name="batch_id" required className="mt-1 w-full px-3 py-2 border rounded-lg">
                <option value="">Select…</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.medicine} — {b.batch_number}</option>)}
              </select>
            </label>
            <label className="block">Quantity *<input name="quantity" type="number" min={1} required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">Reason *<textarea name="reason" required minLength={3} rows={2} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Submit to Quarantine</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
