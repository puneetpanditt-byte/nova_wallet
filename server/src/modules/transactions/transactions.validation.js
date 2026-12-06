
import { z } from "zod";

// Transaction history query validation
export const transactionHistorySchema = z.object({

    page: z.coerce.number()
        .int()
        .min(1)
        .max(1000000)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(10)

});

// Transaction ID validation
export const transactionIdSchema = z.object({

    publicId: z.string().uuid("Invalid transaction ID")

});
