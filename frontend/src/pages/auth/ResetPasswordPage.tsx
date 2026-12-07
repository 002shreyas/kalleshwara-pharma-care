import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { apiPost } from '../../services/api'

export function ResetPasswordPage() {
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const res = await apiPost<{ message: string }>('/auth/reset-password', { token, new_password: newPassword })
      setMessage(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed')
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <BrandLogo dark={false} />
        <h1 className="text-xl font-bold text-[#172D4A] mt-6">Set new password</h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste reset token"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
          {error && <div className="text-xs text-[#DC2626]">{error}</div>}
          {message && <div className="text-xs text-[#16A34A] font-medium">{message}</div>}
          <button type="submit" className="w-full py-2.5 rounded-lg bg-[#147D73] text-white text-sm font-semibold">
            Update password
          </button>
        </form>
        <div className="mt-4 text-xs">
          <Link to="/login" className="text-[#147D73] font-medium hover:underline">Return to sign in</Link>
        </div>
      </div>
    </div>
  )
}
