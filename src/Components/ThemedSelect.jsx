import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'

/**
 * Universal Themed Select Component
 * Matches modern UI design (rounded corners, smooth shadow, chevron rotation, checkmarks)
 * Fully compatible with standard HTML <select> event signature ({ target: { name, value } })
 */
export default function ThemedSelect({
  name,
  value,
  onChange,
  onBlur,
  options = [],
  placeholder = 'Select...',
  error = false,
  className = '',
  menuClassName = '',
  dropUp = false,
  disabled = false,
  portal = false,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, width: 160, openUp: false })
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      const clickedInsideTrigger = containerRef.current && containerRef.current.contains(event.target)
      const clickedInsideMenu = menuRef.current && menuRef.current.contains(event.target)
      if (!clickedInsideTrigger && !clickedInsideMenu) {
        if (isOpen) {
          setIsOpen(false)
          if (onBlur) {
            onBlur({
              target: { name: name || '', value },
              currentTarget: { name: name || '', value },
            })
          }
        }
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isOpen, onBlur, name, value])

  // Close portaled menu on external scroll or resize so it stays anchored cleanly
  useEffect(() => {
    if (!isOpen || !portal) return
    const handleScroll = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return
      setIsOpen(false)
    }
    const handleResize = () => setIsOpen(false)
    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleResize)
    }
  }, [isOpen, portal])

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  // Normalize options array
  const normalizedOptions = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === 'object' && opt !== null) {
        return { value: opt.value, label: opt.label ?? opt.value }
      }
      return { value: opt, label: String(opt) }
    })
  }, [options])

  const selectedOption = normalizedOptions.find(
    (opt) => String(opt.value) === String(value ?? '')
  )

  const displayLabel = selectedOption ? selectedOption.label : placeholder

  const handleSelect = (selectedVal) => {
    if (name) {
      onChange?.({
        target: { name, value: selectedVal },
        currentTarget: { name, value: selectedVal },
      })
    } else {
      onChange?.(selectedVal)
    }
    setIsOpen(false)
    if (onBlur) {
      onBlur({
        target: { name: name || '', value: selectedVal },
        currentTarget: { name: name || '', value: selectedVal },
      })
    }
  }

  // Determine trigger classes
  const isCustomClass = className.includes('bg-') || className.includes('border-') || className.includes('h-')

  const defaultTriggerClasses = isCustomClass
    ? `w-full flex items-center justify-between gap-2 text-left outline-none select-none transition-all duration-150 ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`
    : `w-full h-[40px] px-3.5 py-2 text-sm rounded-lg border transition-all duration-150 outline-none select-none flex items-center justify-between text-left ${
        error
          ? 'border-rose-400 bg-rose-50/30 text-rose-900 ring-1 ring-rose-200'
          : isOpen
          ? 'border-blue-600 bg-white ring-2 ring-blue-100 text-slate-900 shadow-xs'
          : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400'
      } ${disabled ? 'opacity-50 cursor-not-allowed bg-slate-100' : 'cursor-pointer'} ${className}`

  const handleToggle = () => {
    if (disabled) return
    if (!isOpen && portal && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const estimatedHeight = Math.min(normalizedOptions.length * 40 + 20, 260)
      const openUp = dropUp || (rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight)
      const width = Math.max(rect.width, 160)
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      const top = openUp ? rect.top - 6 : rect.bottom + 6
      setMenuPosition({ top, left, width, openUp })
    }
    setIsOpen((prev) => !prev)
  }

  const menuContent = (
    <div className="max-h-60 overflow-y-auto overscroll-contain rounded-xl space-y-0.5 custom-scrollbar" style={{ scrollbarWidth: 'thin' }}>
      {normalizedOptions.map((opt) => {
        const isSelected = String(opt.value) === String(value ?? '')
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => handleSelect(opt.value)}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs sm:text-sm rounded-xl font-medium text-left transition-colors cursor-pointer select-none ${
              isSelected
                ? 'bg-sky-50 text-sky-700 font-bold shadow-2xs'
                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="truncate">{opt.label}</span>
            {isSelected && (
              <svg
                className="w-4 h-4 text-sky-600 shrink-0 ml-2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            )}
          </button>
        )
      })}
    </div>
  )

  return (
    <div ref={containerRef} className="relative w-full text-left">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={defaultTriggerClasses}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={`truncate ${!selectedOption && placeholder ? 'text-slate-400' : 'text-slate-800'}`}>
          {displayLabel}
        </span>
        <svg
          className={`w-4 h-4 text-slate-400 shrink-0 ml-2 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-blue-600' : ''
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen &&
        (portal && typeof document !== 'undefined' ? (
          createPortal(
            <div
              ref={menuRef}
              role="listbox"
              style={{
                position: 'fixed',
                top: `${menuPosition.top}px`,
                left: `${menuPosition.left}px`,
                width: `${menuPosition.width}px`,
                transform: menuPosition.openUp ? 'translateY(-100%)' : 'none',
                zIndex: 99999,
              }}
              className={`bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-900/15 p-1.5 ${
                menuPosition.openUp ? 'origin-bottom' : 'origin-top'
              } ${menuClassName}`}
            >
              {menuContent}
            </div>,
            document.body
          )
        ) : (
          <div
            ref={menuRef}
            role="listbox"
            className={`absolute z-50 w-full min-w-[160px] bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-900/10 p-1.5 transition-all duration-150 ${
              dropUp
                ? 'bottom-full mb-1.5 origin-bottom'
                : 'top-full mt-1.5 origin-top'
            } ${menuClassName}`}
          >
            {menuContent}
          </div>
        ))}
    </div>
  )
}
