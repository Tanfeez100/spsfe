import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { schoolProfile, siteMedia } from '../../Pages/Website/siteContent'
import { campusPhotos } from '../../assets/websiteImages'
import { scrollToPageTop } from '../../utils/scrollToPageTop'

/**
 * Calculates current and upcoming academic sessions dynamically from system date.
 * Automatically increments every academic cycle without manual code edits.
 */
export function getAdmissionSessions() {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() // 0 = Jan, 9 = Oct
  // In India, new session admissions typically kick off actively from Oct onwards for the next year
  const baseYear = month >= 9 ? year + 1 : year
  const nextYear = baseYear + 1
  const thirdYear = nextYear + 1

  return {
    primarySession: `${baseYear}–${String(nextYear).slice(-2)}`, // e.g. "2026–27"
    registrationSession: `${nextYear}–${String(thirdYear).slice(-2)}`, // e.g. "2027–28"
    startYear: baseYear,
    endYear: nextYear,
  }
}

function AdmissionPopupModal() {
  const [isOpen, setIsOpen] = useState(false)
  const sessions = useMemo(() => getAdmissionSessions(), [])

  useEffect(() => {
    // Check if the user has already seen or closed the popup in this browsing session
    const hasSeen = sessionStorage.getItem('sps_admission_popup_closed')
    if (!hasSeen) {
      // Delay popup slightly for smooth entrance after page mount
      const timer = setTimeout(() => {
        setIsOpen(true)
      }, 700)
      return () => clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        handleClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const handleClose = () => {
    setIsOpen(false)
    sessionStorage.setItem('sps_admission_popup_closed', 'true')
  }

  const handleCtaClick = () => {
    handleClose()
    scrollToPageTop()
  }

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admission Open Announcement"
      className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs transition-opacity duration-300 animate-fadeIn"
      onClick={handleClose}
    >
      {/* Modal Container */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[460px] overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-white/30 transform transition-all duration-300 scale-100 flex flex-col"
        style={{
          boxShadow: '0 25px 60px -15px rgba(11, 29, 58, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.2)',
        }}
      >
        {/* Top-Right Circular Close Button (Scottish High Style: Prominent & Clean) */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3.5 right-3.5 z-40 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-xl ring-1 ring-slate-900/10 backdrop-blur-md transition-all duration-200 hover:bg-rose-600 hover:text-white hover:scale-110 active:scale-95 cursor-pointer"
          aria-label="Close modal"
          title="Close (Esc)"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* 1. Header Banner Image with Celebratory Students */}
        <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-slate-900 select-none">
          <img
            src={campusPhotos[2]?.src || campusPhotos[0]?.src || siteMedia.homeCulture}
            alt="Students of Star Public School celebrating campus moments"
            className="h-full w-full object-cover object-center brightness-[0.95] contrast-[1.05]"
            loading="eager"
            decoding="async"
          />

          {/* Elegant Navy/Cyan gradient overlay at bottom */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#071d3d] via-transparent to-black/25 pointer-events-none" />

          {/* Top-Left Session Badge */}
          <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-lg">
            <span className="material-symbols-outlined text-sm leading-none">auto_awesome</span>
            <span>Session {sessions.primarySession}</span>
          </div>

          {/* Floating School Logo Crest over banner seam */}
          <div className="absolute -bottom-5 left-6 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-white p-1 shadow-xl ring-2 ring-amber-400">
            <img
              src={siteMedia.logo}
              alt={schoolProfile.name}
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* 2. Modal Body Details */}
        <div className="p-5 sm:p-6 pt-7 bg-white flex flex-col">
          {/* Identity & Subtitle */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#1d5fb8]">
                {schoolProfile.name}
              </p>
              <p className="text-[11px] font-semibold text-slate-500">
                English Medium Co-Ed Campus • Harinagar
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Now Open
            </span>
          </div>

          {/* Main Headline */}
          <h3 className="mt-3 text-xl sm:text-2xl font-serif font-black text-[#0b1d3a] leading-tight">
            Admissions Open for {sessions.primarySession}
          </h3>

          <p className="mt-1 text-xs sm:text-[13px] font-bold text-[#1d7ff2]">
            Registrations Open for {sessions.registrationSession} • Nursery to Class X
          </p>

          <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
            Give your child the Star Advantage — where disciplined learning, future-ready digital labs, and supportive teachers build confident lifelong achievers.
          </p>

          {/* 4 Feature Highlights Grid */}
          <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-700">
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[#1d5fb8]">
                <span className="material-symbols-outlined text-[13px]">school</span>
              </span>
              <span className="truncate">CBSE Curriculum</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[#1d5fb8]">
                <span className="material-symbols-outlined text-[13px]">computer</span>
              </span>
              <span className="truncate">Digital Classrooms</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[#1d5fb8]">
                <span className="material-symbols-outlined text-[13px]">groups</span>
              </span>
              <span className="truncate">1:25 Student Ratio</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[#1d5fb8]">
                <span className="material-symbols-outlined text-[13px]">verified_user</span>
              </span>
              <span className="truncate">Safe &amp; Disciplined</span>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="mt-5 flex flex-col sm:flex-row items-center gap-2.5">
            <Link
              to="/admission-enquiry"
              onClick={handleCtaClick}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#071d3d] via-[#0d3475] to-[#154ea6] py-3 px-4 text-xs sm:text-sm font-bold text-white shadow-lg shadow-blue-950/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] hover:shadow-xl"
            >
              <span>Apply Online Now</span>
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </Link>

            <a
              href={schoolProfile.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-800 transition-all duration-200 hover:bg-[#25D366] hover:text-white hover:border-[#25D366]"
            >
              <svg className="h-4 w-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
              </svg>
              <span>WhatsApp</span>
            </a>
          </div>
        </div>

        {/* 3. Bottom Scottish High Style Ribbon */}
        <div className="bg-gradient-to-r from-[#071d3d] via-[#0d3475] to-[#154ea6] py-2.5 px-4 text-center select-none border-t border-white/10">
          <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.22em] text-amber-300">
            ADMISSIONS OPEN | {sessions.primarySession} &amp; {sessions.registrationSession}
          </p>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default AdmissionPopupModal
