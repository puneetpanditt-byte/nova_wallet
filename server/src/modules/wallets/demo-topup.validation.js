
import { z } from "zod";

export const demoTopupSchema = z.object({

    amount_paise: z.string()
        .refine(
            value => {
                if (!/^[1-9]\d*$/.test(value)) {
                    return false;
                }

                const amount = BigInt(value);

                return amount >= 100n && amount <= 1000000n;
            },
            "Amount must be between Rs. 1 and Rs. 10,000"
        )

});
