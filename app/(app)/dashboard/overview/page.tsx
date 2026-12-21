'use client';

import { useCallback, useEffect, useState, useContext } from 'react';
import { DashboardOrgContext } from '../../app-shell';
import { dashboardApi } from '@/lib/api';
import type {
    DashboardStats, Customer, ServiceOverview,
    ExpiringDocument,
} from '@/lib/types';
import {
    Users, Car, Wrench, Plus, ArrowUpRight, Shield,
    AlertTriangle, FileText, ArrowUpDown, RefreshCw, Phone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FILTER_TRIGGER_CLASS, FILTER_ITEM_CLASS } from '@/lib/ui-constants';
import { buildRenewUrl, type ExpiryFilter, type ExpirySort } from '@/lib/api';
import Link from 'next/link';
import { formatDistanceToNow, format } from 'date-fns';

import { StatCard, StatCardSkeleton } from './_components/stat-card';
import { StatusBadge, UrgencyBadge } from './_components/badges';
import { EmptyState } from './_components/empty-state';
import { ExpiringDialog, expirySortOptions, expiryPresets } from './_components/expiring-dialog';

const CARD_LIMIT = 10; // the card is a preview; the popup pages through everything

// ═══════════════════════════════════════════
// Types
// ═══════════════════════════════════════════

type ActivityItem = {
    id: string;
    type: 'customer' | 'service';
    title: string;
    subtitle: string;
    date: Date;
    status?: string;
    expiryDate?: string | null;
    url: string;
}

// ═══════════════════════════════════════════
// Time-based Greeting
// ═══════════════════════════════════════════

function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
}

// ═══════════════════════════════════════════
// Main Dashboard Page
// ═══════════════════════════════════════════

