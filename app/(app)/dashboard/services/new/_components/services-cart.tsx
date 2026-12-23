'use client';

import { ShoppingBag, Trash2, CheckCircle2, Loader2, Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import type { CartItem, CustomerDashboardView } from '@/lib/types';

interface ServicesCartProps {
  cart: CartItem[];
  customer: CustomerDashboardView;
  subtitle?: string;
  onUpdateItem: (id: string, updates: Partial<CartItem>) => void;
  onRemoveItem: (id: string) => void;
  onConfirmAndCreate: () => void;
  submitting: boolean;
}

export function ServicesCart({
  cart,
  customer,
  subtitle,
  onUpdateItem,
  onRemoveItem,
  onConfirmAndCreate,
  submitting,
}: ServicesCartProps) {
  const totalAmount = cart.reduce((sum, item) => sum + (Number(item.totalCost) || 0), 0);

  return (
    <div className="road-panel flex flex-col max-h-[calc(100vh-102px)] overflow-hidden shadow-lg">
      <div className="road-thead flex items-center gap-2.5 px-4 py-3 shrink-0">
        <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold leading-tight">Services Cart</h2>
            <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-slate-900">
              {cart.length} {cart.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          <p className="text-xs text-slate-800 font-medium truncate">
            {subtitle ?? customer.c_name}
          </p>
        </div>
      </div>

      {/* Cart Items List - Scrollable */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 min-h-0">
        {cart.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-2.5">
              <ShoppingBag className="h-5 w-5 stroke-[1.75]" />
            </div>
            <p className="text-xs font-bold text-slate-700">Your cart is empty</p>
            <p className="text-xs text-slate-500 mt-0.5 max-w-[190px] mx-auto">
              Select or configure services on the left to add them here
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border-2 border-slate-200 bg-white p-3 space-y-2.5 transition-colors hover:border-slate-900"
            >
              {/* Item Title & Actions */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="font-bold text-slate-900 text-base truncate">
                      {item.serviceName}
                    </h3>
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${item.isRenewal
                        ? 'border-amber-300 bg-amber-50 text-amber-700'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                    >
                      {item.isRenewal ? 'Renewal' : 'New'}
                    </span>
                  </div>
                  {item.vehicleNumber && (
                    <p className="text-xs text-slate-600 font-semibold flex items-center gap-1 mt-0.5 font-mono">
                      <Car className="h-3 w-3 text-slate-400" />
                      {item.vehicleNumber} {item.vehicleName ? `(${item.vehicleName})` : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  title="Remove from cart"
                  aria-label="Remove from cart"
                  className="rounded-[10px] p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-600 shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Cart Item Details: Cost highlighted in muted green, Dates in one line, Note below */}
              <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
                {/* Cost Highlighted in Muted Calm Green (Not Editable) */}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Service Cost</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm font-bold font-mono tracking-tight">
                    ₹{Number(item.totalCost).toLocaleString('en-IN')}
                  </span>
                </div>

                {/* Dates in one line: Issue Date and Expiry Date */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div className="min-w-0">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                      Issue Date
                    </label>
                    <DateTimePicker
                      value={item.issueDate}
                      onChange={(d) => {
                        const updates: Partial<CartItem> = { issueDate: d };
                        if (item.expiryDate && item.expiryDate < d) {
                          updates.expiryDate = '';
                        }
                        onUpdateItem(item.id, updates);
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                      Expiry Date
                    </label>
                    <DateTimePicker
                      value={item.expiryDate}
                      onChange={(d) => onUpdateItem(item.id, { expiryDate: d })}
                      minDate={item.issueDate}
                      required
                      invalid={!item.expiryDate}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                {/* Note in small size below (Not Editable) */}
                {item.notes && (
                  <div className="pt-0.5">
                    <p className="text-[11px] text-slate-600 bg-white px-2.5 py-1.5 rounded-md border border-slate-200/60 leading-snug">
                      <span className="font-semibold text-slate-700 mr-1">Note:</span>
                      {item.notes}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Sticky Footer */}
      <div className="border-t-2 border-slate-200 bg-slate-50 p-4 space-y-3 shrink-0">
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Total ({cart.length} {cart.length === 1 ? 'service' : 'services'})
            </span>
            <span className="text-xs text-slate-500 font-medium">All taxes included</span>
          </div>
          <span className="font-[family-name:var(--font-road-cond)] text-3xl font-extrabold leading-none text-slate-900">
            ₹{totalAmount.toLocaleString('en-IN')}
          </span>
        </div>

        <Button
          type="button"
          disabled={submitting || cart.length === 0}
          onClick={onConfirmAndCreate}
          className="w-full h-11 rounded-[10px] text-base cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Creating Services...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 stroke-[2.5]" />
              <span>Create Services</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
