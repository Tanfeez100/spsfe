import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function pad2(n) {
  return String(n).padStart(2, '0')
}

function toIsoDate(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`
}

function parseIsoDate(val) {
  if (!val || typeof val !== 'string') return null
  const match = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  const dt = new Date(year, monthIndex, day)
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== monthIndex ||
    dt.getDate() !== day
  ) {
    return null
  }
  return { year, monthIndex, day, iso: toIsoDate(year, monthIndex, day) }
}

function formatDisplayDate(val) {
  const parsed = parseIsoDate(val)
  if (!parsed) return ''
  return `${pad2(parsed.day)}/${pad2(parsed.monthIndex + 1)}/${parsed.year}`
}

function parseIsoMonth(val) {
  if (!val || typeof val !== 'string') return null
  const match = val.trim().match(/^(\d{4})-(\d{2})$/)
  if (!match) return null
  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  if (monthIndex < 0 || monthIndex > 11) return null
  return { year, monthIndex, iso: `${year}-${pad2(monthIndex + 1)}` }
}

function formatDisplayMonth(val) {
  const parsed = parseIsoMonth(val)
  if (!parsed) return ''
  return `${MONTHS[parsed.monthIndex]} ${parsed.year}`
}

/**
 * Universal Themed Date & Month Picker Component
 * Matches ThemedSelect dropdown design (rounded-2xl popover, soft shadow, sky/blue highlights)
 * Drop-in replacement for dashboard <input type="date"> and <input type="month"> preserving standard event & ref APIs.
 */
const ThemedDatePicker = forwardRef(function ThemedDatePicker(
  {
    name = '',
    value = '',
    onChange,
    onBlur,
    placeholder,
    mode = 'date', // 'date' | 'month'
    error = false,
    required = false,
    disabled = false,
    min = '',
    max = '',
    className = '',
    dropUp = false,
  },
  ref
) {
  const isMonthMode = mode === 'month'
  const effectivePlaceholder =
    placeholder !== undefined ? placeholder : isMonthMode ? 'Select month' : 'dd/mm/yyyy'

  const today = useMemo(() => {
    const now = new Date()
    return {
      year: now.getFullYear(),
      monthIndex: now.getMonth(),
      day: now.getDate(),
      iso: toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
      monthIso: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`,
    }
  }, [])

  const parsedValue = useMemo(
    () => (isMonthMode ? parseIsoMonth(value) : parseIsoDate(value)),
    [isMonthMode, value]
  )

  const [isOpen, setIsOpen] = useState(false)
  const [viewMode, setViewMode] = useState(() => (isMonthMode ? 'months' : 'days')) // 'days' | 'months' | 'years'
  const [viewYear, setViewYear] = useState(() => parsedValue?.year ?? today.year)
  const [viewMonth, setViewMonth] = useState(
    () => parsedValue?.monthIndex ?? today.monthIndex
  )
  const [yearPageStart, setYearPageStart] = useState(
    () => Math.floor((parsedValue?.year ?? today.year) / 12) * 12
  )
  const [popoverStyle, setPopoverStyle] = useState({
    top: 0,
    left: 0,
    width: 296,
    placement: 'bottom',
  })

  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const popoverRef = useRef(null)

  useImperativeHandle(
    ref,
    () => ({
      showPicker: () => {
        if (!disabled) setIsOpen(true)
      },
      open: () => {
        if (!disabled) setIsOpen(true)
      },
      focus: () => triggerRef.current?.focus(),
    }),
    [disabled]
  )

  // Sync displayed month/year whenever value changes or popover opens
  useEffect(() => {
    if (isOpen) {
      const targetYear = parsedValue?.year ?? today.year
      const targetMonth = parsedValue?.monthIndex ?? today.monthIndex
      setViewYear(targetYear)
      setViewMonth(targetMonth)
      setYearPageStart(Math.floor(targetYear / 12) * 12)
      setViewMode(isMonthMode ? 'months' : 'days')
    }
  }, [isOpen, isMonthMode, parsedValue, today.year, today.monthIndex])

  const emitChange = useCallback(
    (nextIso) => {
      const syntheticEvent = {
        target: { name: name || '', value: nextIso },
        currentTarget: { name: name || '', value: nextIso },
      }
      onChange?.(syntheticEvent)
      if (onBlur) {
        onBlur(syntheticEvent)
      }
    },
    [name, onChange, onBlur]
  )

  const emitBlur = useCallback(() => {
    if (onBlur) {
      const syntheticEvent = {
        target: { name: name || '', value: value || '' },
        currentTarget: { name: name || '', value: value || '' },
      }
      onBlur(syntheticEvent)
    }
  }, [name, onBlur, value])

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return
    const rect = triggerRef.current.getBoundingClientRect()
    const popoverWidth = Math.min(Math.max(rect.width, 296), window.innerWidth - 24)
    const estimatedHeight = isMonthMode ? 248 : 338
    const spaceBelow = window.innerHeight - rect.bottom
    const spaceAbove = rect.top
    const openUp = dropUp || (spaceBelow < estimatedHeight && spaceAbove > spaceBelow)

    let left = rect.left
    if (left + popoverWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popoverWidth - 12)
    }
    if (left < 12) left = 12

    const top = openUp
      ? Math.max(12, rect.top - estimatedHeight - 6)
      : Math.min(window.innerHeight - 12, rect.bottom + 6)

    setPopoverStyle({
      top,
      left,
      width: popoverWidth,
      placement: openUp ? 'top' : 'bottom',
    })
  }, [dropUp, isMonthMode])

  useLayoutEffect(() => {
    if (!isOpen) return
    updatePosition()
    const handleReposition = () => updatePosition()
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [isOpen, updatePosition])

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return
    function handleClickOutside(event) {
      const insideTrigger =
        containerRef.current && containerRef.current.contains(event.target)
      const insidePopover =
        popoverRef.current && popoverRef.current.contains(event.target)
      if (!insideTrigger && !insidePopover) {
        setIsOpen(false)
        emitBlur()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isOpen, emitBlur])

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const isOutOfRange = useCallback(
    (iso) => {
      if (isMonthMode) {
        const cmp = iso.slice(0, 7)
        if (min && cmp < min.slice(0, 7)) return true
        if (max && cmp > max.slice(0, 7)) return true
        return false
      }
      if (min && iso < min) return true
      if (max && iso > max) return true
      return false
    },
    [isMonthMode, min, max]
  )

  const calendarDays = useMemo(() => {
    const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay()
    const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate()

    const cells = []

    // Trailing days from previous month
    for (let i = firstDayWeekday - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear
      const iso = toIsoDate(prevYear, prevMonth, d)
      cells.push({
        day: d,
        iso,
        inMonth: false,
        disabled: isOutOfRange(iso),
      })
    }

    // Current month days
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const iso = toIsoDate(viewYear, viewMonth, d)
      cells.push({
        day: d,
        iso,
        inMonth: true,
        disabled: isOutOfRange(iso),
      })
    }

    // Leading days from next month to fill 42 cells (6 rows)
    const remaining = 42 - cells.length
    for (let d = 1; d <= remaining; d++) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear
      const iso = toIsoDate(nextYear, nextMonth, d)
      cells.push({
        day: d,
        iso,
        inMonth: false,
        disabled: isOutOfRange(iso),
      })
    }

    return cells
  }, [viewYear, viewMonth, isOutOfRange])

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleSelectDay = (cell) => {
    if (cell.disabled) return
    emitChange(cell.iso)
    setIsOpen(false)
  }

  const handleSelectToday = () => {
    const targetIso = isMonthMode ? today.monthIso : today.iso
    if (isOutOfRange(targetIso)) return
    emitChange(targetIso)
    setIsOpen(false)
  }

  const handleClear = () => {
    emitChange('')
    setIsOpen(false)
  }

  const displayText = isMonthMode ? formatDisplayMonth(value) : formatDisplayDate(value)
  const hasCustomStyles =
    className.includes('bg-') ||
    className.includes('border-') ||
    className.includes('h-') ||
    className.includes('min-h-')

  const triggerClasses = hasCustomStyles
    ? `flex items-center justify-between gap-2 text-left outline-none select-none transition-all duration-150 ${
        isOpen ? 'border-blue-600 ring-2 ring-blue-100' : ''
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${className}`
    : `w-full h-[40px] px-3.5 py-2 text-sm rounded-lg border transition-all duration-150 outline-none select-none flex items-center justify-between gap-2 text-left ${
        error
          ? 'border-rose-400 bg-rose-50/30 text-rose-900 ring-1 ring-rose-200'
          : isOpen
          ? 'border-blue-600 bg-white ring-2 ring-blue-100 text-slate-900 shadow-xs'
          : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400'
      } ${disabled ? 'opacity-50 cursor-not-allowed bg-slate-100' : 'cursor-pointer'} ${className}`

  const popoverContent =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={isMonthMode ? 'Month Picker' : 'Date Picker'}
            style={{
              position: 'fixed',
              top: `${popoverStyle.top}px`,
              left: `${popoverStyle.left}px`,
              width: `${popoverStyle.width}px`,
              zIndex: 99999,
            }}
            className={`bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-900/12 p-3 text-slate-800 select-none ${
              popoverStyle.placement === 'top' ? 'origin-bottom' : 'origin-top'
            }`}
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between gap-1 pb-2.5 mb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'years') {
                    setYearPageStart((y) => y - 12)
                  } else if (isMonthMode || viewMode === 'months') {
                    setViewYear((y) => y - 1)
                  } else {
                    handlePrevMonth()
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                aria-label="Previous"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <div className="flex items-center gap-1">
                {!isMonthMode && (
                  <button
                    type="button"
                    onClick={() => setViewMode((m) => (m === 'months' ? 'days' : 'months'))}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                      viewMode === 'months'
                        ? 'bg-sky-50 text-sky-700'
                        : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {MONTHS[viewMonth]}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setYearPageStart(Math.floor(viewYear / 12) * 12)
                    setViewMode((m) =>
                      m === 'years' ? (isMonthMode ? 'months' : 'days') : 'years'
                    )
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                    viewMode === 'years'
                      ? 'bg-sky-50 text-sky-700'
                      : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {viewYear}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'years') {
                    setYearPageStart((y) => y + 12)
                  } else if (isMonthMode || viewMode === 'months') {
                    setViewYear((y) => y + 1)
                  } else {
                    handleNextMonth()
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                aria-label="Next"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            {/* Body: Days / Months / Years */}
            {!isMonthMode && viewMode === 'days' && (
              <>
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {WEEKDAYS.map((wd) => (
                    <div
                      key={wd}
                      className="h-7 flex items-center justify-center text-[11px] font-bold text-slate-400 uppercase"
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((cell) => {
                    const isSelected = parsedValue?.iso === cell.iso
                    const isToday = today.iso === cell.iso
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={cell.disabled}
                        onClick={() => handleSelectDay(cell)}
                        className={`h-8 w-full flex items-center justify-center rounded-xl text-xs transition cursor-pointer ${
                          cell.disabled
                            ? 'opacity-35 cursor-not-allowed text-slate-400'
                            : isSelected
                            ? 'bg-sky-600 text-white font-bold shadow-xs hover:bg-sky-700'
                            : isToday
                            ? 'bg-sky-50 text-sky-700 font-bold border border-sky-200 hover:bg-sky-100'
                            : cell.inMonth
                            ? 'text-slate-700 font-medium hover:bg-slate-100 hover:text-slate-900'
                            : 'text-slate-300 font-normal hover:bg-slate-50 hover:text-slate-500'
                        }`}
                      >
                        {cell.day}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {viewMode === 'months' && (
              <div className="grid grid-cols-3 gap-1.5 py-2">
                {SHORT_MONTHS.map((label, idx) => {
                  const monthIso = `${viewYear}-${pad2(idx + 1)}`
                  const monthDisabled = isMonthMode && isOutOfRange(monthIso)
                  const isSelectedMonth =
                    isMonthMode &&
                    parsedValue?.year === viewYear &&
                    parsedValue?.monthIndex === idx
                  const isCurrentHighlight = isMonthMode
                    ? today.year === viewYear && today.monthIndex === idx
                    : idx === viewMonth
                  return (
                    <button
                      key={label}
                      type="button"
                      disabled={monthDisabled}
                      onClick={() => {
                        if (isMonthMode) {
                          if (monthDisabled) return
                          emitChange(monthIso)
                          setIsOpen(false)
                        } else {
                          setViewMonth(idx)
                          setViewMode('days')
                        }
                      }}
                      className={`py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        monthDisabled
                          ? 'opacity-35 cursor-not-allowed text-slate-400'
                          : isSelectedMonth
                          ? 'bg-sky-600 text-white font-bold shadow-xs hover:bg-sky-700'
                          : isCurrentHighlight
                          ? 'bg-sky-50 text-sky-700 font-bold border border-sky-200 hover:bg-sky-100'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            )}

            {viewMode === 'years' && (
              <div className="grid grid-cols-3 gap-1.5 py-2">
                {Array.from({ length: 12 }, (_, idx) => yearPageStart + idx).map((yr) => {
                  const isCurrent = yr === viewYear
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setViewYear(yr)
                        setViewMode(isMonthMode ? 'months' : 'days')
                      }}
                      className={`py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        isCurrent
                          ? 'bg-sky-50 text-sky-700 font-bold border border-sky-200'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {yr}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Footer Bar */}
            <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={isOutOfRange(isMonthMode ? today.monthIso : today.iso)}
                onClick={handleSelectToday}
                className="px-3 py-1 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isMonthMode ? 'This month' : 'Today'}
              </button>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <div ref={containerRef} className="relative w-full text-left">
      {/* Hidden input keeps native HTML5 required validation working inside forms */}
      {required && (
        <input
          type="text"
          value={value || ''}
          onChange={() => {}}
          required={required}
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
        />
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={triggerClasses}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className={`truncate ${displayText ? 'text-slate-800' : 'text-slate-400'}`}>
          {displayText || effectivePlaceholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <svg
            className={`w-4 h-4 transition-colors duration-150 ${
              isOpen ? 'text-blue-600' : 'text-slate-400'
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </span>
      </button>

      {popoverContent}
    </div>
  )
})

export default ThemedDatePicker
