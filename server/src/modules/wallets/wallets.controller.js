
import { z } from "zod";

import {
    getUserWallet,
    createDemoTopup
} from "./wallets.service.js";

import {
    demoTopupSchema
} from "./demo-topup.validation.js";

// ========================================
// GET WALLET
// ========================================

export async function getWalletController(req, res) {

    try {

        const wallet = await getUserWallet(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Wallet details fetched successfully",
            data: { wallet }
        });

    } catch (error) {

        console.error("Wallet Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch wallet details"
        });
    }
}

// ========================================
// DEMO TOP-UP
// ========================================

export async function demoTopupController(req, res) {

    const validation = demoTopupSchema.safeParse(req.body);

    if (!validation.success) {

        return res.status(400).json({
            success: false,
            message: "Invalid top-up amount",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    // Require a unique request key
    const idempotencyKey = req.get("Idempotency-Key");

    const keyValidation = z.string().uuid().safeParse(
        idempotencyKey
    );

    if (!keyValidation.success) {

        return res.status(400).json({
            success: false,
            message: "A valid UUID Idempotency-Key header is required"
        });
    }

    try {

        const result = await createDemoTopup({
            userId: req.user.id,
            amountPaise: validation.data.amount_paise,
            idempotencyKey: keyValidation.data
        });

        return res.status(
            result.replayed ? 200 : 201
        ).json({

            success: true,

            message: result.replayed
                ? "Previous demo top-up retrieved"
                : "Demo top-up successful",

            data: {
                transaction: result
            }

        });

    } catch (error) {

        console.error("Demo Top-up Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Demo top-up failed"
        });
    }
}
