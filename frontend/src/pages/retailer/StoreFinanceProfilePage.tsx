import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { API_BASE, apiGet } from '../../services/api'
import { formatDateIST, formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'

export function StoreInvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  useEffect(() => {
    apiGet<any[]>('/invoices').then(setInvoices)
  }, [])
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#172D4A]">Invoices & Billing Summaries</h1>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-4 py-3">Invoice No.</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-3 font-semibold">{i.invoice_number}</td>
                <td className="px-4 py-3">{i.order_number}</td>
                <td className="px-4 py-3">{i.invoice_date}</td>
                <td className="px-4 py-3 font-semibold">{formatINR(i.total_amount)}</td>
                <td className="px-4 py-3"><StatusBadge status={i.status} /></td>
                <td className="px-4 py-3 text-right">
                  <a href={`${API_BASE}/invoices/${i.id}/pdf`} className="inline-flex items-center gap-1 text-[#147D73] font-semibold">
                    <FileText className="w-3.5 h-3.5" /> Download
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function StorePaymentsPage() {
  const [payments, setPayments] = useState<any[]>([])
  const [ledger, setLedger] = useState<any>(null)
  useEffect(() => {
    apiGet<any[]>('/payments').then(setPayments)
    apiGet<any[]>('/ledger').then((res) => setLedger(res[0] || null))
  }, [])
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-[#172D4A]">Payments & Credit Balance</h1>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Total Billed</div><div className="text-xl font-bold mt-1">{formatINR(ledger?.total_invoiced)}</div></div>
        <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Total Paid</div><div className="text-xl font-bold text-[#16A34A] mt-1">{formatINR(ledger?.total_paid)}</div></div>
        <div className="bg-white rounded-xl border p-4"><div className="text-xs text-[#64748B]">Outstanding Balance</div><div className="text-xl font-bold text-[#D97706] mt-1">{formatINR(ledger?.outstanding)}</div></div>
      </div>
      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-4 py-3">Payment No.</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-semibold">{p.payment_number}</td>
                <td className="px-4 py-3">{p.method}</td>
                <td className="px-4 py-3">{p.reference || '—'}</td>
                <td className="px-4 py-3 font-semibold text-[#16A34A]">{formatINR(p.amount)}</td>
                <td className="px-4 py-3 text-[#64748B]">{formatDateIST(p.recorded_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function StoreProfilePage() {
  const [profile, setProfile] = useState<any>(null)
  useEffect(() => {
    apiGet('/retailer-portal/profile').then(setProfile)
  }, [])
  if (!profile) return null
  return (
    <div className="max-w-2xl bg-white rounded-xl border border-slate-200 p-6 space-y-4 text-xs">
      <h1 className="text-xl font-bold text-[#172D4A]">Store Profile & Licence</h1>
      <div className="grid grid-cols-2 gap-4">
        <div><span className="text-[#64748B]">Store Name</span><div className="font-semibold mt-0.5">{profile.store_name}</div></div>
        <div><span className="text-[#64748B]">Owner Name</span><div className="font-semibold mt-0.5">{profile.owner_name}</div></div>
        <div><span className="text-[#64748B]">Drug Licence No.</span><div className="font-mono font-semibold mt-0.5">{profile.licence_number}</div></div>
        <div><span className="text-[#64748B]">Valid Until</span><div className="font-semibold mt-0.5">{profile.licence_valid_until || '—'}</div></div>
        <div><span className="text-[#64748B]">GSTIN</span><div className="font-mono mt-0.5">{profile.gstin || '—'}</div></div>
        <div><span className="text-[#64748B]">Credit Limit</span><div className="font-semibold mt-0.5">{formatINR(profile.credit_limit)}</div></div>
      </div>
    </div>
  )
}
