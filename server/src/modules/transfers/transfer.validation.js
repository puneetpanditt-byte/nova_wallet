
import { z } from "zod";

export const createTransferSchema = z.object({

    recipient_wallet_id: z.string()
        .regex(/^[1-9]\d{0,19}$/, "Invalid recipient wallet ID"),

    // Amount is provided as a string to avoid JS integer precision issues.
    // Demo maximum: Rs. 1,00,000 per transfer.
    amount_paise: z.string()
        .regex(/^[1-9]\d*$/, "Amount must be a positive integer")
        .refine(
            value => BigInt(value) <= 10000000n,
            "Maximum demo transfer amount is INR 100,000"
        ),

    description: z.string()
        .trim()
        .max(120, "Description is too long")
        .optional()
        .default("")

});
