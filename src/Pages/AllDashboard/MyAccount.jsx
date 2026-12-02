import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  clearSession,
  getAuthCookie,
  getLoginType,
  getUser,
  logout,
} from '../../Api/auth'

const formatDateTime = (rawTimestamp) => {
  const num = Number(rawTimestamp)
  if (!num || Number.isNaN(num)) return 'Active Session'
  try {
    return new Date(num).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return 'Active Session'
  }
}

export default function MyAccount() {
  const navigate = useNavigate()
  const user = getUser() || {}
  const loginType = getLoginType()
  const role = (user?.role || (loginType === 'student' ? 'student' : 'admin')).toLowerCase()

  const displayName =
    user?.fullName ||
    user?.name ||
    user?.studentName ||
    user?.email?.split('@')[0] ||
    'Campus User'

  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'SP'

  const roleBadgeLabel =
    role === 'teacher'
      ? 'Teaching Faculty'
      : role === 'student'
      ? 'Student Account'
      : role === 'accountant'
      ? 'Fee Accountant'
      : 'Campus Administrator'

  const sessionMeta = useMemo(() => {
    let createdAt = null
    let expiresAt = null
    try {
      createdAt = window.localStorage?.getItem('sps_session_created_at')
      expiresAt =
        window.localStorage?.getItem('sps_session_expires_at') ||
        getAuthCookie('sps_session_expires_at')
    } catch {
      expiresAt = getAuthCookie('sps_session_expires_at')
    }
    return {
      createdLabel: formatDateTime(createdAt),
      expiresLabel: formatDateTime(expiresAt),
    }
  }, [])

  const accountDetails = [
    { label: 'Full Name', value: displayName, icon: 'person' },
    { label: 'Account Role', value: roleBadgeLabel, icon: 'verified_user' },
    { label: 'Email / Login ID', value: user?.email || user?.username || '—', icon: 'mail' },
    {
      label: role === 'student' ? 'Roll / Admission No' : 'Employee / User ID',
      value: user?.employeeId || user?.roll_number || user?.roll_no || user?.admissionNo || user?.id || '—',
      icon: 'badge',
    },
    { label: 'Mobile Number', value: user?.mobile || user?.phone || user?.contact || '—', icon: 'call' },
    {
      label: role === 'student' ? 'Class & Section' : 'Department / Designation',
      value:
        role === 'student'
          ? [user?.class || user?.Class, user?.section || user?.Section].filter(Boolean).join(' - ') || '—'
          : user?.designation ||
            user?.department ||
            (user?.assignedClass ? `Class ${user.assignedClass}-${user.assignedSection || 'A'}` : 'Campus Administration'),
      icon: 'school',
    },
  ]

  const handleLogout = async () => {
    try {
      if (loginType === 'all') await logout()
      else clearSession()
    } catch {
      clearSession()
    } finally {
      clearSession()
      if (loginType === 'student') navigate('/student-login')
      else navigate('/login')
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Page Title */}
      <div className="py-1">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          My Account
        </h1>
      </div>

      {/* Top Account Hero Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#132c4e] text-white text-xl font-bold shadow-xs">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-[#0f1e36] truncate">
                  {displayName}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Active Session
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 truncate">
                {user?.email || roleBadgeLabel}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#132c4e]">
                  <span className="material-symbols-outlined text-[14px]">admin_panel_settings</span>
                  {roleBadgeLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                  Star Public School · Session 2026–27
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-4 py-2.5 text-xs font-bold text-rose-700 transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">logout</span>
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Login & Profile Details */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0f1e36] flex items-center gap-2">
              <span className="material-symbols-outlined text-lg text-[#132c4e]">account_circle</span>
              <span>Logged-in Account Details</span>
            </h3>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Verified Profile
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {accountDetails.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span className="material-symbols-outlined text-[15px] text-slate-400">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                <p className="mt-1.5 text-xs sm:text-sm font-bold text-[#0f1e36] break-all">
                  {String(item.value)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Session Information */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0f1e36] flex items-center gap-2">
              <span className="material-symbols-outlined text-lg text-[#132c4e]">security</span>
              <span>Session & Portal Info</span>
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Portal Type
              </span>
              <span className="mt-1 block font-bold text-[#0f1e36]">
                {loginType === 'student' ? 'Student ERP Portal' : 'Central ERP · Staff & Admin'}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Logged In At
              </span>
              <span className="mt-1 block font-bold text-[#0f1e36]">
                {sessionMeta.createdLabel}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Session Valid Until
              </span>
              <span className="mt-1 block font-bold text-emerald-700">
                {sessionMeta.expiresLabel}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
