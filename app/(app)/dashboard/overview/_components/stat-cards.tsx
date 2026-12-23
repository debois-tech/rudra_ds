import { Users, Car, Wrench } from 'lucide-react'
import type { DashboardStats } from '@/lib/types'
import { StatCard, StatCardSkeleton } from './stat-card'

// The three totals at the top of Overview and of Settings > Analytics.
export function StatCards({ stats, loading }: { stats: DashboardStats; loading: boolean }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {loading ? (
                <>
                    <StatCardSkeleton /><StatCardSkeleton /><StatCardSkeleton />
                </>
            ) : (
                <>
                    <StatCard label="Customers" value={stats.totalCustomers.toLocaleString('en-IN')} icon={Users} accentColor="bg-amber-400 text-slate-900" />
                    <StatCard label="Vehicles" value={stats.totalVehicles.toLocaleString('en-IN')} icon={Car} accentColor="bg-emerald-600 text-white" />
                    <StatCard label="Services" value={stats.totalServices.toLocaleString('en-IN')} icon={Wrench} accentColor="border-2 border-slate-900 bg-white text-slate-900" />
                </>
            )}
        </div>
    )
}
