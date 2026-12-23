import * as z from 'zod'

// One set of customer field rules, used by the edit page and the quick edit on the customer profile.
export const customerSchema = z.object({
    c_name: z.string().trim().min(2, { message: "Name must be at least 2 characters." }),
    c_mobile: z.string().regex(/^[0-9]{10}$/, { message: "Mobile number must be exactly 10 digits." }),
    c_whatsapp: z.string().regex(/^[0-9]{10}$/, { message: "WhatsApp number must be 10 digits." }).optional().or(z.literal('')),
    c_email: z.string().email({ message: "Invalid email address." }).optional().or(z.literal('')),
    c_address: z.string().optional(),
    c_dob: z.string().optional(),
})
