export default function AppLoading() {
    return (
        <div className="flex items-center justify-center min-h-[60vh]" role="status">
            <div className="flex flex-col items-center gap-3">
                <div aria-hidden="true" className="w-44 overflow-hidden rounded-md">
                    <div className="rail-x h-1.5" />
                    <div className="lane-x road-loader h-8" />
                    <div className="rail-x h-1.5" />
                </div>
                <p className="text-sm font-semibold text-slate-500">Loading...</p>
            </div>
        </div>
    )
}
