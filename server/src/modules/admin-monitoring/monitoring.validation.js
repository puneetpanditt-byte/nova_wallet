
import { z } from "zod";

// ==========================================
// DATE VALIDATION
// ==========================================

const dateSchema = z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .refine(value => {
        const date = new Date(`${value}T00:00:00.000Z`);

        return (
            !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value
        );
    }, "Invalid calendar date");

// ==========================================
// TRANSACTION LIST FILTERS
// ==========================================

export const transactionListSchema = z.object({

    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(100)
        .default(20),

    search: z.string()
        .trim()
        .max(100)
        .optional(),

    status: z.enum([
        "COMPLETED",
        "REVERSED"
    ]).optional(),

    from: dateSchema.optional(),

    to: dateSchema.optional()

}).superRefine((data, ctx) => {

    if (Boolean(data.from) !== Boolean(data.to)) {
        ctx.addIssue({
            code: "custom",
            path: ["from"],
            message: "Both from and to dates are required together"
        });

        return;
    }

    if (data.from && data.to) {

        if (data.from > data.to) {
            ctx.addIssue({
                code: "custom",
                path: ["from"],
                message: "From date cannot be after to date"
            });
        }

        const difference =
            (Date.parse(`${data.to}T00:00:00Z`) -
            Date.parse(`${data.from}T00:00:00Z`)) /
            86400000;

        if (difference > 365) {
            ctx.addIssue({
                code: "custom",
                path: ["to"],
                message: "Date range cannot exceed 365 days"
            });
        }
    }

});

// ==========================================
// TRANSACTION ID
// ==========================================

export const transactionIdSchema = z.object({

    publicId: z.string().uuid("Invalid transaction ID")

});

// ==========================================
// REPORT DATE RANGE
// ==========================================

export const reportDateSchema = z.object({

    from: dateSchema,

    to: dateSchema

}).superRefine((data, ctx) => {

    if (data.from > data.to) {
        ctx.addIssue({
            code: "custom",
            path: ["from"],
            message: "From date cannot be after to date"
        });

        return;
    }

    const difference =
        (Date.parse(`${data.to}T00:00:00Z`) -
        Date.parse(`${data.from}T00:00:00Z`)) /
        86400000;

    if (difference > 365) {
        ctx.addIssue({
            code: "custom",
            path: ["to"],
            message: "Maximum report range is 365 days"
        });
    }

});
