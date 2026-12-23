import { effectiveStatus } from '@/lib/utils';

export function StatusBadge({ status: stored, expiryDate }: { status: string; expiryDate?: string | null }) {
    const status = effectiveStatus(stored, expiryDate);
    const styles: Record<string, string> = {
        active: 'bg-emerald-50 text-emerald-700 border-emerald-600',
        completed: 'bg-slate-50 text-slate-600 border-slate-300',
        cancelled: 'bg-white text-red-700 border-red-200',
        expired: 'bg-red-50 text-red-700 border-red-600',
    }

    return (
        <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-md text-xs font-bold border ${styles[status] || styles.active}`}>
            {status}
        </span>
    )
}

export function UrgencyBadge({ days }: { days: number }) {
    if (days < 0) {
        return (
            <span className="inline-flex items-center whitespace-nowrap rounded-md border-2 border-red-700 bg-red-600 px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                {Math.abs(days)}d overdue
            </span>
        );
    }
    return (
        <span className={`inline-flex items-center whitespace-nowrap rounded-md border-2 bg-white px-2 py-0.5 text-xs font-bold tabular-nums ${days < 7 ? 'border-red-600 text-red-700' : 'border-slate-900 text-slate-900'}`}>
            {days}d left
        </span>
    );
}
