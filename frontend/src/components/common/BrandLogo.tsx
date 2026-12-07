export function BrandLogo({ dark = true, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="w-10 h-10 rounded-xl bg-[#147D73] flex items-center justify-center shadow-sm shrink-0 relative">
        <svg viewBox="0 0 32 32" className="w-6 h-6 text-white" fill="none">
          <path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7V6z" fill="currentColor" />
          <circle cx="25" cy="7" r="2.2" fill="#99F6E4" />
          <circle cx="7" cy="25" r="2.2" fill="#99F6E4" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`font-bold text-sm tracking-wide ${dark ? 'text-white' : 'text-[#172D4A]'}`}>
            KALLESHWARA
          </div>
          <div className={`text-[10px] font-semibold tracking-[0.18em] ${dark ? 'text-teal-200' : 'text-[#147D73]'}`}>
            PHARMA CARE
          </div>
        </div>
      )}
    </div>
  )
}
