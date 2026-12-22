'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';

export default function SettingsPage() {
  const router = useRouter();

  // Back to wherever the user came from; new tab with no history falls back to Overview.
  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push('/dashboard/overview');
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
    </div>
  );
}
