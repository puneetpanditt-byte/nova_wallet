
import {
    resolveQrSchema
} from "./qr.validation.js";

import {
    generateWalletQr,
    resolveWalletQr,
    revokeWalletQr
} from "./qr.service.js";

// ========================================
// GENERATE WALLET QR
// ========================================

export async function generateQrController(req, res) {

    try {

        const result = await generateWalletQr(req.user.id);

        return res.status(201).json({
            success: true,
            message: result.message,
            data: {
                qr: result
            }
        });

    } catch (error) {

        console.error("Generate QR Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to generate wallet QR"
        });

    }

}

// ========================================
// RESOLVE QR
// ========================================

export async function resolveQrController(req, res) {

    const validation = resolveQrSchema.safeParse(req.body);

    if (!validation.success) {

        return res.status(400).json({
            success: false,
            message: "Invalid QR payload"
        });

    }

    try {

        const result = await resolveWalletQr(
            validation.data.payload
        );

        return res.status(200).json({
            success: true,
            message: "Recipient verified successfully",
            data: result
        });

    } catch (error) {

        console.error("QR Resolve Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to verify QR code"
        });

    }

}

// ========================================
// REVOKE WALLET QR
// ========================================

export async function revokeQrController(req, res) {

    try {

        await revokeWalletQr(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Wallet QR has been revoked"
        });

    } catch (error) {

        console.error("QR Revoke Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to revoke wallet QR"
        });

    }

}
