import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { BrandLogo } from '../../components/common/BrandLogo'
import { defaultRouteForRole } from '../../utils/format'

export function LoginPage({ portal = 'workspace' }: { portal?: 'workspace' | 'store' }) {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [needsMfa, setNeedsMfa] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) {
    return <Navigate to={defaultRouteForRole(user.role)} replace />
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const logged = await login(email, password, needsMfa ? mfaCode : undefined)
      navigate(defaultRouteForRole(logged.role), { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in'
      if (msg === 'MFA_REQUIRED') {
        setNeedsMfa(true)
        setError('Enter the 6-digit authenticator code for your owner account.')
      } else {
        setError(msg)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="mb-6">
          <BrandLogo dark={false} />
        </div>
        <h1 className="text-xl font-bold text-[#172D4A]">
          {portal === 'store' ? 'Retailer B2B Portal Sign In' : 'Sign in to your workspace'}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          {portal === 'store'
            ? 'Access wholesale medicine catalogue, cart, and order tracking.'
            : 'Owner, Staff, and Approved Medical Store access.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#172D4A] mb-1">Email address</label>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#147D73]"
              placeholder="name@company.com"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172D4A] mb-1">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#147D73]"
            />
          </div>
          {needsMfa && (
            <div>
              <label className="block text-xs font-semibold text-[#172D4A] mb-1">Authenticator Code (MFA)</label>
              <input
                type="text"
                required
                maxLength={8}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-[#147D73]"
                placeholder="123456"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg bg-[#147D73] hover:bg-[#0F665E] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#64748B]">
          <Link to="/forgot-password" className="text-[#147D73] font-medium hover:underline">
            Forgot password?
          </Link>
          <Link to="/store/register" className="text-[#172D4A] font-semibold hover:underline">
            Register Medical Store →
          </Link>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-[11px] text-[#64748B]">
          <ShieldCheck className="w-4 h-4 text-[#147D73] shrink-0" />
          <span>Protected by HTTP-only session cookies and role-based access control.</span>
        </div>
      </div>
    </div>
  )
}
