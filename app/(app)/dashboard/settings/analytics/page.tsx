import { BarChart3 } from 'lucide-react'
import { SettingsTitle } from '../_components/settings-ui'

// Placeholder until we decide what goes here.
export default function AnalyticsSettings() {
  return (
    <>
      <SettingsTitle>Analytics</SettingsTitle>
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-slate-900 bg-amber-400 text-slate-900"><BarChart3 className="h-6 w-6" /></span>
        <p className="font-bold text-slate-900">Coming soon</p>
        <p className="max-w-xs text-sm text-slate-500">Reports for your school will show up here.</p>
      </div>
    </>
  )
}
