
import { z } from "zod";

export const loginRequestOtpSchema = z.object({
    email: z.string()
        .trim()
        .email("Invalid email address")
        .max(150)
        .transform(value => value.toLowerCase())
});

export const loginVerifyOtpSchema = z.object({
    email: z.string()
        .trim()
        .email("Invalid email address")
        .max(150)
        .transform(value => value.toLowerCase()),

    otp: z.string()
        .regex(/^\d{6}$/, "OTP must contain exactly 6 digits")
});
