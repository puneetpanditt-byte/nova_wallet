
import { z } from "zod";

export const qrTransferSchema = z.object({

    qr_payload: z.string()
        .regex(
            /^NOVA1:[A-Za-z0-9_-]{43}$/,
            "Invalid NOVA Wallet QR payload"
        ),

    amount_paise: z.string()
        .regex(/^[1-9]\d*$/, "Invalid transfer amount")
        .refine(
            value => {
                const amount = BigInt(value);
                return amount >= 100n && amount <= 10000000n;
            },
            "Transfer must be between Rs. 1 and Rs. 100,000"
        ),

    description: z.string()
        .trim()
        .max(120, "Description is too long")
        .optional()
        .default("")

});
