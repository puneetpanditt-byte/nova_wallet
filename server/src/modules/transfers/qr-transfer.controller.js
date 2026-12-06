
import { z } from "zod";

import {
    qrTransferSchema
} from "./qr-transfer.validation.js";

import {
    createQrTransfer
} from "./qr-transfer.service.js";

const idempotencySchema = z.string().uuid();

// ========================================
// CREATE QR TRANSFER
// ========================================

export async function createQrTransferController(req, res) {

    // Validate transfer body
    const validation = qrTransferSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid QR transfer details",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    // Validate idempotency header
    const idempotencyKey = req.get("Idempotency-Key");

    const keyValidation = idempotencySchema.safeParse(
        idempotencyKey
    );

    if (!keyValidation.success) {
        return res.status(400).json({
            success: false,
            message: "A valid UUID Idempotency-Key is required"
        });
    }

    try {

        const result = await createQrTransfer({
            senderUserId: req.user.id,
            qrPayload: validation.data.qr_payload,
            amountPaise: validation.data.amount_paise,
            description: validation.data.description,
            idempotencyKey: keyValidation.data
        });

        return res.status(
            result.replayed ? 200 : 201
        ).json({
            success: true,

            message: result.replayed
                ? "Previous QR transfer retrieved"
                : "QR money transfer successful",

            data: {
                transaction: result
            }
        });

    } catch (error) {

        console.error("QR Transfer Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "QR transfer failed"
        });

    }
}
