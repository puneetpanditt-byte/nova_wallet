
import {
    createContext,
    useContext,
    useState
} from "react";

import api, {
    setAdminToken,
    clearAdminToken
} from "../lib/api.js";

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {

    const [admin, setAdmin] = useState(null);

    const [isAuthenticated, setIsAuthenticated] = useState(false);

    const [loading, setLoading] = useState(false);

    // ===================================
    // ADMIN LOGIN
    // ===================================

    async function login(credentials) {

        setLoading(true);

        try {

            const response = await api.post(
                "/admin/auth/login",
                credentials
            );

            const result = response.data.data;

            setAdminToken(result.accessToken);

            setAdmin(result.admin);

            setIsAuthenticated(true);

            return result.admin;

        } finally {

            setLoading(false);

        }
    }

    // ===================================
    // ADMIN LOGOUT
    // ===================================

    async function logout() {

        try {

            if (isAuthenticated) {
                await api.post("/admin/auth/logout");
            }

        } finally {

            clearAdminToken();

            setAdmin(null);

            setIsAuthenticated(false);

        }
    }

    const value = {
        admin,
        isAuthenticated,
        loading,
        login,
        logout
    };

    return (
        <AdminAuthContext.Provider value={value}>
            {children}
        </AdminAuthContext.Provider>
    );
}

export function useAdminAuth() {

    const context = useContext(AdminAuthContext);

    if (!context) {
        throw new Error(
            "useAdminAuth must be used inside AdminAuthProvider"
        );
    }

    return context;
}
