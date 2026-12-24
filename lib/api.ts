// Centralized API functions for MotoAdmin Service Platform (Multi-Tenant)
// RLS handles tenant scoping automatically on SELECT/UPDATE/DELETE.
// For INSERT, we must include org_id in the payload.

import { differenceInCalendarDays, subDays } from 'date-fns';
import { createSupabaseBrowser } from './supabase';
import { isoDay } from './utils';
import { getOrgId } from './auth';
import type {
    Customer,
    CustomerFormData,
    CustomerDashboardView,
    CustomerSearchResult,
    Vehicle,
    VehicleWithOwner,
    VehicleFormData,
    InlineVehicleData,
    ServiceType,
    Service,
    ServiceCategory,
    ServiceStatus,
    ServiceOverview,
    VehicleServiceFormData,
    LicenceServiceFormData,
    DashboardStats,
    ExpiringDocument,
    ServiceBreakdown,
    MonthlyRevenue,
    StatusBreakdown,
    VehicleClass,
    VehicleTypeLicence,
} from './types';

function getClient() {
    return createSupabaseBrowser();
}

// Explicit org filter on list reads. RLS already scopes rows, but its
// "super admin OR own org" OR stops Postgres from using the org_id indexes,
// so without this every list scans all tenants' rows. Purely additive.


// Escapes LIKE wildcards so user text is matched literally.
const escapeLike = (term: string) => term.replace(/[\\%_]/g, m => '\\' + m);

// `%term%` quoted for use inside a PostgREST .or() string — an unquoted
// comma/paren in the search text (e.g. "Sharma, Raj") breaks the whole filter.
const orIlike = (term: string) => `"%${escapeLike(term).replace(/[\\"]/g, m => '\\' + m)}%"`;

export type ExpiryFilter = { kind: 'upcoming' | 'expired'; days: number };
export type ExpirySort = 'expiry-asc' | 'expiry-desc' | 'name' | 'cost'; // expiry-asc = expiring soon / oldest expired; expiry-desc = up-to-date / recently expired
export type CustomerSort = 'name' | 'newest' | 'oldest' | 'vehicles' | 'services' | 'revenue';
export type CustomerVehicleFilter = 'all' | 'with' | 'without';
export type ServiceSort = 'newest' | 'oldest' | 'amount-high' | 'amount-low' | 'customer';
export const PAGE_SIZE = 100;
// "Live" services are the only ones listed in the UI; completed/cancelled rows
// still count in totals and revenue (those read service_records directly).
export const LIVE_STATUSES: ServiceStatus[] = ['active', 'expired'];
// A service expired more than 90 days ago drops out of every list (same cutoff
// as v_services_overview's soft delete, which only covered stored-'expired' rows).
const notLongExpired = () => `expiry_date.is.null,expiry_date.gte.${isoDay(subDays(new Date(), 90))}`;
// Plates compare ignoring case and spaces ("MH 12 AB 1234" === "mh12ab1234").
export const normPlate = (p?: string | null) => (p || '').replace(/\s+/g, '').toUpperCase();
// Every new service needs an expiry that is not before its issue date.
function assertExpiry(issue: string, expiry?: string) {
    if (!expiry) throw new Error('Expiry date is required.');
    if (expiry < issue) throw new Error('Expiry date cannot be before the issue date.');
}

// =============================================
// CUSTOMER OPERATIONS
// =============================================

