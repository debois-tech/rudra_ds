'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import { customerApi, vehicleApi, serviceTypeApi, serviceApi, normPlate } from '@/lib/api';
import type {
  CustomerSearchResult,
  Vehicle,
  ServiceType,
  ServiceOverview,
  VehicleClass,
  VehicleTypeLicence,
  CartItem,
  VehicleServiceFormData,
  LicenceServiceFormData,
} from '@/lib/types';
import { Loader2, Search, User, Car, FileText, ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { getErrorMessage, logClientError } from '@/lib/error-message';
import { smoothReveal as reveal } from '@/lib/utils';
import { ServiceFormCard, type Category, type FormInitial } from './_components/service-form-card';
import { ServicesCart } from './_components/services-cart';

const withVehicles = <T extends object>(c: T, vehicles: Vehicle[]) => ({
  ...c,
  vehicles,
  vehicle_numbers: vehicles.map(v => v.v_number),
});

const LABEL_CLASS = 'text-xs uppercase font-bold tracking-wider text-slate-600';
const PLATE_CLASS = 'inline-flex items-center rounded border-2 border-slate-900 bg-white px-1.5 py-0.5 font-mono text-xs font-bold text-slate-900';
const PANEL_HEADER_CLASS = 'border-b-2 border-slate-100 px-5 py-3';
const PANEL_TITLE_CLASS = 'flex items-center gap-2 text-xl font-extrabold text-slate-900';

export default function NewServicePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-emerald-600 border-t-transparent" />
            <p className="text-sm text-slate-500">Loading service form...</p>
          </div>
        </div>
      }
    >
      <NewServicePageContent />
    </Suspense>
  );
}

function NewServicePageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const preselectedCustomerId = searchParams.get('customer');
  const renewOf = searchParams.get('renewOf');
  const paramString = searchParams.toString(); // value-stable dep for the renewal prefill effect

  // Customer card: name / mobile / car number double as both the
  // search-as-you-type query and the auto-create payload.
  const [custName, setCustName] = useState('');
  const [custMobile, setCustMobile] = useState('');
  const [custCarNumber, setCustCarNumber] = useState('');
  const [lastEdited, setLastEdited] = useState<'name' | 'mobile' | 'car' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; mobile?: string }>({});
  const [searchResults, setSearchResults] = useState<CustomerSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const creatingCustomerLock = useRef(false);

  // The stack: customer → category → cart
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSearchResult | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [loadingCategory, setLoadingCategory] = useState<Category | null>(null);
  const categoryLock = useRef(false);

  // Fetched once and reused: service types per category, and the customer's vehicles.
  const [typesByCategory, setTypesByCategory] = useState<Partial<Record<Category, ServiceType[]>>>({});
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
  // The customer's existing services, fetched once — the form matches expired ones against it.
  const [customerServices, setCustomerServices] = useState<ServiceOverview[] | null>(null);

  // Services Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [submittingCart, setSubmittingCart] = useState(false);

  const [formKey, setFormKey] = useState(0); // new key = fresh blank form
  const [renewal, setRenewal] = useState<{ id: string; initial: FormInitial } | null>(null);
  const formDirty = useRef(false);
  const categoryRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Preselected customer (skip for renewals — the effect below does its own fetch).
  useEffect(() => {
    if (!preselectedCustomerId || renewOf) return;
    const controller = new AbortController();
    Promise.all([
      customerApi.getByIdWithStats(preselectedCustomerId),
      vehicleApi.getByOwner(preselectedCustomerId),
    ]).then(([c, vehs]) => {
      if (!controller.signal.aborted && c) {
        setSelectedCustomer(withVehicles(c, vehs));
        if (vehs) setVehicles(vehs);
      }
    }).catch(() => { });
    return () => controller.abort();
  }, [preselectedCustomerId, renewOf]);

  // Renewal: customer, service types and vehicles load in parallel, and the
  // form opens prefilled from buildRenewUrl()'s query params.
  useEffect(() => {
    if (!renewOf || !preselectedCustomerId) return;
    const params = new URLSearchParams(paramString);
    const cat = params.get('category') as Category | null;
    if (!cat) return;
    let cancelled = false;
    (async () => {
      try {
        // Live services load too, so the form knows what this renewal replaces.
        const [customer, types, vehs, svcs] = await Promise.all([
          customerApi.getByIdWithStats(preselectedCustomerId),
          serviceTypeApi.getByCategory(cat),
          cat === 'vehicle' ? vehicleApi.getByOwner(preselectedCustomerId) : Promise.resolve(null),
          serviceApi.getByCustomer(preselectedCustomerId),
        ]);
        if (cancelled || !customer) return;
        const stId = params.get('serviceTypeId');
        setSelectedCustomer(withVehicles(customer, vehs || []));
        setTypesByCategory({ [cat]: types });
        if (vehs) setVehicles(vehs);
        setCustomerServices(svcs);
        // Old imported rows may have no vehicle_id — link them to the owner's car by plate.
        const plate = normPlate(params.get('vehicleNumber'));
        const matched = vehs?.find(v => v.v_id === params.get('vehicleId') || (plate && normPlate(v.v_number) === plate));
        setRenewal({
          id: renewOf,
          initial: {
            serviceTypeId: stId ? Number(stId) : undefined,
            vehicleId: matched?.v_id || params.get('vehicleId') || undefined,
            vehicleNumber: params.get('vehicleNumber') || undefined,
            vehicleType: params.get('vehicleType') || undefined,
            vehicleName: matched?.v_name || undefined,
            vehicleClass: (params.get('vehicleClass') as VehicleClass) || undefined,
            vehicleTypeLicence: (params.get('vehicleTypeLicence') as VehicleTypeLicence) || undefined,
            mdlNumber: params.get('mdlNumber') || undefined,
            issueDate: params.get('issueDate') || undefined,
            // expiry is deliberately not prefilled — it must be picked
            totalCost: params.get('cost') || undefined,
          },
        });
        setCategory(cat);
      } catch (error) {
        if (!cancelled) {
          console.error(error);
          toast.error('Failed to prefill renewal — fill the form manually.');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [renewOf, preselectedCustomerId, paramString]);

  // Scroll the newest card into view as the stack grows.
  useEffect(() => { if (selectedCustomer) reveal(categoryRef.current); }, [selectedCustomer]);
  useEffect(() => { if (category) reveal(formRef.current); }, [category, formKey]);

  // Search-as-you-type across whichever of the 3 fields the user is
  // actively editing — customerApi.search() already ORs name/mobile/
  // registration/plate server-side, so one query string covers all of it.
  useEffect(() => {
    if (!lastEdited) return;
    const value = lastEdited === 'name' ? custName : lastEdited === 'mobile' ? custMobile : custCarNumber;
    if (value.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const results = await customerApi.search(value.trim());
        if (!cancelled) setSearchResults(results);
      } catch (error) {
        if (!cancelled) console.error(error);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); setSearching(false); };
  }, [custName, custMobile, custCarNumber, lastEdited]);

  // While services are being saved, nothing else (nav included) can be clicked, focused or typed
  // into, and closing or reloading the tab asks first. The overlay below sits outside the inert app.
  useEffect(() => {
    if (!submittingCart) return;
    const app = document.querySelector<HTMLElement>('[data-road]');
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    if (app) app.inert = true;
    window.addEventListener('beforeunload', warn);
    return () => {
      if (app) app.inert = false;
      window.removeEventListener('beforeunload', warn);
    };
  }, [submittingCart]);

  // Existing customer picked from the dropdown — autofill everything else,
  // no re-typing.
  async function selectCustomer(customer: CustomerSearchResult) {
    let customerWithVehicles = customer;
    if (!customer.vehicle_numbers) {
      try {
        const vehs = await vehicleApi.getByOwner(customer.c_id);
        customerWithVehicles = withVehicles(customer, vehs);
        setVehicles(vehs);
      } catch (e) {
        console.error(e);
      }
    } else if (customer.vehicles && customer.vehicles.length > 0) {
      setVehicles(customer.vehicles);
    }
    setSelectedCustomer(customerWithVehicles);
    setSearchResults([]);
    setCustName(''); setCustMobile(''); setCustCarNumber('');
    setLastEdited(null);
    setFieldErrors({});
  }

  // No match selected — validate and auto-create the customer (+ vehicle if
  // a car number was given) the moment they move to the next step. No
  // separate "add customer" button/page needed.
  async function handleCreateAndNext() {
    if (creatingCustomerLock.current) return;
    const errors: typeof fieldErrors = {};
    if (custName.trim().length < 2) errors.name = 'Name must be at least 2 characters.';
    if (!/^[0-9]{10}$/.test(custMobile.trim())) errors.mobile = 'Mobile number must be exactly 10 digits.';
    const plate = custCarNumber.trim().toUpperCase();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    creatingCustomerLock.current = true;
    setCreatingCustomer(true);
    try {
      // Hard dedupe check — the search dropdown only helps if he notices it.
      // Mobile is the identity that matters; if it already exists, snap onto
      // that record instead of letting Next create a duplicate.
      const mobile = custMobile.trim();
      const existingByMobile = await customerApi.findByMobile(mobile);
      if (existingByMobile) {
        toast.error(`Mobile ${mobile} already belongs to ${existingByMobile.c_name} (${existingByMobile.c_registration_id}) — using that customer.`);
        await selectCustomer(existingByMobile);
        return;
      }
      if (plate) {
        const existingVehicle = await vehicleApi.getByNumber(plate);
        if (existingVehicle) {
          const owner = await customerApi.getByIdWithStats(existingVehicle.owner_id);
          if (owner) {
            toast.error(`Car ${plate} is already registered to ${owner.c_name} — using that customer.`);
            await selectCustomer(owner);
            return;
          }
        }
      }

      const { customer, vehicleErrors } = await customerApi.create(
        { c_name: custName.trim(), c_mobile: mobile },
        plate ? [{ v_number: plate, v_type: 'car' }] : undefined
      );
      vehicleErrors.forEach(msg => toast.warning(msg));
      toast.success(`Customer "${customer.c_name}" added! ID: ${customer.c_registration_id}`);
      // Freshly created — stats are known without a round-trip fetch.
      const initialVehs = plate && vehicleErrors.length === 0 ? [{ v_number: plate } as Vehicle] : [];
      setSelectedCustomer({
        ...withVehicles(customer, initialVehs),
        vehicle_count: initialVehs.length,
        service_count: 0,
        total_revenue: 0,
      });
      if (initialVehs.length > 0) {
        vehicleApi.getByOwner(customer.c_id).then(vehs => {
          setVehicles(vehs);
        }).catch(() => { });
      }
      setCustName(''); setCustMobile(''); setCustCarNumber('');
    } catch (error: unknown) {
      logClientError('create-customer', error, { mobile: custMobile });
      toast.error(getErrorMessage(error, 'Could not create customer.'));
    } finally {
      setCreatingCustomer(false);
      creatingCustomerLock.current = false;
    }
  }

  // Everything below the customer card is thrown away
  function changeCustomer() {
    setSelectedCustomer(null);
    setCategory(null);
    setCart([]);
    setVehicles(null);
    setCustomerServices(null);
    setRenewal(null);
    formDirty.current = false;
    setCustName(''); setCustMobile(''); setCustCarNumber('');
    setFieldErrors({});
  }

  // Pick a category: types (cached per category) and vehicles (once per
  // customer) load in parallel; the form card only appears once both are ready.
  async function selectCategory(cat: Category) {
    if (categoryLock.current || cat === category || !selectedCustomer) return;
    categoryLock.current = true;
    setLoadingCategory(cat);
    try {
      const [types, vehs, svcs] = await Promise.all([
        typesByCategory[cat] ?? serviceTypeApi.getByCategory(cat),
        cat === 'vehicle' && vehicles === null ? vehicleApi.getByOwner(selectedCustomer.c_id) : Promise.resolve(null),
        customerServices === null ? serviceApi.getByCustomer(selectedCustomer.c_id) : Promise.resolve(null),
      ]);
      setTypesByCategory(prev => ({ ...prev, [cat]: types }));
      if (vehs) setVehicles(vehs);
      if (svcs) setCustomerServices(svcs);
      setRenewal(null); // a prefilled renewal only applies to its own category
      formDirty.current = false;
      setFormKey(k => k + 1);
      setCategory(cat);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load service types — try again.');
    } finally {
      setLoadingCategory(null);
      categoryLock.current = false;
    }
  }

  // "Change category": drop the current form
  function changeCategory() {
    formDirty.current = false;
    setRenewal(null);
    setCategory(null);
    reveal(categoryRef.current);
  }

  // Cart operations
  function handleAddToCart(item: CartItem) {
    setCart(prev => {
      const existingIdx = prev.findIndex(i => i.id === item.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = item;
        toast.success(`Updated "${item.serviceName}" in cart`);
        return updated;
      }
      toast.success(`Added "${item.serviceName}" to cart!`);
      return [...prev, item];
    });
  }

  function handleUpdateCartItem(id: string, updates: Partial<CartItem>) {
    setCart(prev => prev.map(item => item.id === id ? { ...item, ...updates } : item));
  }

  function handleRemoveCartItem(id: string) {
    setCart(prev => {
      const item = prev.find(i => i.id === id);
      if (item) toast.info(`Removed "${item.serviceName}" from cart`);
      return prev.filter(i => i.id !== id);
    });
  }

  async function handleConfirmAndCreate() {
    if (!selectedCustomer) return;
    if (cart.length === 0) {
      toast.error('Your cart is empty.');
      return;
    }

    const noExpiry = cart.find(i => !i.expiryDate);
    if (noExpiry) {
      toast.error(`Pick an expiry date for "${noExpiry.serviceName}".`);
      return;
    }
    const noVehicle = cart.find(i => i.category === 'vehicle' && !i.vehicleId);
    if (noVehicle) {
      toast.error(`Select a vehicle for "${noVehicle.serviceName}".`);
      return;
    }

    setSubmittingCart(true);
    let saved = 0;
    try {
      for (const item of cart) {
        if (item.category === 'vehicle') {
          const payload: VehicleServiceFormData = {
            customer_id: selectedCustomer.c_id,
            service_type_id: item.serviceTypeId,
            vehicle_id: item.vehicleId,
            vehicle_type: item.vehicleType || 'car',
            vehicle_number: item.vehicleNumber || '',
            issue_date: item.issueDate,
            expiry_date: item.expiryDate || undefined,
            total_cost: item.totalCost,
            notes: item.notes,
          };
          const created = await serviceApi.createVehicleService(payload);
          if (created.supersedeFailed) toast.warning(`"${item.serviceName}" saved, but the previous record could not be marked completed.`);
        } else {
          const payload: LicenceServiceFormData = {
            customer_id: selectedCustomer.c_id,
            service_type_id: item.serviceTypeId,
            vehicle_class: item.vehicleClass || 'NT',
            vehicle_type_licence: item.vehicleTypeLicence || 'LMV',
            mdl_number: item.mdlNumber,
            issue_date: item.issueDate,
            expiry_date: item.expiryDate || undefined,
            total_cost: item.totalCost,
            notes: item.notes,
          };
          await serviceApi.createLicenceService(payload);
        }

        // If this service was a renewal of an existing service, mark the previous record completed
        if (item.renewOfId) {
          try {
            await serviceApi.updateStatus(item.renewOfId, 'completed');
          } catch (e) {
            console.error('Failed to mark previous service as completed', e);
          }
        }

        // Saved items leave the cart right away, so a retry after a failure
        // can't create them twice.
        saved++;
        setCart(prev => prev.filter(i => i.id !== item.id));
      }

      toast.success(`Successfully created ${saved} service${saved > 1 ? 's' : ''}!`);
      formDirty.current = false;
      goBack();
    } catch (err: unknown) {
      logClientError('create-cart-services', err, { customerId: selectedCustomer.c_id });
      // Items saved before the failure are now live records — refresh so the form says Renew, not New.
      if (saved > 0) serviceApi.getByCustomer(selectedCustomer.c_id).then(setCustomerServices).catch(() => { });
      toast.error(`${saved > 0 ? `${saved} saved, the rest are still in your cart. ` : ''}${getErrorMessage(err, 'Failed to create services. Please try again.')}`);
    } finally {
      setSubmittingCart(false);
    }
  }

  // Back lands wherever the user came from (customer profile, customers list,
  // services list). With no history to go back to (new tab), fall back to the
  // customer's profile if one is preselected, else the services list.
  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push(preselectedCustomerId ? `/dashboard/customers/${preselectedCustomerId}` : '/dashboard/services/overview');
  }

  function exit() {
    if (cart.length > 0 && !confirm('You have unsaved services in your cart. Discard and leave?')) return;
    if (formDirty.current && !confirm('Discard the unsaved service?')) return;
    goBack();
  }

  const types = category ? typesByCategory[category] : undefined;

  const CATEGORIES: { key: Category; label: string; hint: string; Icon: typeof Car; icon: string }[] = [
    { key: 'vehicle', label: 'Vehicle Service', hint: 'Fitness, Tax, PUC, Permit, etc.', Icon: Car, icon: 'bg-amber-400 text-slate-900' },
    { key: 'licence', label: 'Licence Service', hint: 'New DL, Learning, Renewal, etc.', Icon: FileText, icon: 'bg-emerald-600 text-white' },
  ];

  const isCartActive = cart.length > 0 && !!selectedCustomer;
  // The cart can hold services for several vehicles, so name the one vehicle or count them.
  const cartPlates = [...new Set(cart.map(c => c.vehicleNumber).filter(Boolean))];
  const cartSubtitle = cartPlates.length === 1 ? `Vehicle: ${cartPlates[0]}` : cartPlates.length > 1 ? `${cartPlates.length} vehicles` : undefined;

  return (
    <div className={`transition-all duration-300 pb-24 ${isCartActive ? 'max-w-7xl mx-auto' : 'max-w-3xl mx-auto'}`}>
      <div className={isCartActive ? 'grid grid-cols-1 lg:grid-cols-[1fr_390px] xl:grid-cols-[1fr_430px] gap-6 items-start' : 'space-y-5'}>
        {/* Left Column / Main flow */}
        <div className="space-y-5">
          <PageHeader
            title="New Service"
            subtitle={cart.length > 0 ? `${cart.length} service${cart.length > 1 ? 's' : ''} in cart` : 'Issue a new service to a customer'}
            back={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Back to services"
                onClick={exit}
                className="road-sign-btn h-10 w-10 shrink-0 rounded-full focus-visible:ring-slate-900"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            }
          />

          {/* Selected customer banner */}
          {selectedCustomer && (
            <div className="stack-in road-panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4">
              <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
                <div className="h-12 w-12 shrink-0 rounded-full border-2 border-slate-900 bg-white flex items-center justify-center font-[family-name:var(--font-road-cond)] text-2xl font-extrabold text-slate-900 mt-0.5 sm:mt-0">
                  {selectedCustomer.c_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-[family-name:var(--font-road-cond)] text-xl font-extrabold leading-tight text-slate-900 truncate">{selectedCustomer.c_name}</p>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
                    {selectedCustomer.c_mobile} · {selectedCustomer.c_registration_id}
                  </p>
                  {((selectedCustomer.vehicle_numbers && selectedCustomer.vehicle_numbers.length > 0) || (vehicles && vehicles.length > 0)) && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <Car className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                      {[...new Set([
                        ...(selectedCustomer.vehicle_numbers || []),
                        ...(vehicles?.map(v => v.v_number.trim().toUpperCase()) || []),
                      ])].map((vNum) => (
                        <span key={vNum} className={PLATE_CLASS}>
                          {vNum}
                        </span>
                      ))}
                    </div>
                  )}
                  {cart.length > 0 && (
                    <p className="mt-2 text-xs font-medium text-slate-500">
                      Customer is locked while the cart has services. Remove them or create the services to switch.
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={cart.length > 0}
                className="shrink-0 rounded-[10px] border-2 border-slate-300 font-bold text-slate-900 hover:border-slate-900 self-start sm:self-center"
                onClick={changeCustomer}
              >
                Change Customer
              </Button>
            </div>
          )}

          {/* Step 1: Customer details */}
          {!selectedCustomer && (
            <section className="road-panel overflow-hidden">
              <div className={PANEL_HEADER_CLASS}>
                <h2 className={PANEL_TITLE_CLASS}><User className="h-5 w-5 text-emerald-600" /> Customer Details</h2>
              </div>
              <div className="p-4 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className={LABEL_CLASS}>Full Name <span className="text-red-500">*</span></label>
                    <div className="relative mt-2">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        placeholder="e.g. Rahul Sharma"
                        value={custName}
                        onChange={e => { setCustName(e.target.value); setLastEdited('name'); }}
                        className="pl-11 h-12 rounded-[10px] text-base"
                        autoFocus
                      />
                    </div>
                    {fieldErrors.name && <p className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.name}</p>}
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Mobile Number <span className="text-red-500">*</span></label>
                    <div className="relative mt-2">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        placeholder="9876543210"
                        maxLength={10}
                        value={custMobile}
                        onChange={e => { setCustMobile(e.target.value.replace(/\D/g, '').slice(0, 10)); setLastEdited('mobile'); }}
                        className="pl-11 h-12 rounded-[10px] text-base"
                      />
                    </div>
                    {fieldErrors.mobile && <p className="text-xs font-medium text-red-600 mt-1.5">{fieldErrors.mobile}</p>}
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Car Number <span className="text-slate-400 normal-case font-normal">(optional)</span></label>
                  <div className="relative mt-2">
                    <Car className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="MH14EP4332"
                      value={custCarNumber}
                      onChange={e => { setCustCarNumber(e.target.value.toUpperCase()); setLastEdited('car'); }}
                      className="pl-11 h-12 rounded-[10px] text-base uppercase"
                    />
                  </div>
                </div>

                {searching && <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-emerald-600" /></div>}
                {searchResults.length > 0 && (
                  <div className="border-2 border-slate-300 rounded-xl divide-y divide-slate-100 max-h-72 overflow-y-auto overflow-x-hidden bg-white">
                    {searchResults.map(c => (
                      <button
                        key={c.c_id}
                        type="button"
                        className="w-full flex items-start sm:items-center justify-between p-3.5 sm:p-4 hover:bg-amber-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600 transition-colors text-left group gap-3.5"
                        onClick={() => selectCustomer(c)}
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                          <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100 group-hover:bg-amber-400 flex items-center justify-center text-slate-900 font-bold border border-slate-200 transition-colors mt-0.5 sm:mt-0">
                            {c.c_name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                              <p className="font-bold text-slate-900">{c.c_name}</p>
                              <span className="text-xs font-medium text-slate-500 uppercase tracking-widest">{c.c_mobile}</span>
                            </div>
                            {c.vehicle_numbers && c.vehicle_numbers.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <Car className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                                {c.vehicle_numbers.map((vNum) => (
                                  <span key={vNum} className={PLATE_CLASS}>
                                    {vNum}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500 mt-1 italic">No vehicles registered</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0 self-start sm:self-center">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[11px] font-bold uppercase tracking-wider group-hover:bg-white transition-colors">
                            {c.service_count} services
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  className="w-full h-11 rounded-[10px] text-base"
                  disabled={creatingCustomer}
                  onClick={handleCreateAndNext}
                >
                  {creatingCustomer ? <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Saving...</> : 'Next'}
                </Button>
              </div>
            </section>
          )}

          {/* Category — stays on screen with choice highlighted */}
          {selectedCustomer && (
            <div ref={categoryRef} className="stack-in scroll-mt-20">
              <section className="road-panel overflow-hidden">
                <div className={PANEL_HEADER_CLASS}>
                  <h2 className={PANEL_TITLE_CLASS}>Service Category</h2>
                  <p className="text-sm text-slate-500">What type of service does the customer need?</p>
                </div>
                <div className="p-4 sm:p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {CATEGORIES.map(c => (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={category === c.key}
                        disabled={loadingCategory !== null}
                        onClick={() => selectCategory(c.key)}
                        className={`flex items-center gap-4 p-4 text-left border-2 rounded-2xl transition-all duration-150 motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:pointer-events-none disabled:opacity-60 ${category === c.key ? 'border-slate-900 bg-amber-50' : 'border-slate-200 bg-white hover:border-slate-900 hover:shadow-md'}`}
                      >
                        <div className={`h-12 w-12 shrink-0 rounded-full flex items-center justify-center ${c.icon}`}>
                          {loadingCategory === c.key ? <Loader2 className="h-6 w-6 animate-spin" /> : <c.Icon className="h-6 w-6" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-[family-name:var(--font-road-cond)] text-xl font-extrabold leading-tight text-slate-900">{c.label}</p>
                          <p className="text-sm font-medium text-slate-500">{c.hint}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Current service form */}
          {selectedCustomer && category && types && (
            <div ref={formRef} className="stack-in scroll-mt-28">
              <ServiceFormCard
                key={formKey}
                customer={selectedCustomer}
                category={category}
                serviceTypes={types}
                vehicles={vehicles ?? []}
                services={customerServices ?? []}
                initial={renewal?.initial}
                renewal={renewal ? { id: renewal.id } : undefined}
                cart={cart}
                onAddToCart={handleAddToCart}
                onVehicleAdded={(newV) => setVehicles(prev => [newV, ...(prev || [])])}
                onChangeCategory={changeCategory}
                onBack={exit}
                onDirty={() => { formDirty.current = true; }}
              />
            </div>
          )}
        </div>

        {/* Right Column: Sticky Amazon-style Cart (Docked below headers, scrollable items inside) */}
        {isCartActive && selectedCustomer && (
          <div className="sticky top-[86px] self-start">
            <ServicesCart
              cart={cart}
              customer={selectedCustomer}
              subtitle={cartSubtitle}
              onUpdateItem={handleUpdateCartItem}
              onRemoveItem={handleRemoveCartItem}
              onConfirmAndCreate={handleConfirmAndCreate}
              submitting={submittingCart}
            />
          </div>
        )}
      </div>
      {submittingCart && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4" role="alertdialog" aria-modal="true" aria-label="Saving services">
          <div className="road-panel flex w-full max-w-xs flex-col items-center gap-3 p-6 text-center">
            <div aria-hidden="true" className="w-44 overflow-hidden rounded-md">
              <div className="rail-x h-1.5" />
              <div className="lane-x road-loader h-8" />
              <div className="rail-x h-1.5" />
            </div>
            <p className="text-base font-bold text-slate-900">Saving services…</p>
            <p className="text-sm text-slate-500">Please wait and keep this page open.</p>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

