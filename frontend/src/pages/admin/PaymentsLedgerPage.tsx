import React, { useEffect, useState } from 'react'
import { CreditCard, Plus, RotateCcw, X } from 'lucide-react'
import { apiGet, apiPost } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { Retailer } from '../../types'
import { formatDateIST, formatINR } from '../../utils/format'
import { EmptyState } from '../../components/common/EmptyState'

export function PaymentsPage() {
  const { user } = useAuth()
  const isOwner = user?.role === 'owner'
  const [payments, setPayments] = useState<any[]>([])
  const [retailers, setRetailers] = useState<Retailer[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [notice, setNotice] = useState('')

  async function load() {
    const [p, r] = await Promise.all([apiGet<any[]>('/payments'), apiGet<Retailer[]>('/retailers')])
    setPayments(p)
    setRetailers(r)
  }

  useEffect(() => {
    load()
  }, [])

  async function recordPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    try {
      await apiPost('/payments', {
        retailer_id: Number(fd.get('retailer_id')),
        amount: Number(fd.get('amount')),
        method: fd.get('method'),
        reference: fd.get('reference'),
        notes: fd.get('notes'),
      })
      setModalOpen(false)
      setNotice('Payment recorded in receivables ledger.')
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Payment failed')
    }
  }

  async function reversePayment(id: number) {
    await apiPost(`/payments/${id}/reverse`)
    setNotice('Controlled payment reversal recorded.')
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Customer Payments</h1>
          <p className="text-sm text-[#64748B]">Record retailer receipts via Cash, UPI, Bank Transfer, or Cheque</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
          <Plus className="w-4 h-4" /> Record Payment
        </button>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {payments.length ? (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-3">Payment No.</th>
                <th className="px-4 py-3">Retailer</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Date</th>
                {isOwner && <th className="px-4 py-3 text-right">Correction</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.payment_number}</td>
                  <td className="px-4 py-3">{p.retailer}</td>
                  <td className="px-4 py-3">{p.method}</td>
                  <td className="px-4 py-3">{p.reference || '—'}</td>
                  <td className={`px-4 py-3 font-bold ${p.amount < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                    {formatINR(p.amount)}
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">{formatDateIST(p.recorded_at)}</td>
                  {isOwner && (
                    <td className="px-4 py-3 text-right">
                      {!p.is_reversal && p.amount > 0 && (
                        <button onClick={() => reversePayment(p.id)} className="inline-flex items-center gap-1 text-[#DC2626] hover:underline">
                          <RotateCcw className="w-3 h-3" /> Reverse
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState icon={CreditCard} title="No payments recorded" description="Recorded customer payments will appear here." />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={recordPayment} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Record Customer Payment</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <label className="block">Retailer *
              <select name="retailer_id" required className="mt-1 w-full px-3 py-2 border rounded-lg">
                <option value="">Select retailer…</option>
                {retailers.map((r) => <option key={r.id} value={r.id}>{r.store_name}</option>)}
              </select>
            </label>
            <label className="block">Amount (₹) *<input name="amount" type="number" step="0.01" min="0.01" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">Payment Method *
              <select name="method" className="mt-1 w-full px-3 py-2 border rounded-lg">
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                <option value="CASH">CASH</option>
                <option value="CHEQUE">CHEQUE</option>
                <option value="OTHER">OTHER</option>
              </select>
            </label>
            <label className="block">Reference / UTR<input name="reference" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">Notes<input name="notes" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Save Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export function LedgerPage() {
  const [rows, setRows] = useState<any[]>([])
  useEffect(() => {
    apiGet<any[]>('/ledger').then(setRows)
  }, [])
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#172D4A]">Retailer Credit Ledger</h1>
        <p className="text-sm text-[#64748B]">Balances calculated directly from recorded orders and payment transactions</p>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-4 py-3">Medical Store</th>
              <th className="px-4 py-3">Credit Limit</th>
              <th className="px-4 py-3">Total Billed</th>
              <th className="px-4 py-3">Total Paid</th>
              <th className="px-4 py-3">Outstanding</th>
              <th className="px-4 py-3">Utilization</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.retailer_id}>
                <td className="px-4 py-3 font-semibold text-[#172D4A]">{r.store_name}</td>
                <td className="px-4 py-3">{formatINR(r.credit_limit)}</td>
                <td className="px-4 py-3">{formatINR(r.total_invoiced)}</td>
                <td className="px-4 py-3 text-[#16A34A]">{formatINR(r.total_paid)}</td>
                <td className="px-4 py-3 font-bold text-[#D97706]">{formatINR(r.outstanding)}</td>
                <td className="px-4 py-3">{r.credit_utilization_pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
