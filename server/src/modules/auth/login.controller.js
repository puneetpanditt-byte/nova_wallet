
import {
    loginRequestOtpSchema,
    loginVerifyOtpSchema
} from "./login.validation.js";

import {
    requestLoginOtp,
    verifyLoginOtp
} from "./login.service.js";

import { createSession } from "./session.service.js";
import { setRefreshCookie } from "./session.cookies.js";

// ========================================
// REQUEST LOGIN OTP
// ========================================

export async function requestLoginOtpController(req, res) {

    const validation = loginRequestOtpSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid email address"
        });
    }

    try {

        const result = await requestLoginOtp(
            validation.data.email
        );

        return res.status(200).json({
            success: true,
            message: result.message
        });

    } catch (error) {

        console.error("Login OTP Error:", error.message);

        return res.status(503).json({
            success: false,
            message: "Unable to process login request"
        });
    }
}

// ========================================
// VERIFY LOGIN OTP
// ========================================

export async function verifyLoginOtpController(req, res) {

    const validation = loginVerifyOtpSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid email or OTP format"
        });
    }

    try {

        const result = await verifyLoginOtp(
            validation.data
        );

        // Create persistent login session
        const session = await createSession(
            result.user,
            {
                userAgent: req.get("user-agent"),
                ipAddress: req.ip
            }
        );

        // Set HttpOnly refresh cookie
        setRefreshCookie(res, session.refreshToken);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: result.user,
                accessToken: session.accessToken
            }
        });

    } catch (error) {

        console.error("Login Verification Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Login failed"
        });
    }
}