export const customerApi = {
    // Server-side search/sort/filter + paging via get_customers_page, which pages
    // the customers first and counts vehicles/services only for that page.
    async list(opts: { search?: string; sort?: CustomerSort; vehicleFilter?: CustomerVehicleFilter; offset?: number }): Promise<{ rows: CustomerDashboardView[]; hasMore: boolean }> {
        const supabase = getClient();
        const { search = '', sort = 'newest', vehicleFilter = 'all', offset = 0 } = opts;
        const { data, error } = await supabase.rpc('get_customers_page', {
            p_search: search.trim(),
            p_sort: sort,
            p_vehicle_filter: vehicleFilter,
            p_limit: PAGE_SIZE + 1, // one extra row => hasMore
            p_offset: offset,
        });
        if (error) throw error;
        const rows = (data || []) as CustomerDashboardView[];
        return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
    },

    // Cheap head-only count on the base table (the view would aggregate everything).
    async count(): Promise<number> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const { count, error } = await supabase.from('customers').select('c_id', { count: 'exact', head: true }).eq('org_id', orgId);
        if (error) throw error;
        return count || 0;
    },

    async getById(id: string): Promise<Customer | null> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('customers')
            .select('*')
            .eq('c_id', id)
            .single();
        if (error) throw error;
        return data;
    },

    async getByIdWithStats(id: string): Promise<CustomerDashboardView | null> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('v_customer_dashboard')
            .select('*')
            .eq('c_id', id)
            .single();
        if (error) throw error;
        return data;
    },

    // Exact-match dedupe check — used before auto-creating a customer so a
    // reused mobile number snaps onto the existing record instead of
    // silently creating a duplicate.
    async findByMobile(mobile: string): Promise<CustomerDashboardView | null> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('v_customer_dashboard')
            .select('*')
            .eq('c_mobile', mobile)
            .maybeSingle();
        if (error) throw error;
        return data;
    },

    // Returns the created customer plus any per-vehicle failures (e.g. a plate
    // already registered to another customer) — a failed vehicle insert must
    // never be reported as "customer not added" since the customer row is
    // already committed by that point.
    async create(customer: CustomerFormData, vehicles?: InlineVehicleData[]): Promise<{ customer: Customer; vehicleErrors: string[] }> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const payload = {
            c_name: customer.c_name,
            c_mobile: customer.c_mobile,
            c_whatsapp: customer.c_whatsapp || null,
            c_email: customer.c_email || null,
            c_address: customer.c_address || null,
            c_dob: customer.c_dob || null,
            org_id: orgId,
        };
        const { data, error } = await supabase
            .from('customers')
            .insert([payload])
            .select()
            .single();
        if (error) throw error;

        const vehicleErrors: string[] = [];
        for (const v of vehicles || []) {
            const { error: vError } = await supabase
                .from('vehicles')
                .insert([{
                    owner_id: data.c_id,
                    v_number: v.v_number.toUpperCase(),
                    v_name: v.v_name || null,
                    v_type: v.v_type || 'car',
                    org_id: orgId,
                }]);
            if (vError) {
                vehicleErrors.push(
                    vError.code === '23505'
                        ? `Vehicle ${v.v_number.toUpperCase()} is already registered to another customer — skipped.`
                        : `Vehicle ${v.v_number.toUpperCase()} could not be added.`
                );
            }
        }

        return { customer: data, vehicleErrors };
    },

    async update(id: string, customer: CustomerFormData): Promise<Customer> {
        const supabase = getClient();
        const payload = {
            c_name: customer.c_name,
            c_mobile: customer.c_mobile,
            c_whatsapp: customer.c_whatsapp || null,
            c_email: customer.c_email || null,
            c_address: customer.c_address || null,
            c_dob: customer.c_dob || null,
        };
        const { data, error } = await supabase
            .from('customers')
            .update(payload)
            .eq('c_id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async delete(id: string): Promise<void> {
        const supabase = getClient();
        const { error } = await supabase.from('customers').delete().eq('c_id', id);
        if (error) throw error;
    },

    // Matches name/mobile/registration directly, plus vehicle plate via a
    // second query (v_customer_dashboard has no plate column). Top 5 total —
    // also fetches and attaches all vehicle numbers owned by each customer
    // so callers can immediately view vehicle plates.
    async search(query: string): Promise<CustomerSearchResult[]> {
        const supabase = getClient();
        const pat = orIlike(query);
        const [direct, byPlate] = await Promise.all([
            supabase
                .from('v_customer_dashboard')
                .select('*')
                .or(`c_name.ilike.${pat},c_mobile.ilike.${pat},c_registration_id.ilike.${pat}`)
                .order('created_at', { ascending: false })
                .limit(5),
            supabase
                .from('vehicles')
                .select('owner_id')
                .ilike('v_number', `%${escapeLike(query)}%`)
                .limit(5),
        ]);
        if (direct.error) throw direct.error;
        if (byPlate.error) throw byPlate.error;

        const directResults: CustomerDashboardView[] = direct.data || [];
        const plateOwnerIds: string[] = (byPlate.data || []).map((v: { owner_id: string }) => v.owner_id);
        const extraOwnerIds = [...new Set(plateOwnerIds)]
            .filter((id: string) => !directResults.some((c: CustomerDashboardView) => c.c_id === id));

        let plateResults: CustomerDashboardView[] = [];
        if (extraOwnerIds.length > 0) {
            const { data, error } = await supabase
                .from('v_customer_dashboard')
                .select('*')
                .in('c_id', extraOwnerIds);
            if (error) throw error;
            plateResults = data || [];
        }

        const combined = [...directResults, ...plateResults].slice(0, 5);
        if (combined.length === 0) return [];

        const customerIds = combined.map(c => c.c_id);
        const [vehiclesRes, servicesRes] = await Promise.all([
            supabase
                .from('vehicles')
                .select('*')
                .in('owner_id', customerIds)
                .order('created_at', { ascending: false }),
            supabase
                .from('service_records')
                .select('customer_id, vehicle_number')
                .in('customer_id', customerIds)
                .not('vehicle_number', 'is', null),
        ]);

        const vehiclesByOwner = new Map<string, Vehicle[]>();
        const numbersByOwner = new Map<string, Set<string>>();

        for (const v of (vehiclesRes.data || []) as Vehicle[]) {
            const list = vehiclesByOwner.get(v.owner_id) || [];
            list.push(v);
            vehiclesByOwner.set(v.owner_id, list);

            if (v.v_number) {
                const numSet = numbersByOwner.get(v.owner_id) || new Set<string>();
                numSet.add(v.v_number.trim().toUpperCase());
                numbersByOwner.set(v.owner_id, numSet);
            }
        }

        for (const s of (servicesRes.data || []) as { customer_id: string; vehicle_number: string | null }[]) {
            if (s.customer_id && s.vehicle_number) {
                const numSet = numbersByOwner.get(s.customer_id) || new Set<string>();
                numSet.add(s.vehicle_number.trim().toUpperCase());
                numbersByOwner.set(s.customer_id, numSet);
            }
        }

        return combined.map(c => {
            const ownerVehicles = vehiclesByOwner.get(c.c_id) || [];
            const uniqueNumbers = Array.from(numbersByOwner.get(c.c_id) || []);
            return {
                ...c,
                vehicles: ownerVehicles,
                vehicle_numbers: uniqueNumbers,
            };
        });
    },
};

