'use client'

import { useState, useRef, useEffect, createContext } from 'react'
import Link from "next/link"
import { useRouter, usePathname } from 'next/navigation'
import { Users, ClipboardList, BarChart3, Menu, LogOut, X, ChevronDown, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { signOut, setOrgId } from '@/lib/auth'
import Image from 'next/image'
import { Barlow, Barlow_Semi_Condensed } from 'next/font/google'

// Same fonts as the landing page. Exposed as variables on :root so portals get them too.
const barlow = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
const condensed = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['600', '700', '800'] })
const fontVars = `:root{--font-road:${barlow.style.fontFamily};--font-road-cond:${condensed.style.fontFamily}}`

export const DashboardOrgContext = createContext('')
export const OrgIdContext = createContext<string | null>(null)

interface AppProfile {
    id: string
    org_id: string | null
    role: 'super_admin' | 'user'
    full_name: string | null
    email: string | null
    avatar_url: string | null
    is_active: boolean
}

interface AppShellProps {
    profile: AppProfile
    orgName: string
    children: React.ReactNode
}

const servicesNav = [
    { href: "/dashboard/overview", label: "Overview", icon: BarChart3 },
    { href: "/dashboard/customers", label: "Customers", icon: Users },
    { href: "/dashboard/services/overview", label: "Services", icon: ClipboardList },
]

