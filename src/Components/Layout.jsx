import React, { useState, useEffect, useRef } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import schoolLogo from '../assets/logo.png'
import { getUser, getLoginType, logout, clearSession } from '../Api/auth'

function Layout() {
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sps_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [user, setUser] = useState(null)
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false)
  const profileDropdownRef = useRef(null)
  const closeTimeoutRef = useRef(null)

  const handleProfileMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setProfileDropdownOpen(true)
  }

  const handleProfileMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setProfileDropdownOpen(false)
    }, 200)
  }

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    setUser(getUser())
  }, [])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('sps_sidebar_collapsed', String(isCollapsed))
    } catch {
      // ignore
    }
  }, [isCollapsed])

  useEffect(() => {
    const handleToggle = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen((prev) => !prev)
      } else {
        setIsCollapsed((prev) => !prev)
      }
    }
    window.addEventListener('sps_sidebar_toggle', handleToggle)
    return () => window.removeEventListener('sps_sidebar_toggle', handleToggle)
  }, [])

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setSidebarOpen(!sidebarOpen)
    } else {
      setIsCollapsed(!isCollapsed)
    }
  }

  const role = user?.role || 'admin'
  const isTeacher = role === 'teacher'
  const displayName = isTeacher
    ? user?.fullName || user?.name || user?.email?.split('@')[0] || 'Teacher'
    : user?.name || user?.fullName || 'Principal Sharma'
  const displayRole = isTeacher
    ? (user?.assignedClass ? `Class Teacher (${user.assignedClass}-${user.assignedSection || 'A'})` : 'Faculty Portal')
    : 'Admin Console'
  const userInitials = displayName
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || (isTeacher ? 'TC' : 'PS')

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
    <div className="sps-layout-shell h-screen w-screen overflow-hidden bg-[#f4f7fb] text-slate-800 antialiased font-sans flex flex-col">
      {/* Top Header Bar matching reference image */}
      <header className="sps-print-no-show h-14 shrink-0 bg-white border-b border-[#e2e8f0] px-3.5 sm:px-6 flex items-center justify-between select-none z-30 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3">
          {/* Mobile Drawer Toggle (hidden on desktop) */}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer border border-transparent hover:border-[#e2e8f0] lg:hidden"
            title="Open navigation menu"
            aria-label="Open navigation menu"
          >
            <span className="material-symbols-outlined text-[20px] leading-none">menu</span>
          </button>

          {/* School Brand Header (Logo always visible, Name shown only when sidebar is open) */}
          <div
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2.5 cursor-pointer rounded-xl p-1 transition-colors hover:bg-slate-50"
            title="Go to Dashboard"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white font-black text-sm p-1 shadow-2xs overflow-hidden">
              <img
                src={schoolLogo}
                alt="Star Public School"
                className="h-full w-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                  e.currentTarget.parentElement.innerText = 'SPS'
                }}
              />
            </div>

            {/* School Name shown ONLY when sidebar is OPEN */}
            {!isCollapsed && (
              <div className="min-w-0 transition-opacity duration-200 animate-in fade-in">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-[13.5px] font-bold text-slate-900 leading-tight tracking-tight truncate">
                    Star Public School
                  </h1>
                  <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-sky-100 text-sky-700 leading-normal tracking-wide">
                    CBSE
                  </span>
                </div>
                <p className="text-[10px] font-medium text-slate-500 leading-none mt-0.5 truncate">
                  Central ERP · {isTeacher ? 'Faculty Portal' : 'Campus Admin'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Center Search Bar */}
        <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
          <div className="relative w-full">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg pointer-events-none">
              search
            </span>
            <input
              type="text"
              placeholder="Search students, staff, admission IDs, fees..."
              className="w-full h-8.5 pl-9 pr-12 rounded-xl bg-slate-50/80 hover:bg-slate-100/70 focus:bg-white border border-slate-200 focus:border-blue-500 text-xs text-slate-700 placeholder-slate-400 transition-all focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded shadow-2xs pointer-events-none">
              ⌘K
            </span>
          </div>
        </div>

        {/* Right Side: Session status, Notifications, Profile, Logout */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {/* Session live pill */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50/90 text-emerald-700 border border-emerald-200/60 text-[11px] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Session 2026–27 Live</span>
          </div>

          {/* Notification bell */}
          <button
            type="button"
            className="relative flex h-8.5 w-8.5 items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title="Notifications"
          >
            <span className="material-symbols-outlined text-[20px]">notifications</span>
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
          </button>

          {/* Profile Dropdown (opens on Click & on Hover, without arrow sign) */}
          <div
            className="relative"
            ref={profileDropdownRef}
            onMouseEnter={handleProfileMouseEnter}
            onMouseLeave={handleProfileMouseLeave}
          >
            <button
              type="button"
              onClick={() => setProfileDropdownOpen((prev) => !prev)}
              aria-expanded={profileDropdownOpen}
              aria-haspopup="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white font-bold text-xs shadow-2xs hover:ring-2 hover:ring-blue-500/40 hover:scale-105 active:scale-95 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 select-none"
              title={`${displayName} (${displayRole})`}
            >
              {userInitials.charAt(0) || 'T'}
            </button>

            {/* Profile Dropdown Menu */}
            {profileDropdownOpen && (
              <div className="absolute right-0 top-full pt-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="w-60 rounded-2xl bg-white border border-slate-200/90 shadow-[0_12px_36px_rgba(15,23,42,0.14)] p-2">
                {/* User Info Header */}
                <div className="px-3 py-2.5 bg-slate-50/80 rounded-xl border border-slate-100 mb-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white font-bold text-xs shadow-xs select-none">
                      {userInitials.charAt(0) || 'T'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {user?.email || 'Logged in user'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-200/50">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-[10px] font-bold text-sky-700 border border-sky-100">
                      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                      {displayRole}
                    </span>
                    <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Active
                    </span>
                  </div>
                </div>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={() => {
                    setProfileDropdownOpen(false)
                    handleLogout()
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50/90 transition-all cursor-pointer group"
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
      </header>

      {/* Main Body Area: Collapsible Sidebar + Content */}
      <div className="sps-layout-body flex-1 flex overflow-hidden min-h-0 bg-[#f4f7fb]">
        <Outlet context={{ sidebarOpen, setSidebarOpen, isCollapsed, setIsCollapsed }} />
      </div>
    </div>
  )
}

export default Layout