// =============================================
// VEHICLE OPERATIONS
// =============================================

export const vehicleApi = {
    async getByOwner(ownerId: string): Promise<Vehicle[]> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('vehicles')
            .select('*')
            .eq('owner_id', ownerId)
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
    },

    async getById(id: string): Promise<VehicleWithOwner | null> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('vehicles')
            .select(`*, customers(c_name, c_mobile)`)
            .eq('v_id', id)
            .single();
        if (error) throw error;
        return data;
    },

    // Exact plate match — vehicles(org_id, v_number) is already unique in
    // the DB, so this is a same-tenant lookup, not a new constraint.
    async getByNumber(vNumber: string): Promise<VehicleWithOwner | null> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('vehicles')
            .select(`*, customers(c_name, c_mobile)`)
            .eq('v_number', vNumber.toUpperCase())
            .maybeSingle();
        if (error) throw error;
        return data;
    },

    async create(vehicle: VehicleFormData): Promise<Vehicle> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const { data, error } = await supabase
            .from('vehicles')
            .insert([{
                owner_id: vehicle.owner_id,
                v_number: vehicle.v_number.toUpperCase(),
                v_name: vehicle.v_name || null,
                v_type: vehicle.v_type || 'car',
                org_id: orgId,
            }])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async update(id: string, vehicle: VehicleFormData): Promise<Vehicle> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('vehicles')
            .update({
                owner_id: vehicle.owner_id,
                v_number: vehicle.v_number.toUpperCase(),
                v_name: vehicle.v_name || null,
                v_type: vehicle.v_type || 'car',
            })
            .eq('v_id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async delete(id: string): Promise<void> {
        const supabase = getClient();
        const { error } = await supabase.from('vehicles').delete().eq('v_id', id);
        if (error) throw error;
    },
};

// =============================================
// SERVICE TYPE OPERATIONS
// =============================================

