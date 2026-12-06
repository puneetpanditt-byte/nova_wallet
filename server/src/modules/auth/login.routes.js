
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    requestLoginOtpController,
    verifyLoginOtpController
} from "./login.controller.js";

const router = Router();

// Limit OTP requests
const loginRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many login requests. Try again later."
    }
});

// Limit OTP verification
const loginVerifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many verification attempts. Try again later."
    }
});

// Request login OTP
router.post(
    "/request-otp",
    loginRequestLimiter,
    requestLoginOtpController
);

// Verify login OTP
router.post(
    "/verify-otp",
    loginVerifyLimiter,
    verifyLoginOtpController
);

export default router;
