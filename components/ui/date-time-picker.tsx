'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { addDays, addMonths, format, getDay, getYear, isSameDay, parse, setMonth as setDateMonth, setYear as setDateYear, startOfMonth } from 'date-fns'
import { autoFormatDateInput, formatManualDate, parseManualDate } from '@/lib/date-format'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import { cn } from '@/lib/utils'

type Mode = 'date' | 'time'
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

type Props = {
  value?: string
  onChange: (value: string) => void
  mode?: Mode
  required?: boolean
  className?: string
  minDate?: string
  invalid?: boolean
}

export function DateTimePicker({ value = '', onChange, mode = 'date', required, className, minDate, invalid }: Props) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'days' | 'months' | 'years'>('days')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const dateFieldRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const currentYearRef = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0 })
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)
  const [month, setMonth] = useState(() => value && mode === 'date' ? startOfMonth(parse(value, 'yyyy-MM-dd', new Date())) : startOfMonth(new Date()))
  const selected = value && mode === 'date' ? parse(value, 'yyyy-MM-dd', new Date()) : new Date()
  const days = Array.from({ length: 42 }, (_, index) => addDays(startOfMonth(month), index - getDay(startOfMonth(month))))
  const currentYear = new Date().getFullYear()
  const yearRangeStart = 1950
  const yearRangeEnd = currentYear + 10
  const years = Array.from({ length: yearRangeEnd - yearRangeStart + 1 }, (_, index) => yearRangeStart + index)
  const hours = Array.from({ length: 24 }, (_, index) => index)
  const minutes = Array.from({ length: 60 }, (_, index) => index)

  const label = mode === 'time'
    ? value ? format(parse(value, 'HH:mm', new Date()), 'h:mm a') : 'Select time'
    : value ? format(selected, 'dd MMM yyyy') : 'Select date'

  const [manualText, setManualText] = useState(() => value && mode === 'date' ? formatManualDate(selected) : '')

  // Re-sync typed text when `value` changes from outside (calendar pick, or
  // a parent prefilling the field) — adjusted during render, React's own
  // recommended pattern for "reset state when a prop changes" without an
  // effect (bails out before committing the stale render).
  const [lastSyncedValue, setLastSyncedValue] = useState(value)
  if (mode === 'date' && value !== lastSyncedValue) {
    setLastSyncedValue(value)
    setManualText(value ? formatManualDate(parse(value, 'yyyy-MM-dd', new Date())) : '')
  }

  function commitManualText() {
    const text = manualText.trim()
    if (!text) { onChange(''); return }
    const parsed = parseManualDate(text)
    const formatted = parsed ? format(parsed, 'yyyy-MM-dd') : ''
    if (parsed && !(minDate && formatted < minDate)) {
      onChange(formatted)
      setMonth(startOfMonth(parsed))
    } else {
      setManualText(value ? formatManualDate(parse(value, 'yyyy-MM-dd', new Date())) : '')
    }
  }

  useEffect(() => {
    const anchor = mode === 'date' ? dateFieldRef.current : buttonRef.current
    if (!open || !anchor) return
    setPortalTarget((anchor.closest('[data-slot="sheet-content"]') as HTMLElement | null) || document.body)
    const updatePosition = () => {
      const rect = anchor.getBoundingClientRect()
      const calendarWidth = 280
      let left = rect.left
      if (left + calendarWidth > window.innerWidth - 16) {
        left = Math.max(16, window.innerWidth - calendarWidth - 16)
      }
      setPosition({ left, top: rect.bottom + 6, width: rect.width })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, mode])

  useEffect(() => {
    if (view === 'years') {
      currentYearRef.current?.scrollIntoView({ block: 'center' })
      currentYearRef.current?.focus({ preventScroll: true })
    }
  }, [view])

  useEffect(() => {
    if (!open) return
    const closeOnOutside = (event: Event) => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('focusin', closeOnOutside)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('focusin', closeOnOutside)
    }
  }, [open])

  if (mode === 'time') {
    const currentTime = value ? parse(value, 'HH:mm', new Date()) : new Date()
    const selectedHour = value ? currentTime.getHours() : 0
    const selectedMinute = value ? currentTime.getMinutes() : 0
    const chooseTime = (hour: number, minute: number) => onChange(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)
    return <div ref={rootRef} className="relative min-w-0"><button ref={buttonRef} type="button" aria-label="Select time" aria-expanded={open} onClick={() => setOpen(!open)} className={cn('flex h-11 w-full min-w-0 items-center justify-between rounded-[10px] border border-input bg-white px-3.5 text-left text-sm text-slate-700 shadow-xs outline-none transition hover:border-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/40', !value && 'text-slate-400', className)}><span>{value ? format(currentTime, 'HH:mm') : 'Select time'}</span><Clock3 className="h-4 w-4 text-slate-400 shrink-0" /></button>{open && portalTarget && createPortal(<div ref={panelRef} style={{ position: 'fixed', left: position.left, top: position.top, width: position.width }} className="z-[100] flex gap-3 rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xl shadow-slate-900/10"><div className="min-w-0 flex-1"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Hour</p><div className="max-h-[220px] overflow-y-auto pr-1">{hours.map(hour => <button autoFocus={hour === selectedHour} type="button" key={hour} onClick={() => chooseTime(hour, selectedMinute)} className={cn('mb-1 block w-full rounded-lg px-3 py-2 text-center text-xs text-slate-700 hover:bg-amber-50', hour === selectedHour && 'bg-amber-400 font-semibold text-slate-900')}>{String(hour).padStart(2, '0')}</button>)}</div></div><div className="min-w-0 flex-1"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Minute</p><div className="max-h-[220px] overflow-y-auto pr-1">{minutes.map(minute => <button type="button" key={minute} onClick={() => chooseTime(selectedHour, minute)} className={cn('mb-1 block w-full rounded-lg px-3 py-2 text-center text-xs text-slate-700 hover:bg-amber-50', minute === selectedMinute && 'bg-amber-400 font-semibold text-slate-900')}>{String(minute).padStart(2, '0')}</button>)}</div></div></div>, portalTarget)}</div>
  }

  return (
    <div ref={rootRef} className="relative min-w-0 w-full">
      <div ref={dateFieldRef} className={cn('flex h-11 w-full min-w-0 items-center overflow-hidden rounded-[10px] border border-input bg-white shadow-xs transition hover:border-slate-900 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/40', className, invalid && 'border-red-500 hover:border-red-500 focus-within:border-red-500 focus-within:ring-red-100')} aria-invalid={invalid || undefined}>
        <input
          type="text"
          inputMode="numeric"
          placeholder="dd/mm/yyyy"
          aria-label={label}
          required={required}
          value={manualText}
          onChange={e => setManualText(autoFormatDateInput(e.target.value))}
          maxLength={10}
          onBlur={commitManualText}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); commitManualText(); (e.target as HTMLInputElement).blur() }
            if (e.key === 'Escape') { setManualText(value ? formatManualDate(parse(value, 'yyyy-MM-dd', new Date())) : ''); (e.target as HTMLInputElement).blur() }
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 sm:px-3 text-xs sm:text-sm text-slate-700 outline-none placeholder:text-slate-400"
        />
        <button
          type="button"
          aria-label="Open calendar"
          aria-expanded={open}
          onClick={() => { setOpen(!open); setView('days') }}
          className="flex h-full shrink-0 items-center px-2 sm:px-2.5 text-slate-400 transition hover:text-emerald-600 cursor-pointer"
        >
          <CalendarDays className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>
      </div>
      {open && mode === 'date' && (
        portalTarget && createPortal(<div ref={panelRef} style={{ position: 'fixed', left: position.left, top: position.top }} className="z-[100] w-[280px] rounded-2xl border-2 border-slate-300 bg-white p-3 shadow-xl shadow-slate-900/10">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button>
            <div className="flex items-center gap-1"><button type="button" onClick={() => setView(view === 'months' ? 'days' : 'months')} className="rounded-lg bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 hover:bg-amber-50">{monthNames[month.getMonth()]}</button><button type="button" onClick={() => setView(view === 'years' ? 'days' : 'years')} className="rounded-lg bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 hover:bg-amber-50">{getYear(month)}</button></div>
            <button type="button" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="road-thead mb-1 grid grid-cols-7 rounded-md text-center text-[10px] font-semibold uppercase">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => <span key={day} className="py-1">{day}</span>)}</div>
          {view === 'days' && <div className="grid grid-cols-7 gap-1">
            {days.map(day => {
              const formattedDay = format(day, 'yyyy-MM-dd')
              const isBeforeMin = minDate ? formattedDay < minDate : false
              if (isBeforeMin) {
                return (
                  <span
                    key={day.toISOString()}
                    className="h-8 flex items-center justify-center text-xs text-slate-200 cursor-not-allowed select-none"
                  >
                    {day.getDate()}
                  </span>
                )
              }
              return (
                <button
                  type="button"
                  key={day.toISOString()}
                  onClick={() => { onChange(formattedDay); setOpen(false) }}
                  className={cn(
                    'h-8 rounded-lg text-xs transition hover:bg-amber-50',
                    day.getMonth() !== month.getMonth() && 'text-slate-400',
                    value && isSameDay(day, selected) && day.getMonth() === month.getMonth() && 'bg-amber-400 font-semibold text-slate-900 hover:bg-amber-400'
                  )}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>}
          {view === 'months' && <div className="grid grid-cols-3 gap-2">{monthNames.map((name, index) => <button type="button" key={name} onClick={() => { setMonth(setDateMonth(month, index)); setView('days') }} className={cn('rounded-lg px-2 py-2 text-xs text-slate-700 hover:bg-amber-50', index === month.getMonth() && 'bg-amber-400 font-semibold text-slate-900')}>{name.slice(0, 3)}</button>)}</div>}
          {view === 'years' && <div className="flex max-h-[232px] flex-col gap-1 overflow-y-auto pr-1">{years.map(year => <button ref={year === currentYear ? currentYearRef : undefined} type="button" key={year} onClick={() => { setMonth(setDateYear(month, year)); setView('months') }} className={cn('rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-amber-50', year === getYear(month) && 'bg-amber-400 font-semibold text-slate-900')}>{year}</button>)}</div>}
        </div>, portalTarget)
      )}
    </div>
  )
}
