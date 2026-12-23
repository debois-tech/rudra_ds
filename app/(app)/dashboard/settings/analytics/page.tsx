'use client'

import { useEffect, useRef, useState } from 'react'
import { addMonths, format, getDaysInMonth, startOfMonth, subMonths } from 'date-fns'
import { analyticsApi, dashboardApi } from '@/lib/api'
import { isoDay } from '@/lib/utils'
import type { DashboardStats } from '@/lib/types'
import { StatCards } from '../../overview/_components/stat-cards'
import { SettingsTitle } from '../_components/settings-ui'

type Range = 'month' | '6m' | '1y' | 'all'
const RANGES: { id: Range; label: string; period: string }[] = [
  { id: 'month', label: 'This month', period: 'this month' },
  { id: '6m', label: '6 months', period: 'in the last 6 months' },
  { id: '1y', label: '1 year', period: 'in the last year' },
  { id: 'all', label: 'All time', period: 'in total' },
]
type Bar = { key: string; label: string; title: string; count: number }

// Oldest day to read, so the page never fetches more than the chart shows.
function sinceFor(range: Range, now: Date): string | undefined {
  if (range === 'month') return isoDay(startOfMonth(now))
  if (range === '6m') return isoDay(subMonths(startOfMonth(now), 5))
  if (range === '1y') return isoDay(subMonths(startOfMonth(now), 11))
  return undefined
}

// One bar per day (this month) or per month (6 months, 1 year). All time is at most 6 bars:
// months are split evenly, and when they don't divide by 6 the oldest bars take one extra month.
function buildBars(range: Range, dates: string[], now: Date): Bar[] {
  const bars: Bar[] = []
  const at = new Map<string, Bar>() // day or month key -> the bar it counts toward
  if (range === 'month') {
    const first = startOfMonth(now)
    for (let i = 0; i < getDaysInMonth(now); i++) {
      const d = new Date(first.getFullYear(), first.getMonth(), i + 1)
      const bar = { key: isoDay(d), label: String(i + 1), title: format(d, 'd MMM'), count: 0 }
      bars.push(bar); at.set(bar.key, bar)
    }
  } else {
    const first = dates.reduce((a, d) => (d < a ? d : a), '9999-99').slice(0, 7)
    const sixAgo = subMonths(startOfMonth(now), 5)
    // all time: from the first service, but never fewer than 6 months so the chart is not a single bar
    const start = range === '6m' ? sixAgo : range === '1y' ? subMonths(startOfMonth(now), 11) : first < format(sixAgo, 'yyyy-MM') ? new Date(first + '-01T00:00:00') : sixAgo
    const months = Math.max(1, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + 1)
    const groups = range === 'all' ? Math.min(6, months) : months
    const base = Math.floor(months / groups), extra = months % groups
    for (let g = 0, m = 0; g < groups; g++) {
      const size = base + (g < extra ? 1 : 0)
      const from = addMonths(start, m), to = addMonths(start, m + size - 1)
      const bar = { key: format(from, 'yyyy-MM'), label: size > 1 ? `${format(from, 'MMM')}–${format(to, 'MMM')}` : format(from, 'MMM'), title: size > 1 ? `${format(from, 'MMM')} – ${format(to, 'MMM')}` : format(from, 'MMMM'), count: 0 }
      bars.push(bar)
      for (let i = 0; i < size; i++) at.set(format(addMonths(start, m + i), 'yyyy-MM'), bar)
      m += size
    }
  }
  const len = range === 'month' ? 10 : 7
  for (const d of dates) { const b = at.get(d.slice(0, len)); if (b) b.count++ }
  return bars
}