export function AppShell({ profile, orgName, children }: AppShellProps) {
    const router = useRouter()
    const pathname = usePathname()
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [userMenuOpen, setUserMenuOpen] = useState(false)
    const userMenuRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setUserMenuOpen(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    // Set during render, not in an effect: child pages' effects run before this
    // component's, so an effect here would let their first queries miss the
    // cache and fetch the profile again. Idempotent, so safe on every render.
    if (profile.org_id) setOrgId(profile.org_id)

    const handleSignOut = async () => {
        await signOut()
        router.replace('/login')
    }

    const initials = profile.full_name?.charAt(0)?.toUpperCase() || profile.email?.charAt(0)?.toUpperCase() || 'U'

    const isServicesRoute = pathname.startsWith('/dashboard')
    const isModuleSelector = pathname === '/dashboard'

    const activeSubNav = isServicesRoute ? servicesNav : []

    return (
        <div data-road className="roadside min-h-screen flex flex-col">
            <style dangerouslySetInnerHTML={{ __html: fontVars }} />

            {/* ── Desktop Top Nav ── */}
            <header className="hidden md:block sticky top-0 z-50 bg-white shadow-[0_4px_20px_rgba(24,27,31,0.1)]">
                <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 max-w-[1440px] mx-auto">
                    <Link href="/dashboard" className="relative h-10 w-[150px]">
                        <Image src="/logo_icon.png" alt="MotoAdmin" fill sizes="170px" className="object-contain object-left" priority />
                    </Link>

                    <nav className="flex h-full items-stretch gap-1 lg:gap-3">
                        {!isModuleSelector && activeSubNav.map((link) => {
                            const isActive = link.href === pathname ||
                                (link.href !== '/dashboard/overview' && link.href !== '/driving-school' && pathname.startsWith(link.href + '/'))
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`flex items-center gap-2 px-3 text-[15px] font-semibold border-y-4 border-t-transparent transition-colors ${
                                        isActive
                                            ? 'border-b-amber-400 text-slate-900'
                                            : 'border-b-transparent text-slate-500 hover:text-slate-900 hover:border-b-amber-200'
                                    }`}
                                >
                                    <link.icon className="h-4 w-4" />
                                    {link.label}
                                </Link>
                            )
                        })}
                    </nav>

                    {/* Right: User Menu */}
                    <div className="relative justify-self-end" ref={userMenuRef}>
                        <button
                            onClick={() => setUserMenuOpen(!userMenuOpen)}
                            aria-expanded={userMenuOpen}
                            className="flex items-center gap-2.5 px-2 py-1.5 rounded-[10px] hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                            <div className="h-8 w-8 rounded-lg border-2 border-slate-900 bg-amber-400 flex items-center justify-center text-slate-900 text-sm font-bold">
                                {initials}
                            </div>
                            <div className="hidden lg:block text-left">
                                <p className="text-[13px] font-bold text-slate-900 leading-tight truncate max-w-48">
                                    {orgName || 'Driving School'}
                                </p>
                                <p className="text-[11px] text-slate-500 leading-tight">
                                    {profile.email}
                                </p>
                            </div>
                            <ChevronDown className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {/* Dropdown */}
                        {userMenuOpen && (
                            <div className="road-panel absolute right-0 top-full mt-2 w-56 shadow-lg py-1.5 animate-in fade-in slide-in-from-top-1 duration-150 z-50">
                                <div className="px-4 py-3 border-b border-slate-100">
                                    <p className="text-[13px] font-bold text-slate-900">{profile.full_name || 'User'}</p>
                                    <p className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">{profile.email}</p>
                                </div>
                                <div className="p-1.5">
                                    <Link
                                        href="/dashboard/settings"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                    >
                                        <Settings className="h-4 w-4" />
                                        Settings
                                    </Link>
                                    <button
                                        onClick={handleSignOut}
                                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                    >
                                        <LogOut className="h-4 w-4" />
                                        Sign out
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                <div aria-hidden="true" className="rail-x h-1.5" />
            </header>

            {/* ── Mobile Header ── */}
            <header className="md:hidden flex h-14 items-center justify-between px-4 bg-white border-b-4 border-amber-400 sticky top-0 z-50 shadow-sm">
                <Link href="/dashboard" className="flex items-center gap-2">
                    <div className="relative h-9 w-[110px]">
                        <Image src="/logo_icon.png" alt="MotoAdmin" fill className="object-contain object-left scale-[1.3] origin-left" priority />
                    </div>
                </Link>

                <button
                    onClick={() => setMobileMenuOpen(true)}
                    aria-label="Menu"
                    className="h-10 w-10 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                    <Menu className="h-6 w-6 text-slate-900" />
                </button>
            </header>

            {/* ── Mobile Menu Overlay ── */}
            {mobileMenuOpen && (
                <div className="md:hidden fixed inset-0 z-[100]">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
                    <div className="absolute right-0 top-0 bottom-0 w-72 bg-white shadow-2xl animate-in slide-in-from-right duration-200">
                        <div className="flex items-center justify-between p-4 border-b border-slate-900/15">
                            <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-lg bg-amber-400 flex items-center justify-center text-slate-900 text-sm font-bold">
                                    {initials}
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900">{profile.full_name || 'User'}</p>
                                    {orgName && <p className="text-[11px] text-slate-700">{orgName}</p>}
                                </div>
                            </div>
                            <button
                                onClick={() => setMobileMenuOpen(false)}
                                aria-label="Close menu"
                                className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-slate-900/10 cursor-pointer"
                            >
                                <X className="h-4 w-4 text-slate-900" />
                            </button>
                        </div>

                        {isServicesRoute && (
                            <>
                                <p className="px-4 pt-4 pb-1 text-[11px] font-semibold text-slate-700 uppercase tracking-wider">Doc Services</p>
                                <nav className="p-3 space-y-0.5">
                                    {servicesNav.map((link) => (
                                        <Link
                                            key={link.href}
                                            href={link.href}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-semibold transition-colors ${
                                                pathname === link.href || (link.href !== '/dashboard/overview' && pathname.startsWith(link.href + '/'))
                                                    ? 'bg-amber-400 text-slate-900'
                                                    : 'text-slate-800 hover:bg-slate-900/10 hover:text-slate-900'
                                            }`}
                                        >
                                            <link.icon className="h-4 w-4" />
                                            {link.label}
                                        </Link>
                                    ))}
                                </nav>
                            </>
                        )}

                        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-900/15 space-y-1">
                            <Button
                                asChild
                                variant="ghost"
                                className="w-full justify-center text-slate-800 hover:text-slate-900 hover:bg-slate-900/10 rounded-xl h-10 text-sm font-medium"
                            >
                                <Link href="/dashboard/settings" onClick={() => setMobileMenuOpen(false)}>
                                    <Settings className="h-4 w-4 mr-2" />
                                    Settings
                                </Link>
                            </Button>
                            <Button
                                variant="ghost"
                                onClick={handleSignOut}
                                className="w-full justify-center text-red-700 hover:text-red-800 hover:bg-red-500/10 rounded-xl h-10 text-sm font-medium"
                            >
                                <LogOut className="h-4 w-4 mr-2" />
                                Sign out
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Main Content ── */}
            <DashboardOrgContext.Provider value={orgName}>
            <OrgIdContext.Provider value={profile.org_id}>
                <main className="flex-1 w-full">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 md:py-8">
                        {children}
                    </div>
                </main>
            </OrgIdContext.Provider>
            </DashboardOrgContext.Provider>

            <Toaster />
        </div>
    )
}
