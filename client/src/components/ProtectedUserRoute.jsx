
import {
    Navigate,
    Outlet
} from "react-router-dom";

import {
    useUserAuth
} from "../context/UserAuthContext.jsx";

export default function ProtectedUserRoute() {

    const {
        isAuthenticated,
        loading
    } = useUserAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center text-slate-500">
                Checking your session...
            </div>
        );
    }

    if (!isAuthenticated) {
        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }

    return <Outlet />;
}
