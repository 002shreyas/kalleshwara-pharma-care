import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { defaultRouteForRole } from '../../utils/format'

export function NotFoundPage() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center shadow-sm">
        <div className="text-4xl font-bold text-[#172D4A]">404</div>
        <h1 className="text-lg font-bold text-[#172D4A] mt-2">Page not found</h1>
        <p className="text-sm text-[#64748B] mt-1">The requested route does not exist in this workspace.</p>
        <Link
          to={user ? defaultRouteForRole(user.role) : '/login'}
          className="inline-block mt-5 px-4 py-2 rounded-lg bg-[#147D73] text-white text-sm font-semibold"
        >
          Go to workspace
        </Link>
      </div>
    </div>
  )
}

export function UnauthorizedPage() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center shadow-sm">
        <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto" />
        <h1 className="text-lg font-bold text-[#172D4A] mt-3">Access restricted</h1>
        <p className="text-sm text-[#64748B] mt-1">Your account role does not have permission to view this portal.</p>
        <Link
          to={user ? defaultRouteForRole(user.role) : '/login'}
          className="inline-block mt-5 px-4 py-2 rounded-lg bg-[#172D4A] text-white text-sm font-semibold"
        >
          Return to my portal
        </Link>
      </div>
    </div>
  )
}
