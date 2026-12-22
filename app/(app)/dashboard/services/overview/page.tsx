'use client';

import { useEffect, useRef, useState, useContext } from 'react';
import { DashboardOrgContext } from '../../../app-shell';
import { serviceApi, buildRenewUrl, type ServiceSort as SortKey } from '@/lib/api';
import type { ServiceOverview } from '@/lib/types';
import { FileText, Download, Search, Wrench, Car, ArrowUpDown, RefreshCw, Trash2, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBadge } from '../../overview/_components/badges';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FILTER_TRIGGER_CLASS, FILTER_ITEM_CLASS } from '@/lib/ui-constants';
import Link from 'next/link';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { generateInvoice } from '@/lib/invoice';
import { getErrorMessage, logClientError } from '@/lib/error-message';

type CategoryFilter = 'all' | 'vehicle' | 'licence';
type StatusFilter = 'all' | 'active' | 'expired'; // completed/cancelled rows are never listed

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'amount-high', label: 'Highest amount' },
  { value: 'amount-low', label: 'Lowest amount' },
  { value: 'customer', label: 'Customer (A–Z)' },
];

const ROW_ACTION_CLASS = 'rounded-[10px] border-slate-200 bg-white text-slate-600 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700';

export default function ServiceOverviewPage() {
  const orgName = useContext(DashboardOrgContext);
  const [services, setServices] = useState<ServiceOverview[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const deleteLock = useRef(false);
  const [pendingDelete, setPendingDelete] = useState<ServiceOverview | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    serviceApi.count().then(setTotal).catch(console.error);
  }, []);

  // Search/sort/filter run server-side and restart from page 1. `cancelled`
  // drops out-of-order responses so a slow earlier query can't clobber a newer one.
  useEffect(() => {
    let cancelled = false;
    serviceApi.list({ search: debouncedSearch, sort: sortBy, category: categoryFilter, status: statusFilter })
      .then(({ rows, hasMore }) => { if (!cancelled) { setServices(rows); setHasMore(hasMore); } })
      .catch(error => { if (!cancelled) { console.error(error); toast.error('Failed to load services'); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedSearch, sortBy, categoryFilter, statusFilter]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const { rows, hasMore } = await serviceApi.list({ search: debouncedSearch, sort: sortBy, category: categoryFilter, status: statusFilter, offset: services.length });
      setServices(prev => [...prev, ...rows.filter(r => !prev.some(p => p.s_id === r.s_id))]);
      setHasMore(hasMore);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load more services');
    }
    setLoadingMore(false);
  }

  // Dashboard totals, revenue, breakdowns and expiry lists all read the
  // service_records view, so they correct themselves on next load — only this
  // table's local list needs pruning.
  async function handleDelete(s: ServiceOverview) {
    if (deleteLock.current) return;
    deleteLock.current = true;
    setDeletingId(s.s_id);
    try {
      await serviceApi.delete(s.s_id);
      setTotal(t => t - 1);
      setServices(prev => prev.filter(x => x.s_id !== s.s_id));
      toast.success('Service deleted');
    } catch (error) {
      logClientError('delete-service', error, { serviceId: s.s_id });
      toast.error(getErrorMessage(error, 'Could not delete service.'));
    } finally {
      setDeletingId(null);
      deleteLock.current = false;
    }
  }

  function handleInvoice(service: ServiceOverview) {
    try {
      generateInvoice(service, orgName || 'Driving School');
      toast.success('Invoice downloaded!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate invoice');
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={o => { if (!o) setPendingDelete(null); }}
        title="Delete service?"
        description={pendingDelete && `Delete "${pendingDelete.service_name}" for ${pendingDelete.customer_name}? ₹${Number(pendingDelete.total_cost).toLocaleString()} will be removed from revenue and reports. This can't be undone.`}
        onConfirm={() => {
          if (pendingDelete) handleDelete(pendingDelete);
          setPendingDelete(null);
        }}
      />
      <PageHeader showOrg={false} title="Services" subtitle={`${total.toLocaleString('en-IN')} total services`}>
        <Button asChild className="h-10 rounded-[10px] px-5 has-[>svg]:px-5">
          <Link href="/dashboard/services/new">
            <Wrench /> New Service
          </Link>
        </Button>
      </PageHeader>

      <section className="road-panel overflow-hidden">
        <div className="border-b-2 border-slate-100 p-4 md:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3 bg-white border border-slate-300 rounded-[10px] px-3 py-2 flex-1 min-w-0 lg:max-w-sm focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/40 transition-shadow">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                aria-label="Search services"
                placeholder="Search by customer, service, vehicle..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="bg-transparent border-none outline-none w-full text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={sortBy} onValueChange={v => setSortBy(v as SortKey)}>
                <SelectTrigger size="sm" aria-label="Sort services" className={FILTER_TRIGGER_CLASS}>
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  {SORT_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value} className={FILTER_ITEM_CLASS}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={v => setCategoryFilter(v as CategoryFilter)}>
                <SelectTrigger size="sm" aria-label="Filter by category" className={FILTER_TRIGGER_CLASS}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  <SelectItem value="all" className={FILTER_ITEM_CLASS}>All categories</SelectItem>
                  <SelectItem value="vehicle" className={FILTER_ITEM_CLASS}>Vehicle</SelectItem>
                  <SelectItem value="licence" className={FILTER_ITEM_CLASS}>Licence</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={v => setStatusFilter(v as StatusFilter)}>
                <SelectTrigger size="sm" aria-label="Filter by status" className={FILTER_TRIGGER_CLASS}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  <SelectItem value="all" className={FILTER_ITEM_CLASS}>All statuses</SelectItem>
                  <SelectItem value="active" className={FILTER_ITEM_CLASS}>Active</SelectItem>
                  <SelectItem value="expired" className={FILTER_ITEM_CLASS}>Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
            </div>
          ) : services.length === 0 && !debouncedSearch && categoryFilter === 'all' && statusFilter === 'all' ? (
            <div className="text-center py-20">
              <div className="h-16 w-16 bg-amber-400 border-2 border-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FileText className="h-8 w-8 text-slate-900" />
              </div>
              <p className="text-slate-500 font-medium mb-4">No services yet</p>
              <Button asChild variant="outline" className="rounded-[10px] border-2 border-slate-900 bg-white font-bold">
                <Link href="/dashboard/services/new">Create First Service</Link>
              </Button>
            </div>
          ) : services.length === 0 ? (
            <div className="text-center py-20">
              <div className="h-16 w-16 bg-amber-400 border-2 border-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FileText className="h-8 w-8 text-slate-900" />
              </div>
              <p className="text-slate-500 font-medium mb-4">No services match your search or filters</p>
              <Button
                variant="outline"
                className="rounded-[10px] border-2 border-slate-900 bg-white font-bold"
                onClick={() => { setSearchQuery(''); setCategoryFilter('all'); setStatusFilter('all'); }}
              >
                Clear search & filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left whitespace-nowrap max-sm:block max-sm:whitespace-normal">
                <thead className="max-sm:hidden">
                  <tr className="road-thead text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 md:px-6 font-bold">Customer</th>
                    <th className="py-3 px-4 md:px-6 font-bold">Service Details</th>
                    <th className="py-3 px-4 md:px-6 font-bold hidden md:table-cell">Vehicle / Licence ID</th>
                    <th className="py-3 px-4 md:px-6 font-bold hidden lg:table-cell">Dates</th>
                    <th className="py-3 px-4 md:px-6 font-bold">Status</th>
                    <th className="py-3 px-4 md:px-6 font-bold text-right">Amount</th>
                    <th className="py-3 px-4 md:px-6 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 max-sm:block">
                  {services.map(s => (
                    <tr key={s.s_id} className="hover:bg-amber-50 transition-colors max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:py-2">
                      <td className="py-4 px-4 md:px-6 max-sm:col-start-1 max-sm:row-start-1 max-sm:py-1.5">
                        <Link href={`/dashboard/customers/${s.customer_id}`} className="block rounded-md hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
                          <p className="font-semibold text-slate-900">{s.customer_name}</p>
                          <p className="text-xs text-slate-500">{s.customer_mobile}</p>
                        </Link>
                      </td>
                      <td className="py-4 px-4 md:px-6 max-sm:col-start-1 max-sm:row-start-2 max-sm:py-1.5">
                        <p className="font-semibold text-slate-800">{s.service_name}</p>
                        <span className={`inline-flex items-center gap-1 mt-1 text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded-md border ${
                          s.category === 'vehicle' ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}>
                          {s.category === 'vehicle' ? <Car className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                          {s.category}
                        </span>
                        <p className="lg:hidden mt-1 text-xs text-slate-500">Exp: {s.expiry_date ? format(new Date(s.expiry_date), 'dd MMM yy') : '—'}</p>
                      </td>
                      <td className="py-4 px-4 md:px-6 hidden md:table-cell">
                        <p className="font-medium text-slate-700">{s.category === 'vehicle' ? (s.vehicle_type || '—') : (s.vehicle_type_licence || '—')}</p>
                        <p className={`font-mono text-xs ${s.vehicle_number || s.mdl_number ? 'mt-1 w-fit rounded border-2 border-slate-800 bg-white px-1.5 font-bold text-slate-900' : 'text-slate-500'}`}>{s.vehicle_number || s.mdl_number || '—'}</p>
                      </td>
                      <td className="py-4 px-4 md:px-6 hidden lg:table-cell">
                        <p className="text-sm font-medium text-slate-700">{format(new Date(s.issue_date), 'dd MMM yy')}</p>
                        <p className="text-xs text-slate-500">Exp: {s.expiry_date ? format(new Date(s.expiry_date), 'dd MMM yy') : '—'}</p>
                      </td>
                      <td className="py-4 px-4 md:px-6 max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end max-sm:py-1.5">
                        <StatusBadge status={s.status} expiryDate={s.expiry_date} />
                      </td>
                      <td className="py-4 px-4 md:px-6 text-right max-sm:col-start-2 max-sm:row-start-2 max-sm:py-1.5 font-[family-name:var(--font-road-cond)] text-lg font-bold tabular-nums text-slate-900">
                        ₹{Number(s.total_cost).toLocaleString()}
                      </td>
                      {/* Issue 7 Fix: Always visible action buttons — no hover-reveal opacity */}
                      <td className="py-4 px-4 md:px-6 text-right max-sm:col-span-2 max-sm:py-1.5">
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="outline" size="icon-sm" className={ROW_ACTION_CLASS}>
                            <Link href={buildRenewUrl(s)} title="Renew this service" aria-label="Renew this service">
                              <RefreshCw />
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="icon-sm"
                            className={ROW_ACTION_CLASS}
                            onClick={() => handleInvoice(s)}
                            title="Download Invoice"
                            aria-label="Download Invoice"
                          >
                            <Download />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon-sm"
                            className="rounded-[10px] border-slate-200 bg-white text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                            onClick={() => setPendingDelete(s)}
                            disabled={deletingId === s.s_id}
                            title="Delete Service"
                            aria-label="Delete Service"
                          >
                            {deletingId === s.s_id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {hasMore && (
                <div className="flex justify-center border-t border-slate-100 p-4">
                  <Button variant="outline" onClick={loadMore} disabled={loadingMore} className="rounded-[10px] border-2 border-slate-900 bg-white font-bold">
                    {loadingMore ? <Loader2 className="animate-spin" /> : null} Load more
                  </Button>
                </div>
              )}
            </div>
          )}
      </section>
    </div>
  );
}
