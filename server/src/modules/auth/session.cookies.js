
export function getRefreshCookieName() {
    return process.env.REFRESH_COOKIE_NAME || "nova_refresh";
}

function getCookieOptions() {

    const sameSite = (
        process.env.REFRESH_COOKIE_SAME_SITE || "lax"
    ).toLowerCase();

    const secure =
        process.env.NODE_ENV === "production" ||
        sameSite === "none";

    return {
        httpOnly: true,
        secure,
        sameSite,
        path: "/api/v1/auth"
    };
}

export function setRefreshCookie(res, token) {

    const days = Number(
        process.env.REFRESH_TOKEN_DAYS || 7
    );

    res.cookie(
        getRefreshCookieName(),
        token,
        {
            ...getCookieOptions(),
            maxAge: days * 24 * 60 * 60 * 1000
        }
    );
}

export function clearRefreshCookie(res) {

    res.clearCookie(
        getRefreshCookieName(),
        getCookieOptions()
    );
}

export function readRefreshCookie(req) {

    return req.cookies?.[getRefreshCookieName()] || null;
}
