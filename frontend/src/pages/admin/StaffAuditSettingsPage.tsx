import React, { useEffect, useState } from 'react'
import { Plus, ShieldCheck, X } from 'lucide-react'
import { apiGet, apiPatch, apiPost, apiPut } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { formatDateIST } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'

export function StaffPage() {
  const [data, setData] = useState<{ available_permissions: string[]; items: any[] }>({ available_permissions: [], items: [] })
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedPerms, setSelectedPerms] = useState<string[]>([])
  const [notice, setNotice] = useState('')

  async function load() {
    const res = await apiGet<{ available_permissions: string[]; items: any[] }>('/staff')
    setData(res)
    setSelectedPerms(res.available_permissions)
  }

  useEffect(() => {
    load()
  }, [])

  async function createStaff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    try {
      await apiPost('/staff', {
        email: fd.get('email'),
        full_name: fd.get('full_name'),
        phone: fd.get('phone'),
        password: fd.get('password'),
        permissions: selectedPerms,
      })
      setModalOpen(false)
      setNotice('Staff account created.')
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function toggleActive(u: any) {
    await apiPatch(`/staff/${u.id}`, { active: !u.active })
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#172D4A]">Staff & Role Permissions</h1>
          <p className="text-sm text-[#64748B]">Manage employee accounts and granular operational permissions</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#147D73] text-white text-xs font-semibold">
          <Plus className="w-4 h-4" /> Add Staff
        </button>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs">{notice}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.items.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-semibold">{u.full_name || '—'}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3 text-[#64748B]">{(u.permissions || []).join(', ')}</td>
                <td className="px-4 py-3"><StatusBadge status={u.active ? 'APPROVED' : 'REJECTED'} /></td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => toggleActive(u)} className="text-[#147D73] font-semibold">
                    {u.active ? 'Suspend' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={createStaff} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-[#172D4A]">Add Staff Member</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <label className="block">Full Name *<input name="full_name" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">Email *<input name="email" type="email" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">Phone<input name="phone" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">Password (min 8 chars) *<input name="password" type="password" required minLength={8} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <div className="pt-1">
              <div className="font-semibold mb-1.5">Permissions</div>
              <div className="grid grid-cols-2 gap-1.5">
                {data.available_permissions.map((p) => (
                  <label key={p} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(p)}
                      onChange={(e) => setSelectedPerms((prev) => (e.target.checked ? [...prev, p] : prev.filter((x) => x !== p)))}
                    />
                    <span>{p}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Create Staff</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([])
  useEffect(() => {
    apiGet<any[]>('/audit-logs').then(setLogs)
  }, [])
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#172D4A]">System Audit Logs</h1>
        <p className="text-sm text-[#64748B]">Immutable record of authentication, inventory, pricing, licence, and payment events</p>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[#64748B] uppercase">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 text-[#64748B]">{formatDateIST(l.created_at)}</td>
                <td className="px-4 py-2.5 font-medium">{l.user_email}</td>
                <td className="px-4 py-2.5 font-semibold text-[#172D4A]">{l.action}</td>
                <td className="px-4 py-2.5">{l.entity_type} #{l.entity_id}</td>
                <td className="px-4 py-2.5 text-[#64748B]">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function SettingsPage() {
  const { user, refreshUser } = useAuth()
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; provisioning_uri: string } | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    apiGet<Record<string, string>>('/settings').then(setSettings)
  }, [])

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault()
    await apiPut('/settings', { settings })
    setNotice('Business settings saved.')
  }

  async function startMfa() {
    const res = await apiPost<{ secret: string; provisioning_uri: string }>('/auth/mfa/setup')
    setMfaSetup(res)
  }

  async function verifyMfa(e: React.FormEvent) {
    e.preventDefault()
    await apiPost('/auth/mfa/verify', { code: mfaCode })
    setMfaSetup(null)
    setMfaCode('')
    setNotice('Owner MFA enabled.')
    await refreshUser()
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172D4A]">Business & Security Settings</h1>
        <p className="text-sm text-[#64748B]">Configure wholesale rules, billing integration mode, and Owner MFA</p>
      </div>

      {notice && <div className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs">{notice}</div>}

      <form onSubmit={saveSettings} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">Business Name<input value={settings.business_name || ''} onChange={(e) => setSettings((s) => ({ ...s, business_name: e.target.value }))} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">GSTIN<input value={settings.business_gstin || ''} onChange={(e) => setSettings((s) => ({ ...s, business_gstin: e.target.value }))} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Wholesale Drug Licence No.<input value={settings.business_dl_number || ''} onChange={(e) => setSettings((s) => ({ ...s, business_dl_number: e.target.value }))} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Min Remaining Shelf-Life (Days)<input type="number" value={settings.min_shelf_life_days || '30'} onChange={(e) => setSettings((s) => ({ ...s, min_shelf_life_days: e.target.value }))} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Save Settings</button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm text-[#172D4A]">
            <ShieldCheck className="w-4 h-4 text-[#147D73]" /> Owner Multi-Factor Authentication (TOTP)
          </div>
          <StatusBadge status={user?.mfa_enabled ? 'APPROVED' : 'PENDING'} />
        </div>
        {!user?.mfa_enabled && !mfaSetup && (
          <button onClick={startMfa} className="px-4 py-2 rounded-lg bg-[#172D4A] text-white font-semibold">
            Enable TOTP MFA
          </button>
        )}
        {mfaSetup && (
          <form onSubmit={verifyMfa} className="space-y-3 pt-2 border-t">
            <div className="p-3 rounded bg-slate-50 font-mono text-[11px] break-all">
              Secret: {mfaSetup.secret}
            </div>
            <div className="flex gap-2">
              <input required value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} placeholder="Enter 6-digit code" className="px-3 py-2 border rounded-lg" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#147D73] text-white font-semibold">Verify & Activate</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
