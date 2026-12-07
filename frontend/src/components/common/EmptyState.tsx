import { LucideIcon, Package } from 'lucide-react'

export function EmptyState({
  icon: Icon = Package,
  title,
  description,
}: {
  icon?: LucideIcon
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-[#172D4A]">{title}</h3>
      <p className="text-xs text-[#64748B] mt-1 max-w-sm">{description}</p>
    </div>
  )
}
