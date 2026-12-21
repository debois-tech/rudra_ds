export function StatCardSkeleton() {
    return (
        <div className="road-panel p-5">
            <div className="flex items-center justify-between mb-3.5">
                <div className="skeleton h-4 w-16 rounded" />
                <div className="skeleton h-9 w-9 rounded-lg" />
            </div>
            <div className="skeleton h-9 w-24 rounded" />
        </div>
    )
}

export function StatCard({ label, value, icon: Icon, accentColor }: {
    label: string;
    value: string | number;
    icon: React.ElementType;
    accentColor: string;
}) {
    return (
        <div className="road-panel p-5">
            <div className="flex items-center justify-between mb-3.5">
                <span className="text-[13px] font-bold text-slate-500 uppercase tracking-wide">
                    {label}
                </span>
                <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${accentColor}`}>
                    <Icon className="h-4.5 w-4.5" />
                </div>
            </div>
            <p className="font-[family-name:var(--font-road-cond)] text-4xl font-extrabold text-slate-900 tabular-nums leading-none">
                {value}
            </p>
        </div>
    )
}
