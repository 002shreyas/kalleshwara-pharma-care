import React, { useEffect, useState } from 'react'
import { AlertTriangle, Boxes, Download, FileSpreadsheet, Upload, X } from 'lucide-react'
import { API_BASE, apiGet, apiPost, apiUpload } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { Batch } from '../../types'
import { formatDateIST, formatINR } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { EmptyState } from '../../components/common/EmptyState'

export function InventoryPage({ mode = 'batches' }: { mode?: 'batches' | 'expiring' | 'movements' | 'import' }) {
  const { user } = useAuth()
  const isOwner = user?.role === 'owner'
  const [tab, setTab] = useState(mode)
  const [batches, setBatches] = useState<Batch[]>([])
  const [movements, setMovements] = useState<any[]>([])
  const [jobs, setJobs] = useState<any[]>([])
  const [importFile, setImportFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<any>(null)
  const [adjustBatch, setAdjustBatch] = useState<Batch | null>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setTab(mode)
  }, [mode])

  async function load() {
    if (tab === 'batches' || tab === 'expiring') {
      const url = tab === 'expiring' ? '/inventory/batches?status_filter=EXPIRING_SOON' : '/inventory/batches'
      setBatches(await apiGet<Batch[]>(url))
    } else if (tab === 'movements') {
      setMovements(await apiGet<any[]>('/inventory/movements'))
    } else if (tab === 'import') {
      setJobs(await apiGet<any[]>('/inventory/import/jobs'))
    }
  }

  useEffect(() => {
    load()
  }, [tab])

  async function handlePreview(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setImportFile(f)
    setNotice('')
    try {
      const res = await apiUpload('/inventory/import/preview', f)
      setPreview(res)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Preview failed')
    }
  }

  async function commitImport() {
    if (!importFile) return
    try {
      const res: any = await apiUpload('/inventory/import/commit', importFile)
      setNotice(`Imported ${res.success_rows} batches (${res.error_rows} skipped).`)
      setPreview(null)
      setImportFile(null)
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Import failed')
    }
  }

  async function submitAdjustment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!adjustBatch) return
    const fd = new FormData(e.currentTarget)
    try {
      await apiPost('/inventory/adjustments', {
        batch_id: adjustBatch.id,
        movement_type: fd.get('movement_type'),
        quantity_delta: Number(fd.get('quantity_delta')),
        reason: fd.get('reason'),
      })
      setNotice('Stock adjustment recorded in ledger.')
      setAdjustBatch(null)
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Adjustment failed')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Inventory & Batch Control</h1>
          <p className="text-sm text-[#64748B]">FEFO batch tracking, immutable stock ledger, and Excel import</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['batches', 'expiring', 'movements', 'import'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border capitalize ${
                tab === t ? 'bg-[#172D4A] text-white border-[#172D4A]' : 'bg-white text-[#64748B] border-slate-200'
              }`}
            >
              {t === 'movements' ? 'Stock Ledger' : t === 'import' ? 'Excel Import' : t}
            </button>
          ))}
          <a
            href={`${API_BASE}/reports/export/inventory`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#172D4A]"
          >
            <Download className="w-3.5 h-3.5" /> Export XLSX
          </a>
        </div>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A]">{notice}</div>}

      {(tab === 'batches' || tab === 'expiring') && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {batches.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[#64748B] uppercase">
                  <tr>
                    <th className="px-4 py-3">Medicine</th>
                    <th className="px-4 py-3">Batch No.</th>
                    <th className="px-4 py-3">Expiry</th>
                    <th className="px-4 py-3">Available</th>
                    <th className="px-4 py-3">Reserved</th>
                    <th className="px-4 py-3">Wholesale</th>
                    {isOwner && <th className="px-4 py-3">Purchase Rate</th>}
                    <th className="px-4 py-3">Status</th>
                    {isOwner && <th className="px-4 py-3 text-right">Adjust</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#172D4A]">{b.medicine}</td>
                      <td className="px-4 py-3 font-mono">{b.batch_number}</td>
                      <td className="px-4 py-3">{b.expiry_date}</td>
                      <td className="px-4 py-3 font-bold text-[#147D73]">{b.available}</td>
                      <td className="px-4 py-3">{b.reserved}</td>
                      <td className="px-4 py-3">{formatINR(b.wholesale_rate)}</td>
                      {isOwner && <td className="px-4 py-3">{formatINR(b.purchase_rate)}</td>}
                      <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                      {isOwner && (
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => setAdjustBatch(b)} className="text-[#147D73] font-semibold hover:underline">
                            Adjust
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Boxes} title="No batches found" description="Record a purchase or import stock to create batches." />
          )}
        </div>
      )}

      {tab === 'movements' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {movements.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[#64748B] uppercase">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Medicine</th>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-[#64748B]">{formatDateIST(m.created_at)}</td>
                      <td className="px-4 py-3 font-semibold">{m.medicine}</td>
                      <td className="px-4 py-3 font-mono">{m.batch_number}</td>
                      <td className="px-4 py-3"><StatusBadge status={m.movement_type} /></td>
                      <td className={`px-4 py-3 font-bold ${m.quantity > 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                        {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                      </td>
                      <td className="px-4 py-3">{m.reference}</td>
                      <td className="px-4 py-3 text-[#64748B]">{m.user_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No stock movements yet" description="Every purchase, reservation, dispatch, and adjustment is logged here." />
          )}
        </div>
      )}

      {tab === 'import' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#172D4A]">Upload Excel / CSV Stock Sheet</h2>
                <p className="text-xs text-[#64748B]">Validate rows before committing. Duplicate files are automatically blocked.</p>
              </div>
              <a
                href={`${API_BASE}/inventory/import/template`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#172D4A] hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#147D73]" /> Download Template (.xlsx)
              </a>
            </div>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-[#147D73]">
              <Upload className="w-6 h-6 text-[#147D73] mb-2" />
              <span className="text-xs font-semibold text-[#172D4A]">Select .xlsx or .csv file to preview</span>
              <input type="file" accept=".xlsx,.xlsm,.csv" onChange={handlePreview} className="hidden" />
            </label>

            {preview && (
              <div className="space-y-3 pt-2 border-t text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong>{preview.filename}</strong> — {preview.valid_rows.length} valid, {preview.errors.length} errors
                    {preview.already_imported && (
                      <span className="ml-2 text-[#DC2626] font-semibold">(Already imported previously!)</span>
                    )}
                  </div>
                  <button
                    onClick={commitImport}
                    disabled={preview.already_imported || preview.valid_rows.length === 0}
                    className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold disabled:opacity-50"
                  >
                    Confirm & Import {preview.valid_rows.length} Batches
                  </button>
                </div>
                {preview.errors.length > 0 && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-1 text-[#DC2626]">
                    <div className="font-semibold flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> Validation Errors</div>
                    {preview.errors.map((e: any, i: number) => (
                      <div key={i}>Row {e.row}: {e.error}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 border-b font-bold text-xs text-[#172D4A]">Import History</div>
            {jobs.length ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[#64748B] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">File</th>
                    <th className="px-4 py-2.5">Total</th>
                    <th className="px-4 py-2.5">Imported</th>
                    <th className="px-4 py-2.5">Errors</th>
                    <th className="px-4 py-2.5">User</th>
                    <th className="px-4 py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="px-4 py-2.5 font-semibold">{j.filename}</td>
                      <td className="px-4 py-2.5">{j.total_rows}</td>
                      <td className="px-4 py-2.5 text-[#16A34A] font-semibold">{j.success_rows}</td>
                      <td className="px-4 py-2.5 text-[#DC2626]">{j.error_rows}</td>
                      <td className="px-4 py-2.5">{j.created_by}</td>
                      <td className="px-4 py-2.5 text-[#64748B]">{formatDateIST(j.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-xs text-center text-[#64748B]">No import jobs recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {adjustBatch && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={submitAdjustment} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Stock Adjustment — {adjustBatch.batch_number}</h2>
              <button type="button" onClick={() => setAdjustBatch(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <label className="block">
              Movement Type
              <select name="movement_type" className="mt-1 w-full px-3 py-2 border rounded-lg">
                <option value="ADJUSTMENT">ADJUSTMENT</option>
                <option value="DAMAGE">DAMAGE</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="PURCHASE_RETURN">PURCHASE_RETURN</option>
              </select>
            </label>
            <label className="block">
              Quantity Change (use negative to deduct)
              <input name="quantity_delta" type="number" required className="mt-1 w-full px-3 py-2 border rounded-lg" />
            </label>
            <label className="block">
              Reason *
              <textarea name="reason" required minLength={3} rows={2} className="mt-1 w-full px-3 py-2 border rounded-lg" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustBatch(null)} className="px-4 py-2 rounded-lg border font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Record Adjustment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