export const serviceTypeApi = {
    async getAll(): Promise<ServiceType[]> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('service_types')
            .select('*')
            .eq('is_active', true)
            .order('name');
        if (error) throw error;
        return data || [];
    },

    async getByCategory(category: 'vehicle' | 'licence'): Promise<ServiceType[]> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('service_types')
            .select('*')
            .eq('category', category)
            .eq('is_active', true)
            .order('name');
        if (error) throw error;
        return data || [];
    },
};

// =============================================
// SERVICE OPERATIONS
// =============================================

export const serviceApi = {
    // Server-side search/sort/filter + paging, same shape as customerApi.list.
    async list(opts: { search?: string; sort?: ServiceSort; category?: ServiceCategory | 'all'; status?: ServiceStatus | 'all'; offset?: number }): Promise<{ rows: ServiceOverview[]; hasMore: boolean }> {
        const supabase = getClient();
        const { search = '', sort = 'newest', category = 'all', status = 'all', offset = 0 } = opts;
        const orgId = await getOrgId();
        let query = supabase.from('v_services_overview').select('*').eq('org_id', orgId).in('status', LIVE_STATUSES).or(notLongExpired());

        const term = search.trim();
        if (term) {
            const pat = orIlike(term);
            query = query.or(`customer_name.ilike.${pat},service_name.ilike.${pat},vehicle_number.ilike.${pat},customer_mobile.ilike.${pat}`);
        }
        if (category !== 'all') query = query.eq('category', category);
        // Status is derived from the date (see effectiveStatus): a lapsed 'active' row counts as expired.
        const today = isoDay(new Date());
        if (status === 'active') query = query.eq('status', 'active').or(`expiry_date.is.null,expiry_date.gte.${today}`);
        else if (status === 'expired') query = query.or(`status.eq.expired,and(status.eq.active,expiry_date.lt.${today})`);

        const [column, ascending] = ({
            newest: ['issue_date', false],
            oldest: ['issue_date', true],
            'amount-high': ['total_cost', false],
            'amount-low': ['total_cost', true],
            customer: ['customer_name', true],
        } as Record<ServiceSort, [string, boolean]>)[sort];

        const { data, error } = await query
            .order(column, { ascending })
            .order('s_id')
            .range(offset, offset + PAGE_SIZE); // one extra row => hasMore
        if (error) throw error;
        const rows = data || [];
        return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
    },

    async count(): Promise<number> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const { count, error } = await supabase.from('service_records').select('s_id', { count: 'exact', head: true }).eq('org_id', orgId);
        if (error) throw error;
        return count || 0;
    },

    async getByCustomer(customerId: string): Promise<ServiceOverview[]> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('v_services_overview')
            .select('*')
            .eq('customer_id', customerId)
            .in('status', LIVE_STATUSES)
            .or(notLongExpired())
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
    },

    async getById(id: string): Promise<ServiceOverview | null> {
        const supabase = getClient();
        const { data, error } = await supabase
            .from('v_services_overview')
            .select('*')
            .eq('s_id', id)
            .single();
        if (error) throw error;
        return data;
    },

    // One live (active/expired) row per vehicle + service type: after inserting the
    // new row, every older live row for that vehicle and type is marked completed.
    // Old imported rows with no vehicle_id are matched by plate. The insert comes
    // first, so a failure here can never lose the new service.
    async createVehicleService(formData: VehicleServiceFormData): Promise<Service & { supersedeFailed?: boolean }> {
        if (!formData.vehicle_id) throw new Error('Select a vehicle before adding a vehicle service.');
        assertExpiry(formData.issue_date, formData.expiry_date);
        const supabase = getClient();
        const orgId = await getOrgId();
        const { data, error } = await supabase
            .from('vehicle_services')
            .insert([{
                customer_id: formData.customer_id,
                service_type_id: formData.service_type_id,
                vehicle_id: formData.vehicle_id,
                vehicle_type: formData.vehicle_type,
                vehicle_number: formData.vehicle_number,
                issue_date: formData.issue_date,
                expiry_date: formData.expiry_date || null,
                total_cost: formData.total_cost,
                notes: formData.notes || null,
                org_id: orgId,
            }])
            .select()
            .single();
        if (error) throw error;

        // Candidates: live rows of this type for this vehicle or this customer. Legacy rows
        // with no vehicle_id count as the same vehicle when the plate matches.
        const { data: live, error: liveError } = await supabase
            .from('vehicle_services')
            .select('s_id, vehicle_id, vehicle_number')
            .eq('service_type_id', formData.service_type_id)
            .in('status', LIVE_STATUSES)
            .neq('s_id', data.s_id)
            .or(`vehicle_id.eq.${formData.vehicle_id},customer_id.eq.${formData.customer_id}`);
        const plate = normPlate(formData.vehicle_number);
        const stale = ((live || []) as { s_id: string; vehicle_id: string | null; vehicle_number: string | null }[])
            .filter(r => r.vehicle_id === formData.vehicle_id || (!r.vehicle_id && plate && normPlate(r.vehicle_number) === plate))
            .map(r => r.s_id);
        const { error: supersedeError } = liveError || stale.length === 0
            ? { error: liveError }
            : await supabase.from('vehicle_services').update({ status: 'completed' }).in('s_id', stale);
        if (supersedeError) {
            console.error('Failed to complete previous live services', supersedeError);
            return { ...data, supersedeFailed: true };
        }
        return data;
    },

    async createLicenceService(formData: LicenceServiceFormData): Promise<Service> {
        assertExpiry(formData.issue_date, formData.expiry_date);
        const supabase = getClient();
        const orgId = await getOrgId();
        const { data, error } = await supabase
            .from('document_services')
            .insert([{
                customer_id: formData.customer_id,
                service_type_id: formData.service_type_id,
                vehicle_class: formData.vehicle_class,
                vehicle_type_licence: formData.vehicle_type_licence,
                mdl_number: formData.mdl_number || null,
                renewal_date: formData.renewal_date || null,
                issue_date: formData.issue_date,
                expiry_date: formData.expiry_date || null,
                total_cost: formData.total_cost,
                notes: formData.notes || null,
                org_id: orgId,
            }])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async updateStatus(id: string, status: ServiceStatus): Promise<Service> {
        const supabase = getClient();
        const { data: existing, error: lookupError } = await supabase.from('v_services_overview').select('category').eq('s_id', id).single();
        if (lookupError) throw lookupError;
        const { data, error } = await supabase.from(existing.category === 'vehicle' ? 'vehicle_services' : 'document_services').update({ status }).eq('s_id', id).select().single();
        if (error) throw error;
        return data;
    },

    async delete(id: string): Promise<void> {
        const supabase = getClient();
        const { data: existing, error: lookupError } = await supabase.from('v_services_overview').select('category').eq('s_id', id).single();
        if (lookupError) throw lookupError;
        // .select() so a delete RLS silently filters to 0 rows is an error, not a fake success.
        const { data, error } = await supabase.from(existing.category === 'vehicle' ? 'vehicle_services' : 'document_services').delete().eq('s_id', id).select('s_id');
        if (error) throw error;
        if (!data?.length) throw new Error('Service not found or not permitted.');
    },
};