export default function DashboardPage() {
    const orgName = useContext(DashboardOrgContext)
    const [stats, setStats] = useState<DashboardStats>({
        totalCustomers: 0, totalVehicles: 0, totalServices: 0, totalRevenue: 0,
    });
    const [activities, setActivities] = useState<ActivityItem[]>([]);
    const [expiringDocs, setExpiringDocs] = useState<ExpiringDocument[]>([]);
    const [expiringTotal, setExpiringTotal] = useState(0);
    const [expired, setExpired] = useState(false);
    const [upDays, setUpDays] = useState(30);
    const [expDays, setExpDays] = useState(90);
    const [expirySort, setExpirySort] = useState<ExpirySort>('expiry-asc'); // shared by the card and the popup
    const [showCustomDays, setShowCustomDays] = useState(false);
    const [customDaysInput, setCustomDaysInput] = useState('');
    const [expiryOpen, setExpiryOpen] = useState(false);
    const closeExpiry = useCallback(() => setExpiryOpen(false), []);
    const [statsLoading, setStatsLoading] = useState(true);
    const [activityLoading, setActivityLoading] = useState(true);
    // One dropdown, two meanings: "due in next N days" or, in expired mode, "expired in last N days".
    const days = expired ? expDays : upDays;
    const setDays = expired ? setExpDays : setUpDays;
    const presets = expiryPresets(expired);
    const [expiryFailed, setExpiryFailed] = useState(false);
    const [expiryRetry, setExpiryRetry] = useState(0); // bumping it reloads the list
    const expiryKey = `${expired ? 'expired' : 'upcoming'}:${days}:${expirySort}:${expiryRetry}`;
    const [loadedExpiryKey, setLoadedExpiryKey] = useState<string | null>(null);
    const expiryLoading = loadedExpiryKey !== expiryKey; // true until the list for the current window arrives

    // Each section loads and renders on its own — a slow stats RPC no longer
    // holds back the activity feed or the expiry list (and vice versa).
    useEffect(() => {
        dashboardApi.getAllStats()
            .then(allStats => setStats(allStats.stats))
            .catch(error => console.error('Dashboard stats error:', error))
            .finally(() => setStatsLoading(false));
    }, []);

    useEffect(() => {
        Promise.all([dashboardApi.getRecentCustomers(8), dashboardApi.getRecentServices(8)])
            .then(([customersData, servicesData]) => {
                setActivities([
                    ...customersData.map((c: Customer) => ({
                        id: `c_${c.c_id}`,
                        type: 'customer' as const,
                        title: c.c_name,
                        subtitle: c.c_email || c.c_mobile,
                        date: new Date(c.created_at),
                        url: `/dashboard/customers/${c.c_id}`,
                    })),
                    ...servicesData.map((s: ServiceOverview) => ({
                        id: `s_${s.s_id}`,
                        type: 'service' as const,
                        title: s.service_name,
                        subtitle: `${s.customer_name}${s.vehicle_number ? ` · ${s.vehicle_number}` : ''}`,
                        date: new Date(s.created_at),
                        status: s.status,
                        expiryDate: s.expiry_date,
                        url: `/dashboard/services/overview`,
                    }))
                ].sort((a, b) => b.date.getTime() - a.date.getTime()));
            })
            .catch(error => console.error('Dashboard activity error:', error))
            .finally(() => setActivityLoading(false));
    }, []);

    useEffect(() => {
        let cancelled = false;
        const filter: ExpiryFilter = { kind: expired ? 'expired' : 'upcoming', days };
        dashboardApi.getExpiringDocuments(filter, { limit: CARD_LIMIT, sort: expirySort }).then(({ rows, total }) => {
            if (cancelled) return;
            setExpiringDocs(rows);
            setExpiryFailed(false);
            setExpiringTotal(total);
            setLoadedExpiryKey(expiryKey);
        }).catch(error => {
            console.error('Dashboard expiry error:', error);
            if (!cancelled) { setExpiringDocs([]); setExpiringTotal(0); setExpiryFailed(true); setLoadedExpiryKey(expiryKey); } // don't spin forever on error
        });
        return () => { cancelled = true; };
    }, [expired, days, expirySort, expiryKey]);

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* ── Page Header ── */}
            <PageHeader
                title={<span suppressHydrationWarning>{getGreeting()} 👋</span>}
                subtitle={<>
                    {orgName && <span className="block font-semibold text-amber-300">{orgName}</span>}
                    Here&apos;s your business at a glance
                </>}
            >
                <Button asChild className="h-10 rounded-lg px-4">
                    <Link href="/dashboard/services/new">
                        <Plus className="h-4 w-4" />
                        Service
                    </Link>
                </Button>
            </PageHeader>

            {/* ── Stats Grid ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {statsLoading ? (
                    <>
                        <StatCardSkeleton /><StatCardSkeleton /><StatCardSkeleton />
                    </>
                ) : (
                    <>
                        <StatCard
                            label="Customers"
                            value={stats.totalCustomers.toLocaleString('en-IN')}
                            icon={Users}
                            accentColor="bg-amber-400 text-slate-900"
                        />
                        <StatCard
                            label="Vehicles"
                            value={stats.totalVehicles.toLocaleString('en-IN')}
                            icon={Car}
                            accentColor="bg-emerald-600 text-white"
                        />
                        <StatCard
                            label="Services"
                            value={stats.totalServices.toLocaleString('en-IN')}
                            icon={Wrench}
                            accentColor="bg-slate-900 text-amber-400"
                        />
                    </>
                )}
            </div>

            {/* ── Expiring Documents Alert Panel ── */}
            <div className="road-panel overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-4 sm:px-6 py-4 border-b-2 border-slate-100 gap-3">
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 rounded-lg border-2 border-red-600 bg-red-50 flex items-center justify-center">
                            <AlertTriangle className="h-4.5 w-4.5 text-red-600" />
                        </div>
                        <h2 className="text-xl font-extrabold leading-tight text-slate-900">Documents Expiring Soon</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            value={presets.includes(days) ? String(days) : 'custom'}
                            onValueChange={(v) => {
                                if (v === 'custom') { setShowCustomDays(true); return; }
                                setShowCustomDays(false);
                                setDays(Number(v));
                            }}
                        >
                            <SelectTrigger size="sm" aria-label="Expiry window" className={FILTER_TRIGGER_CLASS}>
                                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                                <SelectValue>{expired ? `Last ${days} days` : `${days} days`}</SelectValue>
                            </SelectTrigger>
                            <SelectContent className="rounded-lg border-slate-200 shadow-lg">
                                {presets.map(n => (
                                    <SelectItem key={n} value={String(n)} className={FILTER_ITEM_CLASS}>{expired ? `Last ${n} days` : `${n} days`}</SelectItem>
                                ))}
                                <SelectItem value="custom" className={FILTER_ITEM_CLASS}>Custom…</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={expirySort} onValueChange={v => setExpirySort(v as ExpirySort)}>
                            <SelectTrigger size="sm" aria-label="Sort documents" className={FILTER_TRIGGER_CLASS}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-lg border-slate-200 shadow-lg">
                                {expirySortOptions(expired).map(o => (
                                    <SelectItem key={o.value} value={o.value} className={FILTER_ITEM_CLASS}>{o.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-pressed={expired}
                            onClick={() => { setShowCustomDays(false); setExpirySort('expiry-asc'); setExpired(e => !e); }}
                            className={`h-9 rounded-lg border-2 text-xs font-semibold ${expired ? 'border-red-600 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                        >
                            Show expired
                        </Button>
                        {showCustomDays && (
                            <form
                                className="flex items-center gap-1.5"
                                onSubmit={e => {
                                    e.preventDefault();
                                    const n = parseInt(customDaysInput, 10);
                                    if (n > 0) { setDays(n); setShowCustomDays(false); setCustomDaysInput(''); }
                                }}
                            >
                                <input
                                    type="number"
                                    min={1}
                                    autoFocus
                                    value={customDaysInput}
                                    onChange={e => setCustomDaysInput(e.target.value)}
                                    placeholder="Days"
                                    className="h-9 w-20 rounded-lg border-2 border-slate-300 bg-white px-2 text-xs font-medium outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                                />
                                <Button type="submit" size="sm" className="h-9 rounded-lg px-3 text-xs">
                                    Set
                                </Button>
                            </form>
                        )}
                    </div>
                </div>

                {expiryLoading ? (
                    <div className="p-6">
                        <div className="space-y-3">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="flex items-center gap-3 p-3">
                                    <div className="skeleton h-9 w-9 rounded-full shrink-0" />
                                    <div className="flex-1 space-y-2">
                                        <div className="skeleton h-4 w-32 rounded" />
                                        <div className="skeleton h-3 w-48 rounded" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : expiryFailed ? (
                    <div className="text-center py-10 px-6" role="alert">
                        <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-red-50 flex items-center justify-center">
                            <AlertTriangle className="h-5 w-5 text-red-500" />
                        </div>
                        <h3 className="text-xl font-extrabold text-slate-900 mb-1">Couldn&apos;t load documents</h3>
                        <p className="text-sm text-slate-500 mb-4">Check your connection and try again.</p>
                        <Button type="button" size="sm" className="rounded-[10px] px-4" onClick={() => setExpiryRetry(n => n + 1)}>
                            Try again
                        </Button>
                    </div>
                ) : expiringDocs.length === 0 ? (
                    <div className="text-center py-10 px-6">
                        <div className="w-12 h-12 mx-auto mb-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50 flex items-center justify-center">
                            <Shield className="h-5 w-5 text-emerald-600" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mb-1">All clear!</h3>
                        <p className="text-sm text-slate-500">
                            {expired ? `No documents expired in the last ${days} days` : `No documents expiring in the next ${days} days`}
                        </p>
                    </div>
                ) : (
                    <div className="max-h-[280px] overflow-y-auto divide-y divide-slate-100">
                        {expiringDocs.map((doc) => (
                            <div
                                key={doc.s_id}
                                className="flex items-center gap-3 sm:gap-3.5 px-4 sm:px-6 py-3 hover:bg-amber-50 transition-colors group md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4"
                            >
                                <Link href={`/dashboard/customers/${doc.customer_id}`} className="flex flex-1 min-w-0 items-center gap-3.5 md:flex-none">
                                    <div className={`hidden sm:flex h-9 w-9 rounded-full items-center justify-center shrink-0 ${doc.category === 'vehicle' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-600'
                                        }`}>
                                        {doc.category === 'vehicle' ? <Car className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[13px] font-semibold text-slate-900 truncate">{doc.customer_name}</p>
                                        <p className="text-[12px] text-slate-500 truncate">
                                            {doc.service_name}{doc.vehicle_number ? ` · ${doc.vehicle_number}` : ''}
                                        </p>
                                    </div>
                                </Link>
                                <a href={`tel:${doc.customer_mobile}`} className="hidden md:block text-center whitespace-nowrap text-[13px] font-semibold tabular-nums text-slate-700 hover:text-emerald-600 hover:underline">
                                    {doc.customer_mobile}
                                </a>
                                <div className="flex items-center gap-2 sm:gap-3 shrink-0 md:justify-self-end">
                                    <span className="text-xs text-slate-500 font-medium tabular-nums hidden sm:block">
                                        {format(new Date(doc.expiry_date), 'dd MMM yyyy')}
                                    </span>
                                    <UrgencyBadge days={doc.days_remaining} />
                                    <a href={`tel:${doc.customer_mobile}`} aria-label={`Call ${doc.customer_name}`} className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-200 text-slate-600 active:bg-amber-400">
                                        <Phone className="h-3.5 w-3.5" />
                                    </a>
                                    <Link
                                        href={buildRenewUrl(doc)}
                                        title="Renew this service"
                                        aria-label="Renew this service"
                                        className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-200 text-slate-600 transition-colors hover:border-slate-900 hover:bg-amber-400 hover:text-slate-900"
                                    >
                                        <RefreshCw className="h-3.5 w-3.5" />
                                    </Link>
                                    <ArrowUpRight className="hidden sm:block h-3.5 w-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {expiringTotal > 5 && <button type="button" onClick={() => setExpiryOpen(true)} className="w-full border-t-2 border-slate-100 px-4 sm:px-6 py-3 text-left text-[12px] font-bold text-amber-700 transition-colors hover:bg-amber-50 focus-visible:-outline-offset-2">View all {expiringTotal.toLocaleString('en-IN')} {expired ? 'expired' : 'expiring'} documents</button>}
            </div>

            {expiryOpen && <ExpiringDialog filter={{ kind: expired ? 'expired' : 'upcoming', days }} sort={expirySort} onDaysChange={setDays} onSortChange={setExpirySort} onClose={closeExpiry} />}

            {/* ── Activity Feed ── */}
            <div className="road-panel overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b-2 border-slate-100">
                    <div>
                        <h2 className="text-xl font-extrabold leading-tight text-slate-900">Recent Activity</h2>
                        <p className="text-[12px] text-slate-500 mt-0.5">Latest customers and services</p>
                    </div>
                    <Button asChild variant="ghost" className="text-[12px] font-bold text-emerald-600 hover:text-emerald-700 h-8 px-3 rounded-lg">
                        <Link href="/dashboard/customers">
                            View all
                            <ArrowUpRight className="h-3 w-3" />
                        </Link>
                    </Button>
                </div>

                <div className="divide-y divide-slate-100">
                    {activityLoading ? (
                        <div className="p-3">
                            <div className="space-y-3">
                                {[1, 2, 3, 4, 5].map(i => (
                                    <div key={i} className="flex items-center gap-3 p-3">
                                        <div className="skeleton h-9 w-9 rounded-full shrink-0" />
                                        <div className="flex-1 space-y-2">
                                            <div className="skeleton h-4 w-32 rounded" />
                                            <div className="skeleton h-3 w-48 rounded" />
                                        </div>
                                        <div className="skeleton h-3 w-14 rounded" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : activities.length === 0 ? (
                        <EmptyState />
                    ) : (
                        activities.slice(0, 10).map((item) => (
                            <Link
                                key={item.id}
                                href={item.url}
                                className="flex items-center gap-3 sm:gap-3.5 px-4 sm:px-6 py-3.5 hover:bg-amber-50 transition-colors group focus-visible:-outline-offset-2"
                            >
                                {/* Avatar */}
                                <div className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${item.type === 'customer'
                                        ? 'bg-slate-100 text-slate-700'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}>
                                    {item.type === 'customer' ? (
                                        item.title?.charAt(0)?.toUpperCase() || 'C'
                                    ) : (
                                        <Wrench className="h-3.5 w-3.5" />
                                    )}
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <p className="text-[13px] font-semibold text-slate-900 truncate">
                                        {item.title || 'Unknown'}
                                    </p>
                                    <p className="text-[12px] text-slate-500 truncate mt-0.5">
                                        {item.subtitle}
                                    </p>
                                </div>

                                {/* Right side */}
                                <div className="flex items-center gap-3 shrink-0">
                                    {item.status && <StatusBadge status={item.status} expiryDate={item.expiryDate} />}
                                    <span className="text-xs text-slate-500 font-medium min-w-[60px] text-right hidden sm:block">
                                        {formatDistanceToNow(item.date, { addSuffix: false })}
                                    </span>
                                    <ArrowUpRight className="hidden sm:block h-3.5 w-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>
                            </Link>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
