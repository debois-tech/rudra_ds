'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { User, Building2, BarChart3, MessageSquare } from 'lucide-react'
import { getCurrentOrganization, getCurrentProfile } from '@/lib/auth'
import type { Profile } from '@/lib/types'

const items = [
    { href: '/dashboard/settings/profile', label: 'Profile', icon: User },
    { href: '/dashboard/settings/branches', label: 'Branches', icon: Building2 },
    { href: '/dashboard/settings/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/dashboard/settings/messages', label: 'Messages', icon: MessageSquare },
]

// Left list. Its own card, a few pixels from the content card.
export function SettingsNav() {
    const pathname = usePathname()
    return (
        <nav aria-label="Settings" className="road-panel p-2 md:w-56 shrink-0 md:self-start">
            <ul className="grid grid-cols-4 gap-1.5 md:flex md:flex-col">
                {items.map(({ href, label, icon: Icon }) => {
                    const active = pathname === href
                    return (
                        <li key={href}>
                            {/* replace: switching items should not fill the history, so Back still leaves Settings */}
                            <Link
                                href={href}
                                replace
                                aria-current={active ? 'page' : undefined}
                                className={`flex flex-col items-center gap-1 rounded-[10px] border-2 px-1 py-2 text-xs font-bold transition-colors md:flex-row md:gap-3 md:px-3 md:py-2 md:text-sm ${active ? 'border-slate-900 bg-amber-400 text-slate-900' : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
                            >
                                <Icon className="h-4 w-4 shrink-0" />
                                {label}
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}

export function SettingsTitle({ children }: { children: React.ReactNode }) {
    return <h2 className="mb-3 text-2xl font-extrabold text-slate-900">{children}</h2>
}

// A labelled value in a small tile. `wide` spans the whole row (long values such as an address).
export function SettingRow({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
    return (
        <div className={`rounded-xl border-2 border-slate-100 bg-slate-50 px-4 py-3 ${wide ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-1 min-w-0 break-words text-base font-semibold text-slate-900">{children}</div>
        </div>
    )
}

// A titled block of tiles; fills the card width instead of leaving the right side empty.
export function SettingGroup({ title, children }: { title?: string; children: React.ReactNode }) {
    return (
        <section className="mt-4 first:mt-0">
            {title && <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">{title}</h3>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
        </section>
    )
}

export function SettingsSkeleton({ rows = 4 }: { rows?: number }) {
    return (
        <div aria-hidden="true" className="grid animate-pulse gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="h-[4.25rem] rounded-xl bg-slate-100" />
            ))}
        </div>
    )
}

export type SchoolInfo = { name: string; phone: string | null; email: string | null; address: string | null }

// The signed-in user and their school, read once per page.
export function useAccount() {
    const [state, setState] = useState<{ profile: Profile; org: SchoolInfo | null } | 'loading' | 'error'>('loading')
    useEffect(() => {
        let cancelled = false
        Promise.all([getCurrentProfile(), getCurrentOrganization()])
            .then(([profile, org]) => { if (!cancelled) setState(profile ? { profile, org } : 'error') })
            .catch(() => { if (!cancelled) setState('error') })
        return () => { cancelled = true }
    }, [])
    return state
}

export function LoadFailed() {
    return <p className="py-8 text-center text-sm font-medium text-slate-500">Could not load this page. Refresh to try again.</p>
}
