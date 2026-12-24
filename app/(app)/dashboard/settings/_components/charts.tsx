// Small hand-written charts for Settings. One series each, numbers written on them.

export type Point = { key: string; label: string; title: string; value: number }

const fmt = (n: number) => n.toLocaleString('en-IN')

const TONES = {
    amber: { line: 'text-amber-600', dot: 'bg-amber-600' },
    slate: { line: 'text-slate-700', dot: 'bg-slate-700' },
}

function Card({ title, total, caption, children }: { title: string; total?: number; caption?: string; children: React.ReactNode }) {
    return (
        <div className="mt-3 rounded-xl border-2 border-slate-200 p-4">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">{title}</h3>
            <p className="mt-1 text-sm font-semibold text-slate-500">
                {total !== undefined && <span className="mr-2 font-[family-name:var(--font-road-cond)] text-3xl font-extrabold leading-none tabular-nums text-slate-900">{fmt(total)}</span>}
                {caption}
            </p>
            {children}
        </div>
    )
}

export function LineChart({ title, caption, points, unit, tone = 'amber', everyNth = 1, note, showTotal = true }: {
    title: string
    caption?: string
    points: Point[]
    unit: [string, string]
    tone?: keyof typeof TONES
    everyNth?: number // print every nth axis label
    note?: string
    showTotal?: boolean // off where adding the points up would be wrong (people counted once per month)
}) {
    const n = points.length
    const total = points.reduce((sum, p) => sum + p.value, 0)
    const max = Math.max(1, ...points.map(p => p.value))
    const peak = points.findIndex(p => p.value === max)
    const x = (i: number) => ((i + 0.5) / n) * 100
    const line = points.map((p, i) => `${x(i)},${100 - (p.value / max) * 100}`).join(' ')
    const summary = points.map(p => `${p.title}: ${p.value}`).join(', ')
    return (
        <Card title={title} total={showTotal ? total : undefined} caption={caption}>
            <div className="mt-6 flex gap-2">
                {/* the busiest count, half of it, and zero */}
                <div aria-hidden="true" className="flex h-40 flex-col justify-between text-right text-[11px] font-semibold tabular-nums leading-none text-slate-400">
                    <span>{fmt(max)}</span><span>{max > 1 ? fmt(Math.round(max / 2)) : ''}</span><span>0</span>
                </div>
                <div className="min-w-0 flex-1">
                    <div role="img" aria-label={`${title}. ${summary}`} className={`relative h-40 border-b-2 border-slate-300 ${TONES[tone].line}`}>
                        <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
                        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200" />
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                            {n > 1 && <polygon points={`${x(0)},100 ${line} ${x(n - 1)},100`} fill="currentColor" opacity="0.08" />}
                            <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                        </svg>
                        {points.map((p, i) => {
                            const bottom = `${(p.value / max) * 100}%`
                            // many points (days): a phone only has room for the highest and the latest number
                            const crowded = n > 12 && i !== peak && i !== n - 1
                            return (
                                <div key={p.key} title={`${p.title}: ${fmt(p.value)} ${p.value === 1 ? unit[0] : unit[1]}`} className="absolute inset-y-0" style={{ left: `${x(i) - 50 / n}%`, width: `${100 / n}%` }}>
                                    <span style={{ bottom }} className={`absolute left-1/2 h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-white ${TONES[tone].dot}`} />
                                    {p.value > 0 && (
                                        <span style={{ bottom: `calc(${bottom} + 7px)` }} className={`absolute left-1/2 -translate-x-1/2 text-[11px] font-bold leading-none tabular-nums text-slate-800 ${crowded ? 'hidden sm:block' : ''}`}>{fmt(p.value)}</span>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                    <div aria-hidden="true" className="mt-2 flex text-[11px] font-semibold text-slate-500">
                        {points.map((p, i) => (
                            <span key={p.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">{i % everyNth === 0 ? p.label : ''}</span>
                        ))}
                    </div>
                </div>
            </div>
            {note && <p className="mt-2 text-xs font-medium text-slate-500">{note}</p>}
        </Card>
    )
}

// Longest bar first; anything past the top `limit` is added into one "All other services" row.
export function RankedBars({ title, caption, items, limit = 6 }: { title: string; caption: string; items: { label: string; value: number }[]; limit?: number }) {
    const sorted = [...items].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    const rest = sorted.slice(limit).reduce((sum, i) => sum + i.value, 0)
    const rows = sorted.slice(0, limit)
    if (rest) rows.push({ label: 'All other services', value: rest })
    const max = Math.max(1, ...rows.map(r => r.value))
    return (
        <Card title={title} caption={caption}>
            {rows.length === 0 ? (
                <p className="py-8 text-center text-sm font-medium text-slate-500">No services given {caption} yet.</p>
            ) : (
                <ol className="mt-3 space-y-3">
                    {rows.map(r => (
                        <li key={r.label}>
                            <div className="flex items-baseline justify-between gap-3 text-sm font-bold text-slate-800">
                                <span className="min-w-0 break-words">{r.label}</span>
                                <span className="shrink-0 tabular-nums">{fmt(r.value)}</span>
                            </div>
                            <div className="mt-1 h-3 rounded-r-[4px] bg-slate-100">
                                <div style={{ width: `${(r.value / max) * 100}%` }} className="h-full rounded-r-[4px] bg-amber-400" />
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </Card>
    )
}
