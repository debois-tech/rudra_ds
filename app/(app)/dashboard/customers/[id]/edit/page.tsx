'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { customerApi } from '@/lib/api';
import type { Customer } from '@/lib/types';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { ArrowLeft, Loader2, Save, User } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { PageHeader } from '@/components/page-header';
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { toast } from "sonner";
import Link from 'next/link';

const formSchema = z.object({
    c_name: z.string().min(2, { message: "Name must be at least 2 characters." }),
    c_mobile: z.string().regex(/^[0-9]{10}$/, { message: "Mobile number must be exactly 10 digits." }),
    c_whatsapp: z.string().regex(/^[0-9]{10}$/, { message: "WhatsApp number must be 10 digits." }).optional().or(z.literal('')),
    c_email: z.string().email({ message: "Invalid email address." }).optional().or(z.literal('')),
    c_address: z.string().optional(),
    c_dob: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

const LABEL_CLASS = 'text-xs font-semibold uppercase tracking-wider text-slate-500';
const INPUT_CLASS = 'h-11 rounded-[10px]';

export default function EditCustomerPage() {
    const router = useRouter();
    const params = useParams();
    const customerId = params.id as string;

    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [customer, setCustomer] = useState<Customer | null>(null);

    const form = useForm<FormData>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            c_name: "",
            c_mobile: "",
            c_whatsapp: "",
            c_email: "",
            c_address: "",
            c_dob: "",
        },
    });

    useEffect(() => {
        async function fetchCustomer() {
            try {
                const data = await customerApi.getById(customerId);
                if (data) {
                    setCustomer(data);
                    form.reset({
                        c_name: data.c_name,
                        c_mobile: data.c_mobile,
                        c_whatsapp: data.c_whatsapp || "",
                        c_email: data.c_email || "",
                        c_address: data.c_address || "",
                        c_dob: data.c_dob || "",
                    });
                }
            } catch (error: unknown) {
                const message = error instanceof Error ? error.message : 'Unknown error';
                toast.error("Error loading customer: " + message);
            }
            setFetching(false);
        }
        fetchCustomer();
    }, [customerId, form]);

    async function onSubmit(values: FormData) {
        setLoading(true);
        try {
            await customerApi.update(customerId, {
                c_name: values.c_name,
                c_mobile: values.c_mobile,
                c_whatsapp: values.c_whatsapp || undefined,
                c_email: values.c_email || undefined,
                c_address: values.c_address || undefined,
                c_dob: values.c_dob || undefined,
            });
            toast.success("Customer updated successfully!");
            router.push(`/dashboard/customers/${customerId}`);
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            toast.error("Error updating customer: " + message);
        }
        setLoading(false);
    }

    if (fetching) {
        return (
            <div className="flex items-center justify-center py-40">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
            </div>
        );
    }

    if (!customer) {
        return (
            <div className="road-panel text-center py-40">
                <User className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <h2 className="text-2xl font-extrabold text-slate-700 mb-4">Customer not found</h2>
                <Button asChild variant="outline" className="rounded-[10px]">
                    <Link href="/dashboard/customers">Back to Customers</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            {/* Header */}
            <PageHeader
                title="Edit Customer"
                subtitle={<span className="font-medium">ID: <span className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-slate-900">{customer.c_registration_id}</span></span>}
                back={
                    <Button asChild variant="ghost" size="icon" className="road-sign-btn h-10 w-10 rounded-full hover:bg-white/10 hover:text-white focus-visible:ring-white">
                        <Link href={`/dashboard/customers/${customerId}`} aria-label="Back to customer">
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                }
            />

            <div className="road-panel overflow-hidden">
                <div className="border-b-2 border-slate-100 px-5 py-4 sm:px-6">
                    <h2 className="flex items-center gap-2 text-xl font-extrabold leading-none">
                        <User className="h-5 w-5 text-amber-600" /> Customer Details
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500">Update the customer&apos;s information below.</p>
                </div>
                <div className="p-5 sm:p-6">
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

                            <FormField
                                control={form.control}
                                name="c_name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className={LABEL_CLASS}>Full Name <span className="text-red-500">*</span></FormLabel>
                                        <FormControl>
                                            <Input placeholder="e.g. Rahul Sharma" className={INPUT_CLASS} {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <FormField
                                    control={form.control}
                                    name="c_mobile"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className={LABEL_CLASS}>Mobile Number <span className="text-red-500">*</span></FormLabel>
                                            <FormControl>
                                                <Input placeholder="9876543210" maxLength={10} className={INPUT_CLASS} {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="c_whatsapp"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className={LABEL_CLASS}>WhatsApp Number</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Same as mobile if empty" maxLength={10} className={INPUT_CLASS} {...field} />
                                            </FormControl>
                                            <FormDescription className="text-[11px] uppercase font-semibold">Leave empty to use mobile number</FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <FormField
                                control={form.control}
                                name="c_email"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className={LABEL_CLASS}>Email Address</FormLabel>
                                        <FormControl>
                                            <Input placeholder="rahul@example.com" type="email" className={INPUT_CLASS} {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="c_address"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className={LABEL_CLASS}>Address</FormLabel>
                                        <FormControl>
                                            <Textarea placeholder="Full residential address" className="resize-none rounded-[10px]" rows={3} {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="c_dob"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className={LABEL_CLASS}>Date of Birth</FormLabel>
                                        <FormControl>
                                            <DateTimePicker value={field.value} onChange={field.onChange} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="flex gap-3 sm:gap-4 pt-4">
                                <Button
                                    type="submit"
                                    className="flex-1 h-11 rounded-[10px] text-base tracking-wide"
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Saving Changes...</>
                                    ) : (
                                        <><Save className="mr-2 h-5 w-5" /> Save Changes</>
                                    )}
                                </Button>
                                <Button asChild variant="outline" className="h-11 px-5 sm:px-8 rounded-[10px] font-bold">
                                    <Link href={`/dashboard/customers/${customerId}`}>Cancel</Link>
                                </Button>
                            </div>
                        </form>
                    </Form>
                </div>
            </div>
        </div>
    );
}
