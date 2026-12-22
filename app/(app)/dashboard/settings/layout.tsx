'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SettingsNav } from './_components/settings-ui'

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()

  // Back to wherever the user came from; new tab with no history falls back to Overview.
  function goBack() {
    if (window.history.length > 1) router.back()
    else router.push('/dashboard/overview')
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Settings"
        showSubtitle={false}
        back={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Back"
            onClick={goBack}
            className="road-sign-btn h-10 w-10 shrink-0 rounded-full focus-visible:ring-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        }
      />
      {/* two separate cards, close together */}
      <div className="flex flex-col gap-3 md:flex-row md:items-start">
        <SettingsNav />
        <section className="road-panel min-h-[22rem] min-w-0 flex-1 overflow-hidden p-5 md:p-7">{children}</section>
      </div>
    </div>
  )
}
