
import { z } from "zod";

// Admin login
export const adminLoginSchema = z.object({
    email: z.string()
        .trim()
        .email()
        .max(150)
        .transform(value => value.toLowerCase()),

    password: z.string()
        .min(12)
        .max(72)
});

// Pagination and user search
export const adminUserListSchema = z.object({
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(10),

    search: z.string()
        .trim()
        .max(100)
        .optional(),

    status: z.enum(["ACTIVE", "SUSPENDED"])
        .optional()
});

// User ID parameter
export const adminUserIdSchema = z.object({
    userId: z.string()
        .regex(/^[1-9]\d{0,19}$/)
});

// Wallet ID parameter
export const adminWalletIdSchema = z.object({
    walletId: z.string()
        .regex(/^[1-9]\d{0,19}$/)
});

// User activation status
export const adminUserStatusSchema = z.object({
    status: z.enum(["ACTIVE", "SUSPENDED"])
});

// Wallet status
export const adminWalletStatusSchema = z.object({
    status: z.enum(["ACTIVE", "FROZEN"])
});

// Audit log filters
export const adminAuditQuerySchema = z.object({
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(20),

    action: z.string()
        .trim()
        .max(100)
        .optional()
});
