export function formatINR(amount: number | null | undefined): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount ?? 0)
}

export function formatDateIST(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: iso.includes('T') ? 'short' : undefined,
  }).format(d)
}

export function defaultRouteForRole(role: string): string {
  if (role === 'owner') return '/admin/dashboard'
  if (role === 'staff') return '/staff/dashboard'
  if (role === 'retailer') return '/store/home'
  return '/login'
}
