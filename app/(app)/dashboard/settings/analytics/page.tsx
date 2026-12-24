'use client'

import { useEffect, useRef, useState } from 'react'
import { addMonths, format, startOfMonth, subMonths } from 'date-fns'
import { analyticsApi, dashboardApi } from '@/lib/api'
import { isoDay } from '@/lib/utils'
import type { DashboardStats } from '@/lib/types'
import { StatCards } from '../../overview/_components/stat-cards'
import { LineChart, RankedBars } from '../_components/charts'
import { SettingsTitle } from '../_components/settings-ui'

type Range = 'month' | '6m' | '1y' | 'all'
const RANGES: { id: Range; label: string; period: string }[] = [
  { id: 'month', label: 'This month', period: 'this month' },
  { id: '6m', label: '6 months', period: 'in the last 6 months' },
  { id: '1y', label: '1 year', period: 'in the last year' },
  { id: 'all', label: 'All time', period: 'in total' },
]
type Bar = { key: string; label: string; title: string; value: number }
type Data = { services: { date: string; name: string }[]; customers: string[] }

// Oldest day to read, so the page never fetches more than the chart shows.
function sinceFor(range: Range, now: Date): string | undefined {
  if (range === 'month') return isoDay(startOfMonth(now))
  if (range === '6m') return isoDay(subMonths(startOfMonth(now), 5))
  if (range === '1y') return isoDay(subMonths(startOfMonth(now), 11))
  return undefined
}

// One point per day (this month, up to today) or per month (6 months, 1 year). All time is at most 6
// points: months are split evenly, and when they don't divide by 6 the oldest take one extra month.
// `earliest` (YYYY-MM-DD) sets where All time starts, so both charts share one axis.
function buildBars(range: Range, dates: string[], earliest: string, now: Date): Bar[] {
  const bars: Bar[] = []
  const at = new Map<string, Bar>() // day or month key -> the bar it counts toward
  if (range === 'month') {
    const first = startOfMonth(now)
    for (let i = 0; i < now.getDate(); i++) { // no future days: a line falling to 0 reads as a drop
      const d = new Date(first.getFullYear(), first.getMonth(), i + 1)
      const bar = { key: isoDay(d), label: String(i + 1), title: format(d, 'd MMM'), value: 0 }
      bars.push(bar); at.set(bar.key, bar)
    }
  } else {
    const first = earliest.slice(0, 7)
    const sixAgo = subMonths(startOfMonth(now), 5)
    // all time: from the first record, but never fewer than 6 months so the chart is not a single point
    const start = range === '6m' ? sixAgo : range === '1y' ? subMonths(startOfMonth(now), 11) : first < format(sixAgo, 'yyyy-MM') ? new Date(first + '-01T00:00:00') : sixAgo
    const months = Math.max(1, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + 1)
    const groups = range === 'all' ? Math.min(6, months) : months
    const base = Math.floor(months / groups), extra = months % groups
    for (let g = 0, m = 0; g < groups; g++) {
      const size = base + (g < extra ? 1 : 0)
      const from = addMonths(start, m), to = addMonths(start, m + size - 1)
      const bar = { key: format(from, 'yyyy-MM'), label: size > 1 ? `${format(from, 'MMM')}–${format(to, 'MMM')}` : format(from, 'MMM'), title: size > 1 ? `${format(from, 'MMM')} – ${format(to, 'MMM')}` : format(from, 'MMMM'), value: 0 }
      bars.push(bar)
      for (let i = 0; i < size; i++) at.set(format(addMonths(start, m + i), 'yyyy-MM'), bar)
      m += size
    }
  }
  const len = range === 'month' ? 10 : 7
  for (const d of dates) { const b = at.get(d.slice(0, len)); if (b) b.value++ }
  return bars
}

export default function AnalyticsSettings() {
  const [stats, setStats] = useState<DashboardStats>({ totalCustomers: 0, totalVehicles: 0, totalServices: 0, totalRevenue: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [range, setRange] = useState<Range>('month')
  const [data, setData] = useState<Data | 'loading' | 'error'>('loading')
  const cache = useRef(new Map<Range, Data>())

  useEffect(() => {
    dashboardApi.getAllStats()
      .then(s => setStats(s.stats))
      .catch(e => console.error('Analytics stats error:', e))
      .finally(() => setStatsLoading(false))
  }, [])

  useEffect(() => {
    const hit = cache.current.get(range)
    if (hit) { setData(hit); return }
    let cancelled = false
    setData('loading')
    const since = sinceFor(range, new Date())
    Promise.all([analyticsApi.services(since), analyticsApi.customerDates(since)])
      .then(([services, customers]) => { const next = { services, customers }; cache.current.set(range, next); if (!cancelled) setData(next) })
      .catch(e => { console.error('Analytics chart error:', e); if (!cancelled) setData('error') })
    return () => { cancelled = true }
  }, [range])

  const period = RANGES.find(r => r.id === range)!.period

  let charts
  if (data === 'loading') {
    charts = <div aria-hidden="true" className="skeleton mt-3 h-72 rounded-xl" />
  } else if (data === 'error') {
    charts = <p role="alert" className="py-16 text-center text-sm font-medium text-slate-500">Could not load the charts. Refresh to try again.</p>
  } else {
    const now = new Date()
    const serviceDays = data.services.map(s => s.date)
    const earliest = [...serviceDays, ...data.customers].reduce((a, d) => (d < a ? d : a), '9999-99-99')
    const everyNth = range === 'month' ? 5 : 1 // day labels: 1, 6, 11 ...
    const note = range === 'month' ? undefined : `${format(now, 'MMMM')} is not over yet.`
    const byName = new Map<string, number>()
    for (const s of data.services) byName.set(s.name, (byName.get(s.name) || 0) + 1)
    charts = (
      <>
        <LineChart title="Services given" caption={period} points={buildBars(range, serviceDays, earliest, now)} unit={['service', 'services']} everyNth={everyNth} note={note} />
        <LineChart title="New customers" caption={`joined ${period}`} points={buildBars(range, data.customers, earliest, now)} unit={['new customer', 'new customers']} everyNth={everyNth} note={note} tone="slate" />
        <RankedBars title="Most given services" caption={period} items={[...byName].map(([label, value]) => ({ label, value }))} />
      </>
    )
  }

  return (
    <>
      <SettingsTitle>Analytics</SettingsTitle>
      <StatCards stats={stats} loading={statsLoading} />

      {/* one range for all the charts below */}
      <div role="group" aria-label="Time range" className="mt-4 flex flex-wrap gap-1.5">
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
      {charts}
    </>
  )
}
