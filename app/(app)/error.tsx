'use client'

import { useEffect } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default function AppError({
    error,
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    useEffect(() => {
        console.error('[App Error]', error)
    }, [error])

    return (
        <div className="min-h-[60vh] flex items-center justify-center p-8">
            <div className="road-panel text-center max-w-md p-8">
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-50 flex items-center justify-center">
                    <AlertTriangle className="h-7 w-7 text-red-500" />
                </div>
                <h2 className="text-3xl font-extrabold text-slate-900 mb-2">Something went wrong</h2>
                <p className="text-[14px] text-slate-500 mb-6">
                    {error.message || 'An unexpected error occurred. Please try again.'}
                </p>
                <button
                    onClick={reset}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border-2 border-[#181b1f] bg-amber-400 hover:-translate-y-0.5 text-[#181b1f] text-[13px] font-bold transition-transform cursor-pointer"
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try again
                </button>
            </div>
        </div>
    )
}
