
import axios from "axios";

const API_URL =
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api/v1";

let userAccessToken = null;
let refreshPromise = null;

const userApi = axios.create({
    baseURL: API_URL,
    timeout: 15000,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json"
    }
});

// ========================================
// TOKEN MANAGEMENT
// ========================================

export function setUserToken(token) {
    userAccessToken = token || null;
}

export function clearUserToken() {
    userAccessToken = null;
}

export function getUserToken() {
    return userAccessToken;
}

// ========================================
// REFRESH SESSION
// ========================================

export async function refreshUserSession() {

    if (!refreshPromise) {

        refreshPromise = axios.post(
            `${API_URL}/auth/refresh`,
            {},
            {
                withCredentials: true,
                timeout: 15000
            }
        )
            .then(response => {

                const token = response.data?.data?.accessToken;

                if (!token) {
                    throw new Error("Access token missing");
                }

                setUserToken(token);

                return token;
            })
            .catch(error => {

                clearUserToken();

                throw error;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

// ========================================
// REQUEST INTERCEPTOR
// ========================================

userApi.interceptors.request.use(config => {

    if (userAccessToken) {

        config.headers.Authorization =
            `Bearer ${userAccessToken}`;

    }

    return config;
});

// ========================================
// RESPONSE INTERCEPTOR
// ========================================

userApi.interceptors.response.use(

    response => response,

    async error => {

        const originalRequest = error.config;

        if (!originalRequest || error.response?.status !== 401) {
            return Promise.reject(error);
        }

        const url = originalRequest.url || "";

        const isAuthEndpoint =
            url.includes("/auth/request-otp") ||
            url.includes("/auth/verify-otp") ||
            url.includes("/auth/login/") ||
            url.includes("/auth/refresh") ||
            url.includes("/auth/logout");

        if (isAuthEndpoint || originalRequest._retry) {
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {

            const newToken = await refreshUserSession();

            originalRequest.headers.Authorization =
                `Bearer ${newToken}`;

            return userApi(originalRequest);

        } catch (refreshError) {

            clearUserToken();

            window.dispatchEvent(
                new Event("nova:user-session-expired")
            );

            return Promise.reject(refreshError);

        }
    }
);

export default userApi;
