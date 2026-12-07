import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Clock, Upload } from 'lucide-react'
import { BrandLogo } from '../../components/common/BrandLogo'
import { apiPost, apiUpload } from '../../services/api'

export function RetailerRegisterPage() {
  const navigate = useNavigate()
  const [docFile, setDocFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const fd = new FormData(e.currentTarget)
    const raw = Object.fromEntries(fd.entries())
    try {
      const created: any = await apiPost('/retailers/register', {
        store_name: raw.store_name,
        owner_name: raw.owner_name,
        phone: raw.phone,
        email: raw.email,
        password: raw.password,
        address: raw.address,
        city: raw.city,
        state: raw.state,
        pincode: raw.pincode,
        gstin: raw.gstin,
        licence_number: raw.licence_number,
        licence_type: raw.licence_type,
        licence_valid_until: raw.licence_valid_until || null,
      })
      if (docFile && created?.id) {
        await apiUpload(`/retailers/${created.id}/licence-upload`, docFile)
      }
      navigate('/store/pending-approval')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] py-8 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <BrandLogo dark={false} />
        <h1 className="text-xl font-bold text-[#172D4A] mt-5">Medical Store Registration</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Submit your pharmacy licence details for administrator verification. Approved stores can order wholesale medicines online.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="block sm:col-span-2">Store Name *<input name="store_name" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Owner / Pharmacist Name<input name="owner_name" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Phone Number *<input name="phone" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Email Address *<input name="email" type="email" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Account Password *<input name="password" type="password" required minLength={8} className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">Drug Licence Number *<input name="licence_number" required className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">
            Licence Type
            <select name="licence_type" className="mt-1 w-full px-3 py-2 border rounded-lg bg-white">
              <option>Retail Drug Licence (20/21)</option>
              <option>Wholesale Drug Licence (20B/21B)</option>
              <option>Hospital Pharmacy</option>
            </select>
          </label>
          <label className="block">Licence Valid Until<input name="licence_valid_until" type="date" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">GSTIN (if applicable)<input name="gstin" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block sm:col-span-2">Store Address<input name="address" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <label className="block">City<input name="city" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">State<input name="state" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
            <label className="block">PIN Code<input name="pincode" className="mt-1 w-full px-3 py-2 border rounded-lg" /></label>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-[#172D4A] mb-1">Upload Pharmacy Licence Document (PDF/Image)</label>
            <label className="flex items-center gap-2 px-4 py-3 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-[#147D73]">
              <Upload className="w-4 h-4 text-[#147D73]" />
              <span>{docFile ? docFile.name : 'Choose file (stored privately, max 5 MB)'}</span>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="hidden" />
            </label>
          </div>

          {error && <div className="sm:col-span-2 p-3 rounded-lg bg-red-50 text-[#DC2626] font-medium">{error}</div>}

          <div className="sm:col-span-2 flex items-center justify-between pt-2">
            <Link to="/store/login" className="text-[#147D73] font-semibold hover:underline">Already approved? Sign in</Link>
            <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-lg bg-[#147D73] text-white font-semibold hover:bg-[#0F665E]">
              {busy ? 'Submitting…' : 'Submit Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PendingApprovalPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center shadow-sm">
        <Clock className="w-12 h-12 text-[#D97706] mx-auto" />
        <h1 className="text-xl font-bold text-[#172D4A] mt-4">Application Under Review</h1>
        <p className="text-sm text-[#64748B] mt-2">
          Thank you for registering with Kalleshwara Pharma Care. Our administrator will verify your pharmacy licence before activating ordering access.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#16A34A] font-medium">
          <CheckCircle2 className="w-4 h-4" /> Your licence document is stored privately.
        </div>
        <Link to="/store/login" className="inline-block mt-6 px-4 py-2 rounded-lg bg-[#172D4A] text-white text-xs font-semibold">
          Go to Store Sign In
        </Link>
      </div>
    </div>
  )
}
