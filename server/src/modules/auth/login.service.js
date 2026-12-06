
import {
    randomInt,
    createHmac,
    timingSafeEqual
} from "node:crypto";

import jwt from "jsonwebtoken";

import pool from "../../config/database.js";
import transporter from "../../config/email.js";

// Generic response prevents revealing whether an email is registered
const GENERIC_MESSAGE =
    "If an eligible account exists, a login OTP will be sent.";

function createAuthError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// Generate secure OTP hash
function generateOtpHash(email, otp) {
    return createHmac(
        "sha256",
        process.env.OTP_SECRET
    )
        .update(`${email}:${otp}`)
        .digest("hex");
}

// ========================================
// REQUEST LOGIN OTP
// ========================================

export async function requestLoginOtp(email) {

    if (!process.env.OTP_SECRET) {
        throw new Error("OTP_SECRET is not configured");
    }

    if (!process.env.EMAIL_USER) {
        throw new Error("EMAIL_USER is not configured");
    }

    // Find eligible user
    const [users] = await pool.execute(
        `SELECT id
         FROM users
         WHERE email = ?
         AND is_verified = TRUE
         AND is_active = TRUE
         LIMIT 1`,
        [email]
    );

    // Do not reveal whether account exists
    if (users.length === 0) {
        return {
            message: GENERIC_MESSAGE
        };
    }

    // Prevent frequent OTP requests
    const [recentOtp] = await pool.execute(
        `SELECT id
         FROM otp_challenges
         WHERE email = ?
         AND purpose = 'LOGIN'
         AND created_at >= DATE_SUB(NOW(), INTERVAL 60 SECOND)
         LIMIT 1`,
        [email]
    );

    if (recentOtp.length > 0) {
        return {
            message: GENERIC_MESSAGE
        };
    }

    // Generate six-digit OTP
    const otp = String(
        randomInt(0, 1000000)
    ).padStart(6, "0");

    // Generate secure hash
    const otpHash = generateOtpHash(email, otp);

    // Invalidate previous unused login OTP
    await pool.execute(
        `UPDATE otp_challenges
         SET consumed_at = NOW()
         WHERE email = ?
         AND purpose = 'LOGIN'
         AND consumed_at IS NULL`,
        [email]
    );

    // Save OTP challenge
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
            'LOGIN',
            ?,
            DATE_ADD(NOW(), INTERVAL 5 MINUTE)
        )`,
        [email, otpHash]
    );

    try {

        // Send login OTP email
        await transporter.sendMail({

            from: `"NOVA Wallet" <${process.env.EMAIL_USER}>`,

            to: email,

            subject: "NOVA Wallet - Login OTP",

            text: `
                Your NOVA Wallet login OTP is ${otp}.
                This OTP expires in 5 minutes.
                Do not share this OTP with anyone.
            `,

            html: `
                <div style="
                    font-family:Arial;
                    max-width:500px;
                    margin:auto;
                    padding:25px;
                    border:1px solid #eeeeee;
                    border-radius:12px;
                ">

                    <h2>NOVA Wallet</h2>

                    <p>Your login verification OTP is:</p>

                    <h1 style="
                        letter-spacing:8px;
                        color:#2563eb;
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

        // Remove OTP challenge if email delivery fails
        await pool.execute(
            `DELETE FROM otp_challenges WHERE id = ?`,
            [result.insertId]
        );

        console.error("Login email error:", error.message);

        throw new Error("Unable to process login request");
    }

    return {
        message: GENERIC_MESSAGE
    };
}

// ========================================
// VERIFY LOGIN OTP
// ========================================

export async function verifyLoginOtp({ email, otp }) {

    if (!process.env.OTP_SECRET || !process.env.JWT_SECRET) {
        throw new Error("Authentication secrets are not configured");
    }

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {

        // Start MySQL transaction
        await connection.beginTransaction();

        transactionOpen = true;

        // Find latest unused login OTP
        const [challenges] = await connection.execute(
            `SELECT
                id,
                otp_hash,
                attempts,
                (expires_at > NOW()) AS is_not_expired
             FROM otp_challenges
             WHERE email = ?
             AND purpose = 'LOGIN'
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
                "Invalid or expired login OTP",
                401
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

        // Check expiry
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
                "Login OTP has expired",
                401
            );
        }

        // Hash submitted OTP
        const submittedHash = generateOtpHash(email, otp);

        const submittedBuffer = Buffer.from(
            submittedHash,
            "hex"
        );

        const storedBuffer = Buffer.from(
            challenge.otp_hash,
            "hex"
        );

        // Constant-time comparison
        const isValid =
            submittedBuffer.length === storedBuffer.length &&
            timingSafeEqual(
                submittedBuffer,
                storedBuffer
            );

        // Handle incorrect OTP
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
                    : "Invalid login OTP",
                nextAttempts >= 5 ? 429 : 401
            );
        }

        // Fetch account and lock user row
        const [users] = await connection.execute(
            `SELECT
                id,
                name,
                email,
                is_verified,
                is_active
             FROM users
             WHERE email = ?
             LIMIT 1
             FOR UPDATE`,
            [email]
        );

        // Check account eligibility
        if (
            users.length === 0 ||
            Number(users[0].is_verified) !== 1 ||
            Number(users[0].is_active) !== 1
        ) {

            await connection.execute(
                `UPDATE otp_challenges
                 SET consumed_at = NOW()
                 WHERE id = ?`,
                [challenge.id]
            );

            await connection.commit();
            transactionOpen = false;

            throw createAuthError(
                "Invalid or unavailable account",
                401
            );
        }

        const user = users[0];

        // Consume OTP
        await connection.execute(
            `UPDATE otp_challenges
             SET consumed_at = NOW()
             WHERE id = ?`,
            [challenge.id]
        );

        // Generate JWT access token
        const accessToken = jwt.sign(
            {
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                subject: String(user.id),
                expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
                issuer: "nova-wallet",
                audience: "nova-wallet-api"
            }
        );

        // Commit successful login
        await connection.commit();

        transactionOpen = false;

        return {

            user: {
                id: String(user.id),
                name: user.name,
                email: user.email
            },

            accessToken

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