// =============================================
// DASHBOARD STATS
// =============================================

export const dashboardApi = {
    /**
     * Single RPC call returns all dashboard stats, charts, and breakdowns.
     * Replaces 7 separate queries — DB does all aggregation in one round-trip.
     */
    async getAllStats(): Promise<{
        stats: DashboardStats;
        serviceBreakdown: ServiceBreakdown[];
        statusBreakdown: StatusBreakdown[];
        revenueByMonth: MonthlyRevenue[];
    }> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const { data, error } = await supabase.rpc('get_dashboard_stats', { p_org_id: orgId });
        if (error) throw error;
        const result = data as {
            totalCustomers: number;
            totalVehicles: number;
            totalServices: number;
            totalRevenue: number;
            serviceBreakdown: Array<{ category: string; count: number }> | null;
            statusBreakdown: Array<{ status: string; count: number }> | null;
            revenueByMonth: Array<{ month: string; month_key: string; revenue: number }> | null;
        };
        return {
            stats: {
                totalCustomers: result.totalCustomers || 0,
                totalVehicles: result.totalVehicles || 0,
                totalServices: result.totalServices || 0,
                totalRevenue: result.totalRevenue || 0,
            },
            serviceBreakdown: result.serviceBreakdown || [],
            statusBreakdown: result.statusBreakdown || [],
            revenueByMonth: (result.revenueByMonth || []).map(r => ({ month: r.month, month_key: r.month_key, revenue: r.revenue })),
        };
    },

    // Reads the customers table directly: v_customer_dashboard counts vehicles and services
    // for EVERY customer before the LIMIT applies (~6.6s on a 5k-customer org, which times
    // out under RLS). The dashboard only needs name, contact and created_at.
    async getRecentCustomers(limit: number = 5): Promise<Customer[]> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const { data, error } = await supabase
            .from('customers')
            .select('*')
            .eq('org_id', orgId)
            .order('created_at', { ascending: false })
            .limit(limit);
        if (error) throw error;
        return data || [];
    },

    async getRecentServices(limit: number = 10): Promise<ServiceOverview[]> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const { data, error } = await supabase
            .from('v_services_overview')
            .select('*')
            .eq('org_id', orgId)
            .in('status', LIVE_STATUSES)
            .or(notLongExpired())
            .order('created_at', { ascending: false })
            .limit(limit);
        if (error) throw error;
        return data || [];
    },

    /**
     * kind 'upcoming' = still-active services expiring in the next N days;
     * kind 'expired' = lapsed within the last N days (active OR expired status —
     * bulk-imported rows often never got relabeled; completed/cancelled are
     * resolved and excluded). Paged: returns one page plus the exact total.
     */
    async getExpiringDocuments(
        filter: ExpiryFilter,
        opts: { limit?: number; offset?: number; search?: string; category?: ServiceCategory | 'all'; sort?: ExpirySort } = {},
    ): Promise<{ rows: ExpiringDocument[]; total: number }> {
        const supabase = getClient();
        const { limit = 25, offset = 0, search = '', category = 'all', sort = 'expiry-asc' } = opts;
        const orgId = await getOrgId();
        const today = new Date();
        const dayStr = (shift: number) => {
            const d = new Date();
            d.setDate(today.getDate() + shift);
            return isoDay(d);
        };

        let query = supabase
            .from('v_services_overview')
            .select('s_id, customer_id, customer_name, customer_mobile, service_name, category, expiry_date, vehicle_number, service_type_id, issue_date, total_cost, status, vehicle_id, vehicle_type, vehicle_class, vehicle_type_licence, mdl_number', { count: 'exact' })
            .eq('org_id', orgId)
            .not('expiry_date', 'is', null);

        query = filter.kind === 'expired'
            ? query.lt('expiry_date', dayStr(0)).gte('expiry_date', dayStr(-filter.days)).in('status', ['active', 'expired'])
            : query.gte('expiry_date', dayStr(0)).lte('expiry_date', dayStr(filter.days)).eq('status', 'active');

        if (category !== 'all') query = query.eq('category', category);
        const term = search.trim();
        if (term) {
            const pat = orIlike(term);
            query = query.or(`customer_name.ilike.${pat},customer_mobile.ilike.${pat},service_name.ilike.${pat},vehicle_number.ilike.${pat}`);
        }

        const [column, ascending] = ({
            'expiry-asc': ['expiry_date', true],
            'expiry-desc': ['expiry_date', false],
            name: ['customer_name', true],
            cost: ['total_cost', false],
        } as Record<ExpirySort, [string, boolean]>)[sort];
        const { data, error, count } = await query.order(column, { ascending }).order('s_id').range(offset, offset + limit - 1);
        if (error) throw error;

        const rows = (data || []).map((row: Omit<ExpiringDocument, 'days_remaining'>) => ({
            ...row,
            days_remaining: differenceInCalendarDays(new Date(row.expiry_date), today),
        }));
        return { rows, total: count ?? rows.length };
    },
};

