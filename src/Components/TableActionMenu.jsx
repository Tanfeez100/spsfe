import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const TONE_CLASSES = {
  sky: {
    btn: 'text-slate-700 hover:bg-sky-50 hover:text-sky-700',
    icon: 'text-sky-600',
  },
  blue: {
    btn: 'text-slate-700 hover:bg-blue-50 hover:text-blue-700',
    icon: 'text-blue-600',
  },
  emerald: {
    btn: 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-700',
    icon: 'text-emerald-600',
  },
  amber: {
    btn: 'text-slate-700 hover:bg-amber-50 hover:text-amber-700',
    icon: 'text-amber-600',
  },
  rose: {
    btn: 'text-rose-600 hover:bg-rose-50 hover:text-rose-700',
    icon: 'text-rose-600',
  },
  slate: {
    btn: 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
    icon: 'text-slate-600',
  },
}

/**
 * Reusable three-dot table row action dropdown rendered via a portal so it never
 * clips inside overflow-x-auto table containers.
 */
export default function TableActionMenu({ items = [], label = 'Actions', menuWidth = 192 }) {
  const visibleItems = items.filter((item) => item && item.hidden !== true)
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  const computeCoords = () => {
    if (!triggerRef.current) return null
    const rect = triggerRef.current.getBoundingClientRect()
    const estimatedHeight = menuRef.current?.offsetHeight || visibleItems.length * 36 + 16
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight + 12
    const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth))
    const top = openUp ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6
    return { top, left, openUp }
  }

  const updatePosition = () => {
    const next = computeCoords()
    if (next) setCoords(next)
  }

  useLayoutEffect(() => {
    if (open) updatePosition()
  }, [open, visibleItems.length])

  useEffect(() => {
    if (!open) return undefined
    const closeMenu = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const handleViewportChange = () => updatePosition()

    window.addEventListener('mousedown', closeMenu)
    window.addEventListener('keydown', handleKey)
    window.addEventListener('scroll', handleViewportChange, true)
    window.addEventListener('resize', handleViewportChange)
    return () => {
      window.removeEventListener('mousedown', closeMenu)
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('scroll', handleViewportChange, true)
      window.removeEventListener('resize', handleViewportChange)
    }
  }, [open])

  if (visibleItems.length === 0) return null

  return (
    <div className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (open) {
            setOpen(false)
            return
          }
          const initial = computeCoords()
          if (initial) {
            setCoords(initial)
            setOpen(true)
          }
        }}
        className={`p-1.5 rounded-lg transition cursor-pointer ${
          open
            ? 'bg-slate-100 text-slate-800'
            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
        }`}
        title={label}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
        </svg>
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${menuWidth}px`,
              transformOrigin: coords.openUp ? 'bottom right' : 'top right',
              zIndex: 100000,
            }}
            onClick={(e) => e.stopPropagation()}
            className="rounded-xl bg-white p-1.5 shadow-xl border border-slate-200 text-left text-xs"
          >
            {visibleItems.map((item, idx) => {
              const tone = TONE_CLASSES[item.tone] || TONE_CLASSES.slate
              return (
                <React.Fragment key={item.key || item.label || idx}>
                  {item.dividerBefore && idx > 0 && (
                    <div className="my-1 border-t border-slate-100" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={(e) => {
                      e.stopPropagation()
                      setOpen(false)
                      item.onClick?.(e)
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${tone.btn}`}
                  >
                    {item.icon && (
                      <span
                        className={`material-symbols-outlined text-[16px] shrink-0 ${
                          item.spinning ? 'animate-spin' : ''
                        } ${tone.icon}`}
                      >
                        {item.icon}
                      </span>
                    )}
                    <span className="font-semibold truncate">{item.label}</span>
                  </button>
                </React.Fragment>
              )
            })}
          </div>,
          document.body
        )}
    </div>
  )
}
