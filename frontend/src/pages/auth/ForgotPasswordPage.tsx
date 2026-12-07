import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { apiPost } from '../../services/api'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [result, setResult] = useState<{ message: string; dev_reset_token?: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await apiPost<{ message: string; dev_reset_token?: string }>('/auth/forgot-password', { email })
      setResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <BrandLogo dark={false} />
        <h1 className="text-xl font-bold text-[#172D4A] mt-6">Reset your password</h1>
        <p className="text-sm text-[#64748B] mt-1">Enter your registered email address to request a reset token.</p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#147D73]"
          />
          {error && <div className="text-xs text-[#DC2626]">{error}</div>}
          {result && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#172D4A] space-y-1">
              <div>{result.message}</div>
              {result.dev_reset_token && (
                <div className="font-mono break-all text-[11px] bg-white p-2 rounded border border-teal-100">
                  Dev token: {result.dev_reset_token}
                </div>
              )}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-[#147D73] text-white text-sm font-semibold hover:bg-[#0F665E]"
          >
            {busy ? 'Submitting…' : 'Send reset instructions'}
          </button>
        </form>
        <div className="mt-4 flex justify-between text-xs">
          <Link to="/reset-password" className="text-[#147D73] font-medium hover:underline">Have a reset token?</Link>
          <Link to="/login" className="text-[#64748B] hover:underline">Back to sign in</Link>
        </div>
      </div>
    </div>
  )
}
