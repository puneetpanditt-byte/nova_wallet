
import { z } from "zod";

// Email validation for OTP request
export const requestOtpSchema = z.object({

    email: z.string()
        .trim()
        .email("Invalid email address")
        .max(150, "Email is too long")
        .transform(value => value.toLowerCase())

});

// Registration and OTP verification validation
export const verifyOtpSchema = z.object({

    name: z.string()
        .trim()
        .min(2, "Name must contain at least 2 characters")
        .max(100, "Name is too long"),

    email: z.string()
        .trim()
        .email("Invalid email address")
        .max(150)
        .transform(value => value.toLowerCase()),

    otp: z.string()
        .regex(/^\d{6}$/, "OTP must contain exactly 6 digits")

});
