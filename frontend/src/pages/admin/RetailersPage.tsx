import React, { useEffect, useState } from 'react'
import { CheckCircle2, FileText, Users, X, XCircle } from 'lucide-react'
import { API_BASE, apiGet, apiPatch, apiPost } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { Retailer } from '../../types'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'
import { formatINR } from '../../utils/format'

export function RetailersPage({ pendingOnly = false }: { pendingOnly?: boolean }) {
  const { user } = useAuth()
  const isOwner = user?.role === 'owner'
  const [items, setItems] = useState<Retailer[]>([])
  const [filter, setFilter] = useState(pendingOnly ? 'PENDING' : '')
  const [selected, setSelected] = useState<Retailer | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [creditInput, setCreditInput] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    const res = await apiGet<Retailer[]>(`/retailers${filter ? `?status=${filter}` : ''}`)
    setItems(res)
  }

  useEffect(() => {
    setFilter(pendingOnly ? 'PENDING' : '')
  }, [pendingOnly])

  useEffect(() => {
    load()
  }, [filter])

  async function approve(id: number) {
    await apiPost(`/retailers/${id}/approve`)
    setNotice('Retailer approved and activated for wholesale ordering.')
    setSelected(null)
    await load()
  }

  async function reject(id: number) {
    if (!rejectReason.trim()) return
    await apiPost(`/retailers/${id}/reject`, { reason: rejectReason })
    setNotice('Retailer application rejected.')
    setRejectReason('')
    setSelected(null)
    await load()
  }

  async function saveCreditLimit(id: number) {
    await apiPatch(`/retailers/${id}`, { credit_limit: Number(creditInput || 0) })
    setNotice('Credit limit updated.')
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">
            {pendingOnly ? 'Pending Licence Approvals' : 'Medical Stores & Retailers'}
          </h1>
          <p className="text-sm text-[#64748B]">Verify pharmacy drug licences, credit limits, and account status</p>
        </div>
        <div className="flex gap-2">
          {['', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
            <button
              key={st || 'ALL'}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                filter === st ? 'bg-[#172D4A] text-white border-[#172D4A]' : 'bg-white text-[#64748B] border-slate-200'
              }`}
            >
              {st || 'All'}
            </button>
          ))}
        </div>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Store Name</th>
                  <th className="px-4 py-3">Owner & Contact</th>
                  <th className="px-4 py-3">Licence No.</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3">Credit Limit</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#172D4A]">{r.store_name}</div>
                      <div className="text-[11px] text-[#64748B]">{r.city || r.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.owner_name || '—'}</div>
                      <div className="text-[11px] text-[#64748B]">{r.phone}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">{r.licence_number}</td>
                    <td className="px-4 py-3">{r.licence_valid_until || '—'}</td>
                    <td className="px-4 py-3 font-medium">{formatINR(r.credit_limit)}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.verification_status} /></td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => {
                          setSelected(r)
                          setCreditInput(String(r.credit_limit))
                        }}
                        className="text-[#147D73] font-semibold hover:underline"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={Users} title="No retailers in this view" description="Medical stores registering on the B2B portal will appear here." />
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-[#172D4A]">{selected.store_name}</h2>
                <p className="text-[#64748B]">{selected.email} • {selected.phone}</p>
              </div>
              <button onClick={() => setSelected(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg">
              <div><span className="text-[#64748B]">Licence Number:</span><div className="font-mono font-semibold">{selected.licence_number}</div></div>
              <div><span className="text-[#64748B]">Valid Until:</span><div className="font-semibold">{selected.licence_valid_until || 'Not specified'}</div></div>
              <div><span className="text-[#64748B]">Type:</span><div>{selected.licence_type}</div></div>
              <div><span className="text-[#64748B]">GSTIN:</span><div className="font-mono">{selected.gstin || 'N/A'}</div></div>
            </div>

            {selected.has_licence_doc ? (
              <a
                href={`${API_BASE}/retailers/${selected.id}/licence-doc`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-[#172D4A] font-semibold hover:bg-slate-200"
              >
                <FileText className="w-4 h-4" /> View Uploaded Licence Document (Private)
              </a>
            ) : (
              <div className="text-amber-700 bg-amber-50 p-2.5 rounded-lg">No licence document uploaded yet.</div>
            )}

            {isOwner && (
              <>
                <div className="flex items-end gap-2 pt-2 border-t">
                  <label className="flex-1">
                    Credit Limit (₹)
                    <input
                      type="number"
                      value={creditInput}
                      onChange={(e) => setCreditInput(e.target.value)}
                      className="mt-1 w-full px-3 py-2 border rounded-lg"
                    />
                  </label>
                  <button
                    onClick={() => saveCreditLimit(selected.id)}
                    className="px-3 py-2 rounded-lg bg-[#172D4A] text-white font-semibold"
                  >
                    Update Limit
                  </button>
                </div>

                {selected.verification_status !== 'APPROVED' && (
                  <div className="space-y-2 pt-2 border-t">
                    <div className="flex gap-2">
                      <button
                        onClick={() => approve(selected.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#16A34A] text-white font-semibold"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Approve Store
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Rejection reason (required to reject)"
                        className="flex-1 px-3 py-2 border rounded-lg"
                      />
                      <button
                        onClick={() => reject(selected.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#DC2626] text-white font-semibold"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
