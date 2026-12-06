
import jwt from "jsonwebtoken";
import pool from "../config/database.js";

export async function adminAuthenticate(req, res, next) {

    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({
            success: false,
            message: "Admin authorization token is required"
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
            message: "Invalid admin authorization format"
        });
    }

    if (!process.env.JWT_ADMIN_SECRET) {
        return res.status(500).json({
            success: false,
            message: "Admin authentication is unavailable"
        });
    }

    let decoded;

    try {

        decoded = jwt.verify(
            parts[1],
            process.env.JWT_ADMIN_SECRET,
            {
                algorithms: ["HS256"],
                issuer: "nova-wallet-admin",
                audience: "nova-wallet-admin-api"
            }
        );

    } catch (error) {

        return res.status(401).json({
            success: false,
            message: error.name === "TokenExpiredError"
                ? "Admin access token expired"
                : "Invalid admin access token"
        });

    }

    if (
        !decoded ||
        typeof decoded !== "object" ||
        typeof decoded.sub !== "string" ||
        !/^[1-9]\d*$/.test(decoded.sub) ||
        typeof decoded.jti !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded.jti)
    ) {
        return res.status(401).json({
            success: false,
            message: "Invalid admin session"
        });
    }

    try {

        // Verify admin account and session
        const [rows] = await pool.execute(
            `SELECT
                a.id,
                a.name,
                a.email,
                a.role
             FROM admin_accounts a

             INNER JOIN admin_sessions s
                ON s.admin_id = a.id

             WHERE a.id = ?
             AND s.jti = ?
             AND a.is_active = TRUE
             AND s.revoked_at IS NULL
             AND s.expires_at > UTC_TIMESTAMP()

             LIMIT 1`,
            [
                decoded.sub,
                decoded.jti
            ]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Admin session is no longer active"
            });
        }

        const admin = rows[0];

        req.admin = {
            id: String(admin.id),
            name: admin.name,
            email: admin.email,
            role: admin.role,
            jti: decoded.jti
        };

        next();

    } catch (error) {

        console.error("Admin Authentication Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Admin authentication failed"
        });

    }
}
