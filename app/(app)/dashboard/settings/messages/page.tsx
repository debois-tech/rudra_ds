'use client'

import { useEffect, useState } from 'react'
import { reminderApi } from '@/lib/api'
import { SettingGroup, SettingRow, SettingsSkeleton, SettingsTitle } from '../_components/settings-ui'

// How many people the WhatsApp expiry reminders have reached so far.
export default function MessagesSettings() {
  const [stats, setStats] = useState<{ people: number; messages: number } | 'loading' | 'unavailable'>('loading')
  useEffect(() => {
    let cancelled = false
    reminderApi.getStats().then(s => { if (!cancelled) setStats(s) }).catch(() => { if (!cancelled) setStats('unavailable') })
    return () => { cancelled = true }
  }, [])
  return (
    <>
      <SettingsTitle>Messages</SettingsTitle>
      {stats === 'loading' ? <SettingsSkeleton rows={2} /> : stats === 'unavailable' ? (
        <p className="py-10 text-center text-sm font-medium text-slate-500">Message totals are not available yet.</p>
      ) : (
        <SettingGroup>
          <SettingRow label="People messaged on WhatsApp">{stats.people.toLocaleString('en-IN')}</SettingRow>
          <SettingRow label="Messages sent">{stats.messages.toLocaleString('en-IN')}</SettingRow>
        </SettingGroup>
      )}
    </>
  )
}