// =============================================
// RENEW — build a prefilled "New Service" link from any existing
// service-shaped row (ServiceOverview or ExpiringDocument both qualify).
// =============================================

export interface RenewableService {
    s_id: string;
    customer_id: string;
    category: ServiceCategory;
    service_type_id: number;
    issue_date: string;
    expiry_date: string | null;
    total_cost: number;
    status: ServiceStatus;
    vehicle_id?: string | null;
    vehicle_number?: string | null;
    vehicle_type?: string | null;
    vehicle_class?: VehicleClass | null;
    vehicle_type_licence?: VehicleTypeLicence | null;
    mdl_number?: string | null;
}

// A renewal starts today and lasts as long as the service it replaces.
export function renewalDates(s: { issue_date: string; expiry_date: string | null }): { issueDate: string; expiryDate: string } {
    const issueDate = isoDay(new Date());
    if (!s.expiry_date) return { issueDate, expiryDate: '' };
    const durationMs = Math.max(new Date(s.expiry_date).getTime() - new Date(s.issue_date).getTime(), 0);
    return { issueDate, expiryDate: isoDay(new Date(Date.now() + durationMs)) };
}

export function buildRenewUrl(s: RenewableService): string {
    const { issueDate: todayStr, expiryDate: newExpiry } = renewalDates(s);

    const params = new URLSearchParams({
        customer: s.customer_id,
        category: s.category,
        serviceTypeId: String(s.service_type_id),
        issueDate: todayStr,
        expiryDate: newExpiry,
        cost: String(s.total_cost),
        renewOf: s.s_id,
        oldStatus: s.status,
    });
    if (s.category === 'vehicle') {
        if (s.vehicle_id) params.set('vehicleId', s.vehicle_id);
        if (s.vehicle_number) params.set('vehicleNumber', s.vehicle_number);
        if (s.vehicle_type) params.set('vehicleType', s.vehicle_type);
    } else {
        if (s.vehicle_class) params.set('vehicleClass', s.vehicle_class);
        if (s.vehicle_type_licence) params.set('vehicleTypeLicence', s.vehicle_type_licence);
        if (s.mdl_number) params.set('mdlNumber', s.mdl_number);
    }
    return `/dashboard/services/new?${params.toString()}`;
}

