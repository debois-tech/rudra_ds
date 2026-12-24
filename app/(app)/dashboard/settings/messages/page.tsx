'use client'

import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { reminderApi, type MonthlyMessages } from '@/lib/api'
import { LineChart } from '../_components/charts'
import { SettingRow, SettingsSkeleton, SettingsTitle } from '../_components/settings-ui'

type Stats = { people: number; messages: number; monthly: MonthlyMessages[] }

const note = (text: string) => <p className="py-10 text-center text-sm font-medium text-slate-500">{text}</p>
const big = 'font-[family-name:var(--font-road-cond)] text-4xl font-extrabold leading-none tabular-nums'

// The last 12 months, minus the empty ones before the first message (keeping at least 6).
function chartMonths(monthly: MonthlyMessages[]) {
  const first = monthly.findIndex(m => m.messages > 0)
  return first < 0 ? [] : monthly.slice(Math.max(0, Math.min(first, monthly.length - 6)))
}

// How many WhatsApp expiry reminders have gone out, and to how many people.
export default function MessagesSettings() {
  const [stats, setStats] = useState<Stats | 'loading' | 'unavailable'>('loading')
  useEffect(() => {
    let cancelled = false
    reminderApi.getStats().then(s => { if (!cancelled) setStats(s) }).catch(() => { if (!cancelled) setStats('unavailable') })
    return () => { cancelled = true }
  }, [])

  let body
  if (stats === 'loading') body = <SettingsSkeleton rows={2} />
  else if (stats === 'unavailable') body = note('Message totals are not available yet.')
  else {
    const months = chartMonths(stats.monthly)
    const points = (key: 'messages' | 'people') => months.map(m => {
      const d = new Date(m.month + '-01T00:00:00')
      return { key: m.month, label: format(d, 'MMM'), title: format(d, 'MMMM yyyy'), value: m[key] }
    })
    const going = `${format(new Date(), 'MMMM')} is not over yet.`
    body = (
      <>
        <div className="grid gap-3 sm:grid-cols-2">
          <SettingRow label="Messages sent on WhatsApp"><span className={big}>{stats.messages.toLocaleString('en-IN')}</span></SettingRow>
          <SettingRow label="People reached"><span className={big}>{stats.people.toLocaleString('en-IN')}</span></SettingRow>
        </div>
        {stats.messages === 0 ? note('No reminders have been sent yet. Charts will appear here after the first one goes out.')
          : months.length === 0 ? note(stats.monthly.length ? 'No reminders sent in the last 12 months.' : 'Monthly charts are not available yet.')
            : (
              <>
                <LineChart title="Messages sent each month" caption={`in the last ${months.length} months`} points={points('messages')} unit={['message', 'messages']} note={going} />
                <LineChart title="Customers reached each month" caption="different people messaged" points={points('people')} unit={['person', 'people']} note={going} tone="slate" showTotal={false} />
              </>
            )}
      </>
    )
  }

  return (
    <>
      <SettingsTitle>Messages</SettingsTitle>
      {body}
    </>
  )
}
