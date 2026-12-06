
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    requestOtpController,
    verifyOtpController
} from "./auth.controller.js";

const router = Router();

// OTP request limit
const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many OTP requests. Try again later."
    }
});

// OTP verification limit
const verifyOtpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many verification attempts. Try again later."
    }
});

// Registration OTP APIs
router.post(
    "/request-otp",
    otpLimiter,
    requestOtpController
);

router.post(
    "/verify-otp",
    verifyOtpLimiter,
    verifyOtpController
);

export default router;
