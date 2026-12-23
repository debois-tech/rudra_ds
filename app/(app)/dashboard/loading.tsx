export default function DashboardLoading() {
    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            <div className="road-sign h-[92px] opacity-90" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => (
                    <div key={i} className="road-panel p-5">
                        <div className="skeleton h-4 w-16 rounded mb-4" />
                        <div className="skeleton h-8 w-24 rounded mb-1" />
                        <div className="skeleton h-3 w-20 rounded" />
                    </div>
                ))}
            </div>
        </div>
    )
}
