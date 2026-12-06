
import jwt from "jsonwebtoken";
import pool from "../config/database.js";

export async function authenticate(req, res, next) {

    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({
            success: false,
            message: "Authorization token is required"
        });
    }

    const parts = authHeader.trim().split(/\s+/);

    if (
        parts.length !== 2 ||
        parts[0].toLowerCase() !== "bearer" ||
        !parts[1]
    ) {
        return res.status(401).json({
            success: false,
            message: "Invalid authorization format"
        });
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            success: false,
            message: "Authentication service unavailable"
        });
    }

    let decoded;

    try {

        decoded = jwt.verify(
            parts[1],
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"],
                issuer: "nova-wallet",
                audience: "nova-wallet-api"
            }
        );

    } catch (error) {

        return res.status(401).json({
            success: false,
            message: error.name === "TokenExpiredError"
                ? "Access token expired"
                : "Invalid access token"
        });
    }

    // Validate user ID and device session ID
    if (
        !decoded ||
        typeof decoded !== "object" ||
        typeof decoded.sub !== "string" ||
        !/^[1-9]\d*$/.test(decoded.sub) ||
        typeof decoded.sid !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded.sid)
    ) {
        return res.status(401).json({
            success: false,
            message: "Invalid session token"
        });
    }

    try {

        // Verify user AND active device session
        const [users] = await pool.execute(
            `SELECT
                u.id,
                u.name,
                u.email
             FROM users u
             WHERE u.id = ?
             AND u.is_verified = TRUE
             AND u.is_active = TRUE
             AND EXISTS (
                SELECT 1
                FROM refresh_tokens rt
                WHERE rt.user_id = u.id
                AND rt.family_id = ?
                AND rt.revoked_at IS NULL
                AND rt.expires_at > UTC_TIMESTAMP()
             )
             LIMIT 1`,
            [
                decoded.sub,
                decoded.sid
            ]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "User or device session is no longer active"
            });
        }

        const user = users[0];

        req.user = {
            id: String(user.id),
            name: user.name,
            email: user.email
        };

        next();

    } catch (error) {

        console.error("Authentication Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Authentication failed"
        });
    }
}
