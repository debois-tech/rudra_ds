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
    // Fixed to the window (top bar + page padding subtracted): the header and list stay put, only the content card scrolls
    <div className="mx-auto flex h-[calc(100dvh-6.5rem)] min-h-[30rem] max-w-7xl flex-col gap-4 md:h-[calc(100dvh-9.3rem)] md:gap-5">
      <div className="shrink-0">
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
      </div>
      {/* two separate cards, close together */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
        <SettingsNav />
        <section className="road-panel min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:px-6 md:py-5">{children}</section>
      </div>
    </div>
  )
}
