
import { z } from "zod";

import {
    createTransferSchema
} from "./transfer.validation.js";

import {
    createTransfer
} from "./transfer.service.js";

const idempotencySchema = z.string().uuid();

// ========================================
// CREATE TRANSFER CONTROLLER
// ========================================

export async function createTransferController(req, res) {

    // Validate body
    const validation = createTransferSchema.safeParse(req.body);

    if (!validation.success) {

        return res.status(400).json({
            success: false,
            message: "Invalid transfer details",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    // Validate idempotency key
    const idempotencyKey = req.get("Idempotency-Key");

    const keyValidation = idempotencySchema.safeParse(
        idempotencyKey
    );

    if (!keyValidation.success) {

        return res.status(400).json({
            success: false,
            message: "A valid UUID Idempotency-Key header is required"
        });
    }

    try {

        const result = await createTransfer({

            // Sender ID comes from JWT middleware
            senderUserId: req.user.id,

            recipientWalletId:
                validation.data.recipient_wallet_id,

            amountPaise:
                validation.data.amount_paise,

            description:
                validation.data.description,

            idempotencyKey:
                keyValidation.data

        });

        return res.status(
            result.replayed ? 200 : 201
        ).json({
            success: true,

            message: result.replayed
                ? "Previous transaction retrieved"
                : "Money transferred successfully",

            data: {
                transaction: result
            }
        });

    } catch (error) {

        console.error("Transfer Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Money transfer failed"
        });

    }
}
