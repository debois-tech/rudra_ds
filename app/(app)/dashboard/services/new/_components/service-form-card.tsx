'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { vehicleApi, normPlate } from '@/lib/api';
import type { CustomerDashboardView, Vehicle, ServiceType, ServiceOverview, VehicleClass, VehicleTypeLicence, CartItem } from '@/lib/types';
import { Loader2, Car, FileText, Check, RefreshCw, Plus, Lock, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { toast } from 'sonner';
import { getErrorMessage, logClientError } from '@/lib/error-message';
import { isoDay } from '@/lib/utils';

export type Category = 'vehicle' | 'licence';

export interface FormInitial {
  serviceTypeId?: number;
  vehicleId?: string;
  vehicleNumber?: string;
  vehicleType?: string;
  vehicleName?: string;
  vehicleClass?: VehicleClass;
  vehicleTypeLicence?: VehicleTypeLicence;
  mdlNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  totalCost?: string;
}

const VEHICLE_CLASSES: VehicleClass[] = ['NT', 'Transport', 'Conductor'];
const VEHICLE_TYPE_LICENCE: VehicleTypeLicence[] = [
  '3W-TR', 'Others', 'MCWOG', 'MCWG', 'LMV', 'TRACTOR',
  'FLIFT', 'LDRXCV', 'INVCGZ', 'TRANS', 'PSVBUS', 'CNEQP', 'LMV-TR', 'CONDUCTOR'
];

const today = () => isoDay(new Date());

function parseCost(raw: string): number {
  const parsed = parseFloat(raw.replace(/[^0-9.]/g, ''));
  return isNaN(parsed) ? 0 : Math.round(parsed * 100) / 100;
}

const LABEL_CLASS = 'text-xs uppercase font-bold tracking-wider text-slate-600';
const FIELD_LABEL_CLASS = `${LABEL_CLASS} block mb-1`;
const SELECT_CLASS = 'flex h-9 w-full rounded-[10px] border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

interface Props {
  customer: CustomerDashboardView;
  category: Category;
  serviceTypes: ServiceType[];
  vehicles: Vehicle[];
  services: ServiceOverview[];
  initial?: FormInitial;
  renewal?: { id: string };
  cart: CartItem[];
  onAddToCart: (item: CartItem) => void;
  onVehicleAdded?: (newVehicle: Vehicle) => void;
  onChangeCategory: () => void;
  onBack: () => void;
  onDirty: () => void;
}

export function ServiceFormCard({
  customer,
  category,
  serviceTypes,
  vehicles,
  services,
  initial,
  renewal,
  cart,
  onAddToCart,
  onVehicleAdded,
  onChangeCategory,
  onBack,
  onDirty,
}: Props) {
  const [localVehicles, setLocalVehicles] = useState<Vehicle[]>(vehicles);
  useEffect(() => { setLocalVehicles(vehicles); }, [vehicles]);
  const [addingVehicle, setAddingVehicle] = useState(false);

  // A single car on file is pre-selected
  const onlyVehicle = category === 'vehicle' && !initial?.vehicleNumber && vehicles.length === 1 ? vehicles[0] : null;

  const [vehicleId, setVehicleId] = useState(initial?.vehicleId || onlyVehicle?.v_id || '');
  const [vehicleType, setVehicleType] = useState(initial?.vehicleType || onlyVehicle?.v_type || '');
  const [vehicleNumber, setVehicleNumber] = useState(initial?.vehicleNumber || onlyVehicle?.v_number || '');
  const [vehicleName, setVehicleName] = useState(initial?.vehicleName || onlyVehicle?.v_name || '');

  // Active expanded service configuration
  const [expandedServiceId, setExpandedServiceId] = useState<number | null>(null);
  const [formIssueDate, setFormIssueDate] = useState<string>(today());
  const [formExpiryDate, setFormExpiryDate] = useState<string>('');
  const [formCost, setFormCost] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formVehicleClass, setFormVehicleClass] = useState<VehicleClass>(initial?.vehicleClass || 'NT');
  const [formLicenceType, setFormLicenceType] = useState<VehicleTypeLicence>(initial?.vehicleTypeLicence || 'LMV');
  const [formMdlNumber, setFormMdlNumber] = useState<string>(initial?.mdlNumber || '');

  // Pre-expand if initial specified (e.g. renewal from overview)
  useEffect(() => {
    if (initial?.serviceTypeId) {
      setExpandedServiceId(initial.serviceTypeId);
      if (initial.issueDate) setFormIssueDate(initial.issueDate);
      if (initial.expiryDate) setFormExpiryDate(initial.expiryDate);
      if (initial.totalCost) setFormCost(initial.totalCost);
      if (initial.vehicleClass) setFormVehicleClass(initial.vehicleClass);
      if (initial.vehicleTypeLicence) setFormLicenceType(initial.vehicleTypeLicence);
      if (initial.mdlNumber) setFormMdlNumber(initial.mdlNumber);
    }
  }, [initial]);

  // No argument clears the selection.
  function pickVehicle(v?: Vehicle) {
    setVehicleId(v?.v_id || '');
    setVehicleNumber(v?.v_number || '');
    setVehicleType(v ? v.v_type || 'car' : '');
    setVehicleName(v?.v_name || '');
  }

  async function handleAddVehicle() {
    const plate = vehicleNumber.trim().toUpperCase();
    if (!plate) {
      toast.error('Please enter a vehicle number');
      return;
    }
    const type = vehicleType.trim() || 'car';
    const name = vehicleName.trim() || undefined;

    const existing = localVehicles.find(v => v.v_number.toUpperCase() === plate);
    if (existing) {
      pickVehicle(existing);
      toast.info(`Vehicle ${plate} is already registered — selected.`);
      onDirty();
      return;
    }

    setAddingVehicle(true);
    try {
      const created = await vehicleApi.create({
        owner_id: customer.c_id,
        v_number: plate,
        v_type: type,
        v_name: name,
      });
      toast.success(`Vehicle ${created.v_number} added!`);
      const updated = [created, ...localVehicles];
      setLocalVehicles(updated);
      onVehicleAdded?.(created);
      pickVehicle(created);
      onDirty();
    } catch (err: unknown) {
      logClientError('add-vehicle-inline', err, { customerId: customer.c_id, plate });
      toast.error(getErrorMessage(err, 'Failed to add vehicle.'));
    } finally {
      setAddingVehicle(false);
    }
  }

  function handleToggleExpand(st: ServiceType, exists: boolean, existingRecord?: ServiceOverview, cartItem?: CartItem) {
    if (expandedServiceId === st.st_id) {
      setExpandedServiceId(null);
      return;
    }

    if (cartItem) {
      fillForm(cartItem.issueDate, cartItem.expiryDate, String(cartItem.totalCost), cartItem.notes || '',
        cartItem.vehicleClass, cartItem.vehicleTypeLicence, cartItem.mdlNumber);
    } else if (exists && existingRecord) {
      // Expiry starts empty on purpose: it has to be picked, not inherited.
      fillForm(today(), '', String(existingRecord.total_cost), '',
        existingRecord.vehicle_class, existingRecord.vehicle_type_licence, existingRecord.mdl_number);
    } else {
      fillForm(today(), '', '', '');
    }

    setExpandedServiceId(st.st_id);
  }

  // Licence fields only apply to the licence category; missing ones fall back to defaults.
  function fillForm(issue: string, expiry: string, cost: string, notes: string,
    vClass?: VehicleClass | null, licType?: VehicleTypeLicence | null, mdl?: string | null) {
    setFormIssueDate(issue);
    setFormExpiryDate(expiry);
    setFormCost(cost);
    setFormNotes(notes);
    if (category === 'licence') {
      setFormVehicleClass(vClass || 'NT');
      setFormLicenceType(licType || 'LMV');
      setFormMdlNumber(mdl || '');
    }
  }

  function handleAddToCart(st: ServiceType, exists: boolean, existingRecord?: ServiceOverview) {
    const cost = parseCost(formCost);
    if (cost <= 0) {
      toast.error('Please enter a valid cost');
      return;
    }
    if (!formIssueDate) {
      toast.error('Please select an issue date');
      return;
    }
    if (!formExpiryDate) {
      toast.error('Please select an expiry date');
      return;
    }
    if (formExpiryDate < formIssueDate) {
      toast.error('Expiry date cannot be before the issue date');
      return;
    }
    if (category === 'vehicle' && !vehicleId) {
      toast.error('Please select a vehicle');
      return;
    }

    const isRenewal = exists && !!existingRecord;
    const cartItemId = `st_${st.st_id}_${category === 'vehicle' ? (vehicleId || plate) : 'licence'}`;

    const item: CartItem = {
      id: cartItemId,
      serviceTypeId: st.st_id,
      serviceName: st.name,
      category,
      isRenewal,
      renewOfId: isRenewal ? existingRecord.s_id : (renewal ? renewal.id : undefined),
      issueDate: formIssueDate,
      expiryDate: formExpiryDate,
      totalCost: cost,
      notes: formNotes.trim() || undefined,
      vehicleId: category === 'vehicle' ? (vehicleId || undefined) : undefined,
      vehicleNumber: category === 'vehicle' ? vehicleNumber : undefined,
      vehicleType: category === 'vehicle' ? vehicleType : undefined,
      vehicleName: category === 'vehicle' ? vehicleName : undefined,
      vehicleClass: category === 'licence' ? formVehicleClass : undefined,
      vehicleTypeLicence: category === 'licence' ? formLicenceType : undefined,
      mdlNumber: category === 'licence' ? formMdlNumber.trim() || undefined : undefined,
    };

    onAddToCart(item);
    setExpandedServiceId(null);
    onDirty();
  }

  const vehicleFields = [
    { label: <>Vehicle Number <span className="text-red-500">*</span></>, value: vehicleNumber, set: (s: string) => setVehicleNumber(s.toUpperCase()), placeholder: 'e.g. MH12AB1234', required: true, upper: true },
    { label: <>Vehicle Type <span className="text-red-500">*</span></>, value: vehicleType, set: setVehicleType, placeholder: 'e.g. Car, Bike, Truck', required: true, upper: false },
    { label: <>Vehicle Name <span className="text-slate-400 normal-case font-normal">(optional)</span></>, value: vehicleName, set: setVehicleName, placeholder: 'e.g. Swift, Pulsar, Activa', required: false, upper: false },
  ];

  const plate = vehicleNumber.trim().toUpperCase();
  const vehicleChosen = category === 'licence' || !!vehicleId;

  return (
    <div className="space-y-4">
      {/* ── CARD 1: Vehicles Card (or Licence info) ── */}
      <section className="road-panel overflow-hidden">
        <div className="border-b-2 border-slate-100 px-5 py-3">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
            {category === 'vehicle' ? <Car className="h-5 w-5 text-emerald-600" /> : <FileText className="h-5 w-5 text-emerald-600" />}
            <span>{category === 'vehicle' ? 'Vehicles' : 'Licence Details'}</span>
          </h2>
        </div>
        <div className="p-4 sm:p-5 space-y-4">
          {category === 'vehicle' && (
            <>
              {/* 1. Customer's Registered Vehicles (listed first) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Customer&apos;s Registered Vehicles:
                  </span>
                  {localVehicles.length > 0 && !vehicleId && (
                    <span className="text-xs text-slate-500 font-medium">Click a vehicle to select</span>
                  )}
                </div>

                {localVehicles.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {localVehicles.map((v, idx) => {
                      const isSelected = vehicleId === v.v_id || (!vehicleId && vehicleNumber.trim() && v.v_number.toUpperCase() === vehicleNumber.trim().toUpperCase());
                      const displayName = v.v_name || v.v_type || 'Vehicle';
                      return (
                        <button
                          key={v.v_id || `${v.v_number}-${idx}`}
                          type="button"
                          onClick={() => {
                            pickVehicle(isSelected ? undefined : v);
                            onDirty();
                          }}
                          aria-pressed={!!isSelected}
                          className={`inline-flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                            isSelected ? 'border-slate-900 bg-amber-400' : 'border-slate-300 bg-white hover:border-slate-900'
                          }`}
                        >
                          <Car className={`h-3.5 w-3.5 ${isSelected ? 'text-slate-900' : 'text-slate-400'}`} />
                          <span className="font-mono text-sm font-bold tracking-tight">{v.v_number}</span>
                          <span className={isSelected ? 'font-normal' : 'text-slate-500 font-normal'}>
                            ({displayName})
                          </span>
                          {isSelected && <Check className="h-3.5 w-3.5 ml-0.5 stroke-[2.5]" />}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No registered vehicles on record for this customer.</p>
                )}
              </div>

              {/* 2. Add New Vehicle / Selected Vehicle */}
              <div className={`p-4 rounded-xl border-2 space-y-3 transition-colors ${
                vehicleId ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {vehicleId ? 'Selected Vehicle' : 'Add New Vehicle'}
                    </span>
                    {vehicleId ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600 text-white">
                        <Check className="h-3 w-3 stroke-[2.5]" /> Selected
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Enter plate, type, and name below</span>
                    )}
                  </div>
                  {vehicleId && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        pickVehicle();
                        onDirty();
                      }}
                      className="h-7 rounded-[10px] text-xs font-bold text-slate-700 hover:text-slate-900"
                    >
                      Change Vehicle
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {vehicleFields.map(f => (
                    <div key={f.placeholder}>
                      <div className="flex items-center justify-between">
                        <label className={LABEL_CLASS}>{f.label}</label>
                        {vehicleId && (
                          <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-0.5">
                            <Lock className="h-2.5 w-2.5" /> Locked
                          </span>
                        )}
                      </div>
                      <Input
                        value={f.value}
                        onChange={e => {
                          if (vehicleId) return;
                          f.set(e.target.value);
                        }}
                        placeholder={f.placeholder}
                        required={f.required}
                        readOnly={!!vehicleId}
                        className={`mt-1.5 h-10 rounded-[10px] ${f.upper ? 'uppercase ' : ''}font-semibold text-sm transition-colors ${
                          // bg needs ! — the road theme forces inputs white
                          vehicleId ? 'bg-slate-100! text-slate-700 cursor-not-allowed select-none shadow-none' : ''
                        }`}
                      />
                    </div>
                  ))}
                </div>

                {!vehicleId && (
                  <div className="flex items-center justify-end pt-1">
                    <Button
                      type="button"
                      disabled={addingVehicle || !vehicleNumber.trim()}
                      onClick={handleAddVehicle}
                      className="h-9 px-4 rounded-[10px] gap-1.5 cursor-pointer"
                    >
                      {addingVehicle ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5 stroke-[2.5]" />}
                      <span>Add Vehicle</span>
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}

          {category === 'licence' && (
            <p className="text-xs text-slate-500 font-medium">Select a service below to configure licence service details.</p>
          )}
        </div>
      </section>

      {/* ── CARD 2: Services Card (Fitting on screen without extra scrolling, 2-column grid, tap to expand) ── */}
      {vehicleChosen && (
        <section className="road-panel overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b-2 border-slate-100 px-5 py-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
                <FileText className="h-5 w-5 text-emerald-600" />
                <span>Services</span>
              </h2>
              <p className="text-xs text-slate-500">Tap any service to view or configure details</p>
            </div>
            <span className="shrink-0 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
              {serviceTypes.length} {serviceTypes.length === 1 ? 'service' : 'services'}
            </span>
          </div>

          <div className="p-4 space-y-3.5">
            {/* 2-Column Grid of Services */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {serviceTypes.map(st => {
                // One live service per vehicle + type: if there is one, the only
                // option is Renew. `services` is live-only; the latest expiry wins.
                const existingRecord = services
                  .filter(s =>
                    s.service_type_id === st.st_id &&
                    (category === 'licence' || (
                      (vehicleId && s.vehicle_id === vehicleId) ||
                      (plate && normPlate(s.vehicle_number) === normPlate(plate))
                    ))
                  )
                  .sort((a, b) => (b.expiry_date || '').localeCompare(a.expiry_date || ''))[0];
                // A cart item belongs to its vehicle: PUC for car A is not "in cart" for car B.
                const cartItem = cart.find(c => c.serviceTypeId === st.st_id && (category === 'licence' || c.vehicleId === vehicleId));
                const inCart = !!cartItem;
                const isExpanded = expandedServiceId === st.st_id;
                const exists = !!existingRecord;

                return (
                  <div
                    key={st.st_id}
                    onClick={() => handleToggleExpand(st, exists, existingRecord, cartItem)}
                    className={`rounded-xl border-2 overflow-hidden transition-all duration-150 cursor-pointer ${
                      isExpanded
                        ? 'md:col-span-2 border-slate-900 bg-white'
                        : `motion-safe:hover:-translate-y-0.5 hover:shadow-md ${inCart ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-900'}`
                    }`}
                  >
                    {/* Main Service Row (Tapping anywhere expands or collapses) */}
                    <div className="flex items-center justify-between p-3 gap-2.5">
                      {/* Left: Icon & Name */}
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 text-slate-900">
                          {category === 'vehicle' ? <Car className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-bold text-slate-900 text-base truncate">
                              {st.name}
                            </h3>
                            {inCart && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white">
                                <Check className="h-2.5 w-2.5 stroke-[2.5]" /> In Cart
                              </span>
                            )}
                          </div>
                          {/* Previous Record Details */}
                          {exists && existingRecord ? (
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                              Exp: {existingRecord.expiry_date ? format(new Date(existingRecord.expiry_date), 'dd MMM yy') : 'None'} · ₹{existingRecord.total_cost}
                              {existingRecord.expiry_date && existingRecord.expiry_date < today() ? (
                                <span className="text-red-600 font-bold ml-1">· Overdue</span>
                              ) : (
                                <span className="text-emerald-700 font-semibold ml-1">· Active</span>
                              )}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-500 italic mt-0.5">No previous record</p>
                          )}
                        </div>
                      </div>

                      {/* Right: Action Button */}
                      <div className="shrink-0 flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                        {isExpanded ? (
                          // While the card is open the action button becomes a status label, not a control.
                          (cartItem ? cartItem.isRenewal : exists) ? (
                            <span role="status" className="inline-flex h-8 select-none items-center gap-1.5 rounded-[10px] border-2 border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-700">
                              <RefreshCw className="h-3 w-3" aria-hidden />
                              Renewing
                            </span>
                          ) : (
                            <span role="status" className="inline-flex h-8 select-none items-center gap-1.5 rounded-[10px] border-2 border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-700">
                              <Plus className="h-3 w-3" aria-hidden />
                              New service
                            </span>
                          )
                        ) : inCart ? (
                          <button
                            type="button"
                            onClick={() => handleToggleExpand(st, exists, existingRecord, cartItem)}
                            className="h-8 px-3 rounded-[10px] border-2 border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors cursor-pointer"
                          >
                            In Cart
                          </button>
                        ) : exists ? (
                          <button
                            type="button"
                            onClick={() => handleToggleExpand(st, true, existingRecord)}
                            className="h-8 px-3 rounded-[10px] border-2 border-slate-900 bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Renew</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleExpand(st, false)}
                            className="h-8 px-3 rounded-[10px] border-2 border-slate-900 bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            <span>New</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expanding Detail Filling Card (Minimized top gap & padding) */}
                    {isExpanded && (
                      <div
                        onClick={e => e.stopPropagation()}
                        className="border-t-2 border-slate-200 bg-slate-50 p-3 space-y-2.5 cursor-default"
                      >
                        {/* Licence specific fields */}
                        {category === 'licence' && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className={FIELD_LABEL_CLASS}>
                                Vehicle Class <span className="text-red-500">*</span>
                              </label>
                              <select
                                value={formVehicleClass}
                                onChange={e => setFormVehicleClass(e.target.value as VehicleClass)}
                                className={SELECT_CLASS}
                              >
                                {VEHICLE_CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className={FIELD_LABEL_CLASS}>
                                Licence Type <span className="text-red-500">*</span>
                              </label>
                              <select
                                value={formLicenceType}
                                onChange={e => setFormLicenceType(e.target.value as VehicleTypeLicence)}
                                className={SELECT_CLASS}
                              >
                                {VEHICLE_TYPE_LICENCE.map(t => <option key={t} value={t}>{t}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className={FIELD_LABEL_CLASS}>
                                MDL / App No.
                              </label>
                              <Input
                                value={formMdlNumber}
                                onChange={e => setFormMdlNumber(e.target.value)}
                                placeholder="e.g. DL-123456"
                                className="h-9 rounded-[10px] text-sm"
                              />
                            </div>
                          </div>
                        )}

                        {/* Dates and Cost */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className={FIELD_LABEL_CLASS}>
                              Issue Date <span className="text-red-500">*</span>
                            </label>
                            <DateTimePicker
                              value={formIssueDate}
                              onChange={d => {
                                setFormIssueDate(d);
                                // An expiry now before the issue date is cleared, not silently rewritten.
                                if (formExpiryDate && formExpiryDate < d) {
                                  setFormExpiryDate('');
                                }
                              }}
                              className="h-9 text-xs"
                            />
                          </div>

                          <div>
                            <label className={FIELD_LABEL_CLASS}>
                              Expiry Date <span className="text-red-500">*</span>
                            </label>
                            <DateTimePicker
                              value={formExpiryDate}
                              onChange={setFormExpiryDate}
                              minDate={formIssueDate}
                              required
                              invalid={!formExpiryDate}
                              className="h-9 text-xs"
                            />
                          </div>

                          <div>
                            <label className={FIELD_LABEL_CLASS}>
                              Cost (₹) <span className="text-red-500">*</span>
                            </label>
                            <Input
                              type="number"
                              min={0}
                              value={formCost}
                              onChange={e => setFormCost(e.target.value)}
                              placeholder="e.g. 500"
                              className="h-9 rounded-[10px] text-sm font-bold"
                            />
                          </div>
                        </div>

                        {/* Notes */}
                        <div>
                          <label className={FIELD_LABEL_CLASS}>
                            Notes <span className="text-slate-500 normal-case font-normal">(optional)</span>
                          </label>
                          <Input
                            value={formNotes}
                            onChange={e => setFormNotes(e.target.value)}
                            placeholder="Add notes or comments..."
                            className="h-9 rounded-[10px] text-sm"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setExpandedServiceId(null)}
                            className="h-9 rounded-[10px] border-2 border-slate-300 bg-white px-4 font-bold hover:border-slate-900"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleAddToCart(st, exists, existingRecord)}
                            className="h-9 px-4 rounded-[10px] gap-1.5 cursor-pointer"
                          >
                            <ShoppingBag className="h-4 w-4" />
                            <span>{inCart ? 'Update in Cart' : 'Add to Cart'}</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Category change & back buttons */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-3.5 rounded-[10px] border-2 border-slate-300 bg-white font-bold hover:border-slate-900 text-xs"
                onClick={onChangeCategory}
              >
                Change category
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-3.5 rounded-[10px] font-semibold text-slate-500 hover:text-slate-900 text-xs"
                onClick={onBack}
              >
                Back
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
