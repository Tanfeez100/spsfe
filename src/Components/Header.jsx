import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { getUser, getLoginType, logout, clearSession } from '../Api/auth'
import schoolLogo from '../assets/logo.png'

function Header({ sidebarOpen, setSidebarOpen }) {
  const navigate = useNavigate()
  const user = getUser()
  const userInitial = user?.email?.charAt(0).toUpperCase() || 'U'
  const roleLabel = user?.role ? String(user.role).toUpperCase() : 'USER'
  const schoolName = import.meta.env.VITE_SCHOOL_NAME || 'Star Public School'

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)
  const closeTimeoutRef = useRef(null)

  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setDropdownOpen(true)
  }

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setDropdownOpen(false)
    }, 200)
  }

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleLogout = async () => {
    const currentLoginType = getLoginType()
    try {
      if (currentLoginType === 'all') await logout()
      else clearSession()
    } catch (error) {
      console.error('Logout error:', error)
      clearSession()
    } finally {
      clearSession()
      if (currentLoginType === 'student') navigate('/student-login')
      else navigate('/login')
    }
  }

  return (
    <header className="relative z-40 px-3 pb-3 pt-3 sm:px-4 sm:pb-4 sm:pt-4 lg:px-6">
      <div className="rounded-[28px] border border-slate-200/80 bg-white/90 px-3 py-3 shadow-[0_18px_42px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:px-4 sm:py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50 transition-all cursor-pointer lg:hidden"
              title="Toggle menu"
            >
              <span className="material-symbols-outlined text-[17px] leading-none text-slate-700">
                {sidebarOpen ? 'chevron_left' : 'chevron_right'}
              </span>
            </button>

            <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-1.5 shadow-sm">
              <img src={schoolLogo} alt={`${schoolName} logo`} className="h-full w-full object-contain" />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-950 sm:text-base">{schoolName}</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 sm:text-xs">
                Enterprise school workspace
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 md:inline-flex">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Unified dashboard for students, teachers and fees
          </div>

          {/* User Profile with Dropdown (opens on Click & on Hover, without arrow sign) */}
          <div
            className="relative"
            ref={dropdownRef}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-expanded={dropdownOpen}
              aria-haspopup="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-950 text-white font-bold text-xs shadow-xs hover:ring-2 hover:ring-blue-500/40 hover:scale-105 active:scale-95 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 select-none"
              title={`${user?.name || user?.email || 'User'} (${roleLabel})`}
            >
              {userInitial}
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-full pt-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="w-56 rounded-2xl bg-white border border-slate-200/90 shadow-[0_12px_36px_rgba(15,23,42,0.14)] p-2">
                  <div className="px-3 py-2.5 bg-slate-50 rounded-xl border border-slate-100 mb-1.5">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {user?.name || user?.fullName || 'User Profile'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {user?.email || 'user@school.com'}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-[10px] font-bold text-sky-700">
                        {roleLabel}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-bold">● Active</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false)
                      handleLogout()
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50/90 transition-colors cursor-pointer group"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 group-hover:bg-rose-100 transition-colors">
                      <span className="material-symbols-outlined text-[17px] leading-none">logout</span>
                    </span>
                    <div className="text-left flex-1">
                      <p className="font-bold leading-none text-rose-700">Logout</p>
                      <p className="text-[10px] text-rose-400 font-normal mt-0.5">Sign out of your session</p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header
