
import {
    rotateRefreshToken,
    revokeRefreshSession,
    listActiveSessions,
    revokeSessionById,
    revokeAllSessions
} from "./session.service.js";

import {
    setRefreshCookie,
    clearRefreshCookie,
    readRefreshCookie
} from "./session.cookies.js";

function getRequestMetadata(req) {
    return {
        userAgent: req.get("user-agent") || null,
        ipAddress: req.ip || null
    };
}

// ========================================
// REFRESH ACCESS TOKEN
// ========================================

export async function refreshController(req, res) {

    const refreshToken = readRefreshCookie(req);

    if (!refreshToken) {
        return res.status(401).json({
            success: false,
            message: "Refresh session is required"
        });
    }

    try {

        const result = await rotateRefreshToken(
            refreshToken,
            getRequestMetadata(req)
        );

        // Replace the old refresh cookie
        setRefreshCookie(res, result.refreshToken);

        return res.status(200).json({
            success: true,
            message: "Session refreshed successfully",
            data: {
                accessToken: result.accessToken
            }
        });

    } catch (error) {

        console.error("Refresh Error:", error.message);

        if (error.statusCode === 401 || error.statusCode === 403) {
            clearRefreshCookie(res);
        }

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to refresh session"
        });
    }
}

// ========================================
// LOGOUT CURRENT DEVICE
// ========================================

export async function logoutController(req, res) {

    const refreshToken = readRefreshCookie(req);

    try {

        if (refreshToken) {
            await revokeRefreshSession(refreshToken);
        }

        clearRefreshCookie(res);

        return res.status(200).json({
            success: true,
            message: "Logged out successfully"
        });

    } catch (error) {

        console.error("Logout Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to complete logout"
        });
    }
}

// ========================================
// GET ACTIVE DEVICE SESSIONS
// ========================================

export async function getSessionsController(req, res) {

    try {

        const sessions = await listActiveSessions(
            req.user.id,
            readRefreshCookie(req)
        );

        return res.status(200).json({
            success: true,
            message: "Sessions fetched successfully",
            data: {
                sessions
            }
        });

    } catch (error) {

        console.error("Sessions Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch sessions"
        });
    }
}

// ========================================
// REVOKE ONE DEVICE
// ========================================

export async function revokeSessionController(req, res) {

    const { sessionId } = req.params;

    if (!/^[1-9]\d*$/.test(sessionId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid session ID"
        });
    }

    try {

        const revoked = await revokeSessionById(
            req.user.id,
            sessionId
        );

        if (!revoked) {
            return res.status(404).json({
                success: false,
                message: "Active session not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Device session revoked successfully"
        });

    } catch (error) {

        console.error("Session revoke error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to revoke session"
        });
    }
}

// ========================================
// LOGOUT ALL DEVICES
// ========================================

export async function logoutAllController(req, res) {

    try {

        await revokeAllSessions(req.user.id);

        clearRefreshCookie(res);

        return res.status(200).json({
            success: true,
            message: "All device sessions have been logged out"
        });

    } catch (error) {

        console.error("Logout all error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to logout all sessions"
        });
    }
}
