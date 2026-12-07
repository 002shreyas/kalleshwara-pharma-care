import { useEffect, useState } from 'react'
import { FileText, Link2, X } from 'lucide-react'
import { API_BASE, apiGet, apiPost } from '../../services/api'
import { formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [reconciling, setReconciling] = useState<any>(null)
  const [externalRef, setExternalRef] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setInvoices(await apiGet<any[]>('/invoices'))
  }

  useEffect(() => {
    load()
  }, [])

  async function submitReconcile(e: React.FormEvent) {
    e.preventDefault()
    if (!reconciling) return
    await apiPost(`/invoices/${reconciling.id}/reconcile`, {
      external_ref: externalRef,
      billing_source: 'EXTERNAL_BILLING',
    })
    setReconciling(null)
    setExternalRef('')
    setNotice('External billing reference reconciled.')
    await load()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#172D4A]">Invoices & Billing Reconciliation</h1>
        <p className="text-sm text-[#64748B]">Synchronize external billing software invoice numbers and download order/billing summaries</p>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {invoices.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[#64748B] uppercase">
                <tr>
                  <th className="px-4 py-3">Invoice No.</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Retailer</th>
                  <th className="px-4 py-3">External Billing Ref</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-3 font-semibold text-[#172D4A]">{i.invoice_number}</td>
                    <td className="px-4 py-3">{i.order_number}</td>
                    <td className="px-4 py-3">{i.retailer}</td>
                    <td className="px-4 py-3 font-mono">{i.external_ref || 'Pending Sync'}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(i.total_amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={i.reconciled ? 'APPROVED' : i.status} /></td>
                    <td className="px-4 py-3 text-right space-x-3">
                      <button
                        onClick={() => {
                          setReconciling(i)
                          setExternalRef(i.external_ref || '')
                        }}
                        className="inline-flex items-center gap-1 text-[#147D73] font-semibold hover:underline"
                      >
                        <Link2 className="w-3.5 h-3.5" /> Reconcile
                      </button>
                      <a
                        href={`${API_BASE}/invoices/${i.id}/pdf`}
                        className="inline-flex items-center gap-1 text-[#172D4A] font-semibold hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" /> PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={FileText} title="No invoices yet" description="Invoices are generated when orders are confirmed." />
        )}
      </div>

      {reconciling && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={submitReconcile} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Reconcile {reconciling.invoice_number}</h2>
              <button type="button" onClick={() => setReconciling(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <label className="block">
              External Billing Software Invoice Number *
              <input required value={externalRef} onChange={(e) => setExternalRef(e.target.value)} placeholder="e.g. TALLY-2026-0412" className="mt-1 w-full px-3 py-2 border rounded-lg" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReconciling(null)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Save Reconciliation</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
