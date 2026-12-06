
import {
    requestOtpSchema,
    verifyOtpSchema
} from "./auth.validation.js";

import {
    requestRegistrationOtp,
    verifyRegistrationOtp
} from "./auth.service.js";

import { createSession } from "./session.service.js";
import { setRefreshCookie } from "./session.cookies.js";

// ========================================
// REQUEST REGISTRATION OTP
// ========================================

export async function requestOtpController(req, res) {

    const validation = requestOtpSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid email address"
        });
    }

    try {

        const result = await requestRegistrationOtp(
            validation.data.email
        );

        return res.status(200).json({
            success: true,
            message: result.message
        });

    } catch (error) {

        console.error("OTP Request Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to send OTP"
        });
    }
}

// ========================================
// VERIFY REGISTRATION OTP
// ========================================

export async function verifyOtpController(req, res) {

    const validation = verifyOtpSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid registration details"
        });
    }

    try {

        const result = await verifyRegistrationOtp(
            validation.data
        );

        // Create a persistent device session
        const session = await createSession(
            result.user,
            {
                userAgent: req.get("user-agent"),
                ipAddress: req.ip
            }
        );

        // Refresh token is never returned in JSON
        setRefreshCookie(res, session.refreshToken);

        return res.status(201).json({
            success: true,
            message: "Account created successfully",
            data: {
                user: result.user,
                accessToken: session.accessToken
            }
        });

    } catch (error) {

        console.error("OTP Verification Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Account registration failed"
        });
    }
}
