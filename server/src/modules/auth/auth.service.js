
import {
    randomInt,
    createHmac,
    timingSafeEqual
} from "node:crypto";

import jwt from "jsonwebtoken";

import pool from "../../config/database.js";
import transporter from "../../config/email.js";

// ========================================
// ERROR HELPER
// ========================================

function createAuthError(message, statusCode) {

    const error = new Error(message);

    error.statusCode = statusCode;

    return error;

}

// ========================================
// OTP HASH FUNCTION
// ========================================

function generateOtpHash(email, otp) {

    return createHmac(
        "sha256",
        process.env.OTP_SECRET
    )
        .update(`${email}:${otp}`)
        .digest("hex");

}

// ========================================
// REQUEST REGISTRATION OTP
// ========================================

export async function requestRegistrationOtp(email) {

    if (!process.env.OTP_SECRET) {
        throw new Error("OTP_SECRET is not configured");
    }

    if (!process.env.EMAIL_USER) {
        throw new Error("EMAIL_USER is not configured");
    }

    // Check existing user
    const [users] = await pool.execute(
        `SELECT id
         FROM users
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    if (users.length > 0) {

        throw createAuthError(
            "Email is already registered",
            409
        );

    }

    // Check recent OTP request
    const [recentOtp] = await pool.execute(
        `SELECT id
         FROM otp_challenges
         WHERE email = ?
         AND purpose = 'REGISTER'
         AND created_at >= DATE_SUB(NOW(), INTERVAL 60 SECOND)
         LIMIT 1`,
        [email]
    );

    if (recentOtp.length > 0) {

        throw createAuthError(
            "Please wait 60 seconds before requesting another OTP",
            429
        );

    }

    // Generate 6 digit OTP
    const otp = String(
        randomInt(0, 1000000)
    ).padStart(6, "0");

    // Generate secure OTP hash
    const otpHash = generateOtpHash(email, otp);

    // Invalidate previous unused OTPs
    await pool.execute(
        `UPDATE otp_challenges
         SET consumed_at = NOW()
         WHERE email = ?
         AND purpose = 'REGISTER'
         AND consumed_at IS NULL`,
        [email]
    );

    // Save new OTP challenge
    const [result] = await pool.execute(
        `INSERT INTO otp_challenges
        (
            email,
            purpose,
            otp_hash,
            expires_at
        )
        VALUES (
            ?,
            'REGISTER',
            ?,
            DATE_ADD(NOW(), INTERVAL 5 MINUTE)
        )`,
        [email, otpHash]
    );

    try {

        // Send OTP email
        await transporter.sendMail({

            from: `"NOVA Wallet" <${process.env.EMAIL_USER}>`,

            to: email,

            subject: "NOVA Wallet - Email Verification OTP",

            text: `
                Your NOVA Wallet verification OTP is ${otp}.
                This OTP expires in 5 minutes.
                Do not share this OTP with anyone.
            `,

            html: `
                <div style="
                    font-family: Arial;
                    max-width: 500px;
                    margin: auto;
                    padding: 25px;
                    border: 1px solid #eeeeee;
                    border-radius: 12px;
                ">

                    <h2>NOVA Wallet</h2>

                    <p>Your email verification OTP is:</p>

                    <h1 style="
                        letter-spacing: 8px;
                        color: #2563eb;
                    ">
                        ${otp}
                    </h1>

                    <p>This OTP expires in 5 minutes.</p>

                    <p>Do not share this code with anyone.</p>

                    <hr>

                    <small>NOVA Wallet Security Team</small>

                </div>
            `

        });

    } catch (error) {

        // Delete OTP if email delivery fails
        await pool.execute(
            `DELETE FROM otp_challenges
             WHERE id = ?`,
            [result.insertId]
        );

        console.error("Email Delivery Error:", error.message);

        throw new Error("Unable to send OTP email");

    }

    return {
        message: "OTP sent successfully"
    };

}

// ========================================
// VERIFY REGISTRATION OTP
// ========================================

export async function verifyRegistrationOtp({
    name,
    email,
    otp
}) {

    if (!process.env.OTP_SECRET) {
        throw new Error("OTP_SECRET is not configured");
    }

    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {

        // Start database transaction
        await connection.beginTransaction();

        transactionOpen = true;

        // Find latest unused OTP
        // FOR UPDATE prevents concurrent verification
        const [challenges] = await connection.execute(
            `SELECT
                id,
                otp_hash,
                attempts,
                (expires_at > NOW()) AS is_not_expired
             FROM otp_challenges
             WHERE email = ?
             AND purpose = 'REGISTER'
             AND consumed_at IS NULL
             ORDER BY id DESC
             LIMIT 1
             FOR UPDATE`,
            [email]
        );

        if (challenges.length === 0) {

            await connection.rollback();

            transactionOpen = false;

            throw createAuthError(
                "OTP not found or already used",
                400
            );

        }

        const challenge = challenges[0];

        // Check maximum attempts
        if (Number(challenge.attempts) >= 5) {

            await connection.execute(
                `UPDATE otp_challenges
                 SET consumed_at = NOW()
                 WHERE id = ?`,
                [challenge.id]
            );

            await connection.commit();

            transactionOpen = false;

            throw createAuthError(
                "Maximum OTP attempts exceeded",
                429
            );

        }

        // Check OTP expiry
        if (!Number(challenge.is_not_expired)) {

            await connection.execute(
                `UPDATE otp_challenges
                 SET consumed_at = NOW()
                 WHERE id = ?`,
                [challenge.id]
            );

            await connection.commit();

            transactionOpen = false;

            throw createAuthError(
                "OTP has expired",
                400
            );

        }

        // Generate submitted OTP hash
        const submittedHash = generateOtpHash(email, otp);

        const submittedBuffer = Buffer.from(
            submittedHash,
            "hex"
        );

        const storedBuffer = Buffer.from(
            challenge.otp_hash,
            "hex"
        );

        // Compare hashes safely
        const isValid =
            submittedBuffer.length === storedBuffer.length &&
            timingSafeEqual(
                submittedBuffer,
                storedBuffer
            );

        // Invalid OTP
        if (!isValid) {

            const nextAttempts =
                Number(challenge.attempts) + 1;

            await connection.execute(
                `UPDATE otp_challenges
                 SET
                    attempts = attempts + 1,
                    consumed_at = CASE
                        WHEN attempts + 1 >= 5
                        THEN NOW()
                        ELSE consumed_at
                    END
                 WHERE id = ?`,
                [challenge.id]
            );

            await connection.commit();

            transactionOpen = false;

            throw createAuthError(
                nextAttempts >= 5
                    ? "Maximum OTP attempts exceeded"
                    : "Invalid OTP",
                nextAttempts >= 5 ? 429 : 400
            );

        }

        // Check if user already exists
        const [existingUsers] = await connection.execute(
            `SELECT id
             FROM users
             WHERE email = ?
             LIMIT 1`,
            [email]
        );

        if (existingUsers.length > 0) {

            await connection.rollback();

            transactionOpen = false;

            throw createAuthError(
                "User already registered",
                409
            );

        }

        // Create verified user
        const [userResult] = await connection.execute(
            `INSERT INTO users
            (
                name,
                email,
                is_verified,
                is_active
            )
            VALUES (?, ?, TRUE, TRUE)`,
            [name, email]
        );

        const userId = userResult.insertId;

        // Automatically create wallet
        await connection.execute(
            `INSERT INTO wallets
            (
                user_id,
                balance_paise,
                currency,
                status
            )
            VALUES (?, 0, 'INR', 'ACTIVE')`,
            [userId]
        );

        // Mark OTP as consumed
        await connection.execute(
            `UPDATE otp_challenges
             SET consumed_at = NOW()
             WHERE id = ?`,
            [challenge.id]
        );

        // Generate JWT access token
        const accessToken = jwt.sign(
            {
                email: email
            },
            process.env.JWT_SECRET,
            {
                subject: String(userId),
                expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
                issuer: "nova-wallet",
                audience: "nova-wallet-api"
            }
        );

        // Save database transaction
        await connection.commit();

        transactionOpen = false;

        // Return user details and access token
        return {

            user: {
                id: userId,
                name: name,
                email: email
            },

            accessToken: accessToken

        };

    } catch (error) {

        if (transactionOpen) {
            await connection.rollback();
        }

        throw error;

    } finally {

        connection.release();

    }

}
