
import { z } from "zod";

// Resolve QR payload validation
export const resolveQrSchema = z.object({

    payload: z.string()
        .min(1)
        .max(100)
        .regex(
            /^NOVA1:[A-Za-z0-9_-]{43}$/,
            "Invalid NOVA Wallet QR code"
        )

});