export default function AnalyticsSettings() {
  const [stats, setStats] = useState<DashboardStats>({ totalCustomers: 0, totalVehicles: 0, totalServices: 0, totalRevenue: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [range, setRange] = useState<Range>('month')
  const [dates, setDates] = useState<string[] | 'loading' | 'error'>('loading')
  const cache = useRef(new Map<Range, string[]>())

  useEffect(() => {
    dashboardApi.getAllStats()
      .then(s => setStats(s.stats))
      .catch(e => console.error('Analytics stats error:', e))
      .finally(() => setStatsLoading(false))
  }, [])

  useEffect(() => {
    const hit = cache.current.get(range)
    if (hit) { setDates(hit); return }
    let cancelled = false
    setDates('loading')
    analyticsApi.serviceDates(sinceFor(range, new Date()))
      .then(rows => { cache.current.set(range, rows); if (!cancelled) setDates(rows) })
      .catch(e => { console.error('Analytics chart error:', e); if (!cancelled) setDates('error') })
    return () => { cancelled = true }
  }, [range])

  const now = new Date()
  const bars = Array.isArray(dates) ? buildBars(range, dates, now) : []
  const total = bars.reduce((n, b) => n + b.count, 0)
  const max = Math.max(1, ...bars.map(b => b.count))
  const period = RANGES.find(r => r.id === range)!.period
  const pct = (b: Bar) => Math.max(3, (b.count / max) * 100)
  const showValues = bars.length <= 12
  const everyNth = range === 'month' ? 5 : 1 // day labels: 1, 6, 11 ...

  return (
    <>
      <SettingsTitle>Analytics</SettingsTitle>
      <StatCards stats={stats} loading={statsLoading} />

      <div className="mt-4 rounded-xl border-2 border-slate-200 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">Services given</h3>
            <p className="mt-1 font-[family-name:var(--font-road-cond)] text-3xl font-extrabold leading-none tabular-nums text-slate-900">
              {Array.isArray(dates) ? total.toLocaleString('en-IN') : '–'}
              <span className="ml-2 font-[family-name:var(--font-road)] text-sm font-semibold text-slate-500">{period}</span>
            </p>
          </div>
          <div role="group" aria-label="Time range" className="flex flex-wrap gap-1.5">
            {RANGES.map(r => (
              <button
                key={r.id}
                type="button"
                aria-pressed={range === r.id}
                onClick={() => setRange(r.id)}
                className={`rounded-[10px] border-2 px-3 py-1.5 text-xs font-bold transition-colors ${range === r.id ? 'border-slate-900 bg-amber-400 text-slate-900' : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {dates === 'loading' ? (
          <div aria-hidden="true" className="skeleton mt-4 h-56 rounded-lg" />
        ) : dates === 'error' ? (
          <p role="alert" className="py-16 text-center text-sm font-medium text-slate-500">Could not load the chart. Refresh to try again.</p>
        ) : (
          <div className="mt-4 flex gap-2">
            {/* the busiest count, half of it, and zero */}
            <div aria-hidden="true" className="flex h-48 flex-col justify-between text-right text-[11px] font-semibold tabular-nums leading-none text-slate-400">
              <span>{max}</span><span>{max > 1 ? Math.round(max / 2) : ''}</span><span>0</span>
            </div>
            <div className="min-w-0 flex-1">
              <div role="img" aria-label={`${total} services ${period}`} className="relative flex h-48 items-end gap-[3px] border-b-2 border-slate-300 sm:gap-1">
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200" />
                {bars.map(b => (
                  <div key={b.key} title={`${b.title}: ${b.count} ${b.count === 1 ? 'service' : 'services'}`} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                    {showValues && b.count > 0 && <span style={{ bottom: `calc(${pct(b)}% + 2px)` }} className="absolute inset-x-0 text-center text-[11px] font-bold tabular-nums text-slate-700">{b.count}</span>}
                    <div
                      style={{ height: b.count ? `${pct(b)}%` : '2px' }}
                      className={`w-full rounded-t-[4px] transition-[height] duration-500 ease-out motion-reduce:transition-none ${b.count ? 'bg-amber-400 group-hover:bg-amber-500' : 'bg-slate-200'}`}
                    />
                  </div>
                ))}
              </div>
              <div aria-hidden="true" className="mt-1.5 flex gap-[3px] text-[11px] font-semibold text-slate-500 sm:gap-1">
                {bars.map((b, i) => (
                  <span key={b.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">{i % everyNth === 0 ? b.label : ''}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
