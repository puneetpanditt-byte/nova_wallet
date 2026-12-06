
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import userApi, {
    setUserToken,
    clearUserToken,
    refreshUserSession
} from "../lib/userApi.js";

const UserAuthContext = createContext(null);

export function UserAuthProvider({ children }) {

    const [user, setUser] = useState(null);

    const [loading, setLoading] = useState(true);

    const isAuthenticated = Boolean(user);

    // ===================================
    // RESTORE EXISTING SESSION
    // ===================================

    useEffect(() => {

        let active = true;

        async function restoreSession() {

            try {

                await refreshUserSession();

                const response = await userApi.get("/me");

                if (active) {
                    setUser(response.data.data.user);
                }

            } catch {
                clearUserToken();

                if (active) {
                    setUser(null);
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        restoreSession();

        return () => {
            active = false;
        };

    }, []);

    // ===================================
    // SESSION EXPIRED EVENT
    // ===================================

    useEffect(() => {

        function handleSessionExpired() {

            clearUserToken();
            setUser(null);

        }

        window.addEventListener(
            "nova:user-session-expired",
            handleSessionExpired
        );

        return () => {

            window.removeEventListener(
                "nova:user-session-expired",
                handleSessionExpired
            );

        };

    }, []);

    // ===================================
    // REGISTRATION OTP REQUEST
    // ===================================

    async function requestRegisterOtp(email) {

        const response = await userApi.post(
            "/auth/request-otp",
            { email }
        );

        return response.data;
    }

    // ===================================
    // VERIFY REGISTRATION OTP
    // ===================================

    async function register({ name, email, otp }) {

        const response = await userApi.post(
            "/auth/verify-otp",
            {
                name,
                email,
                otp
            }
        );

        const result = response.data.data;

        setUserToken(result.accessToken);
        setUser(result.user);

        return result;
    }

    // ===================================
    // LOGIN OTP REQUEST
    // ===================================

    async function requestLoginOtp(email) {

        const response = await userApi.post(
            "/auth/login/request-otp",
            { email }
        );

        return response.data;
    }

    // ===================================
    // VERIFY LOGIN OTP
    // ===================================

    async function login({ email, otp }) {

        const response = await userApi.post(
            "/auth/login/verify-otp",
            {
                email,
                otp
            }
        );

        const result = response.data.data;

        setUserToken(result.accessToken);
        setUser(result.user);

        return result;
    }

    // ===================================
    // LOGOUT
    // ===================================

    async function logout() {

        try {

            await userApi.post("/auth/logout");

        } finally {

            clearUserToken();
            setUser(null);

        }
    }

    const value = {
        user,
        loading,
        isAuthenticated,
        requestRegisterOtp,
        register,
        requestLoginOtp,
        login,
        logout
    };

    return (
        <UserAuthContext.Provider value={value}>
            {children}
        </UserAuthContext.Provider>
    );
}

export function useUserAuth() {

    const context = useContext(UserAuthContext);

    if (!context) {
        throw new Error(
            "useUserAuth must be used inside UserAuthProvider"
        );
    }

    return context;
}