export type MonthlyMessages = { month: string; messages: number; people: number }; // month: YYYY-MM

export const reminderApi = {
    // WhatsApp reminder totals for the signed-in school, from a database function that has to be
    // applied by hand (supabase/get_message_stats.sql). Until it exists this throws, and the
    // Messages page says "not available yet" instead of showing 0.
    async getStats(): Promise<{ people: number; messages: number; monthly: MonthlyMessages[] }> {
        const { data, error } = await getClient().rpc('get_message_stats');
        if (error) throw error;
        if (!data || typeof data.people !== 'number' || typeof data.messages !== 'number') throw new Error('Unexpected message stats');
        return { people: data.people, messages: data.messages, monthly: Array.isArray(data.monthly) ? data.monthly : [] };
    },
};

// Read every row in pages of 1000 (the API limit).
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
    const PAGE = 1000;
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await page(from, from + PAGE - 1);
        if (error) throw error;
        out.push(...(data || []));
        if (!data || data.length < PAGE) return out;
    }
}

export const analyticsApi = {
    // Every service from `since` (YYYY-MM-DD) on, or all of them when omitted: its issue date and
    // service name. Same rows the dashboard "Services" total counts.
    async services(since?: string): Promise<{ date: string; name: string }[]> {
        const supabase = getClient();
        const orgId = await getOrgId();
        // service_records is a UNION view, so names are looked up here rather than embedded.
        const [types, rows] = await Promise.all([
            supabase.from('service_types').select('st_id,name'),
            allRows<{ issue_date: string; service_type_id: number }>((from, to) => {
                let q = supabase.from('service_records').select('issue_date,service_type_id').eq('org_id', orgId).not('issue_date', 'is', null);
                if (since) q = q.gte('issue_date', since);
                return q.order('issue_date').order('s_id').range(from, to);
            }),
        ]);
        if (types.error) throw types.error;
        const names = new Map(((types.data || []) as { st_id: number; name: string }[]).map(t => [t.st_id, t.name]));
        return rows.map(r => ({ date: r.issue_date, name: names.get(r.service_type_id) || 'Other' }));
    },

    // Local day each customer was added, from `since` (YYYY-MM-DD) on, or all of them.
    async customerDates(since?: string): Promise<string[]> {
        const supabase = getClient();
        const orgId = await getOrgId();
        const rows = await allRows<{ created_at: string }>((from, to) => {
            let q = supabase.from('customers').select('created_at').eq('org_id', orgId);
            if (since) q = q.gte('created_at', new Date(since + 'T00:00:00').toISOString());
            return q.order('created_at').order('c_id').range(from, to);
        });
        return rows.map(r => isoDay(new Date(r.created_at)));
    },
};
