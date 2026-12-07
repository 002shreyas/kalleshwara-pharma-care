const TONES: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DISPATCHED: 'bg-teal-50 text-[#147D73] border-teal-200',
  IN_STOCK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ISSUED: 'bg-teal-50 text-[#147D73] border-teal-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED_RESTOCK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
  PACKING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  READY_TO_PACK: 'bg-blue-50 text-blue-700 border-blue-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  EXPIRING_SOON: 'bg-amber-50 text-amber-700 border-amber-200',
  QUARANTINE: 'bg-amber-50 text-amber-700 border-amber-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  EXPIRED: 'bg-red-50 text-red-700 border-red-200',
  DAMAGED_WRITE_OFF: 'bg-red-50 text-red-700 border-red-200',
  EXPIRED_WRITE_OFF: 'bg-red-50 text-red-700 border-red-200',
  DEPLETED: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function StatusBadge({ status }: { status: string }) {
  const cls = TONES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}
