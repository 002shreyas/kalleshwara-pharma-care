import { LucideIcon } from 'lucide-react'

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'navy',
}: {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  tone?: 'navy' | 'teal' | 'amber' | 'red' | 'green'
}) {
  const iconTone = {
    navy: 'bg-slate-100 text-[#172D4A]',
    teal: 'bg-teal-50 text-[#147D73]',
    amber: 'bg-amber-50 text-[#D97706]',
    red: 'bg-red-50 text-[#DC2626]',
    green: 'bg-emerald-50 text-[#16A34A]',
  }[tone]

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B] truncate">{title}</p>
          <p className="text-2xl font-bold text-[#172D4A] mt-1 tracking-tight">{value}</p>
          {subtitle && <p className="text-xs text-[#64748B] mt-1 truncate">{subtitle}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconTone}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  )
}
