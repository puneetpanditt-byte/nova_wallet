
import {
    Routes,
    Route,
    Navigate
} from "react-router-dom";

// Admin
import ProtectedAdminRoute from "./components/ProtectedAdminRoute.jsx";

import AdminLayout from "./layouts/AdminLayout.jsx";

import AdminLogin from "./admin/pages/AdminLogin.jsx";
import AdminDashboard from "./admin/pages/AdminDashboard.jsx";
import AdminUsers from "./admin/pages/AdminUsers.jsx";
import AdminTransactions from "./admin/pages/AdminTransactions.jsx";
import AdminReports from "./admin/pages/AdminReports.jsx";

// User
import ProtectedUserRoute from "./components/ProtectedUserRoute.jsx";

import UserLayout from "./layouts/UserLayout.jsx";

import UserLogin from "./user/pages/UserLogin.jsx";
import UserRegister from "./user/pages/UserRegister.jsx";
import UserDashboard from "./user/pages/UserDashboard.jsx";
import SendMoney from "./user/pages/SendMoney.jsx";
import ReceiveMoney from "./user/pages/ReceiveMoney.jsx";
import Transactions from "./user/pages/Transactions.jsx";
import UserProfile from "./user/pages/UserProfile.jsx";

export default function App() {

    return (

        <Routes>

            {/* Default */}
            <Route
                path="/"
                element={<Navigate to="/login" replace />}
            />

            {/* User authentication */}
            <Route
                path="/login"
                element={<UserLogin />}
            />

            <Route
                path="/register"
                element={<UserRegister />}
            />

            {/* Protected user routes */}
            <Route element={<ProtectedUserRoute />}>

                <Route
                    path="/app"
                    element={<UserLayout />}
                >

                    <Route
                        index
                        element={<UserDashboard />}
                    />

                    <Route
                        path="send"
                        element={<SendMoney />}
                    />

                    <Route
                        path="receive"
                        element={<ReceiveMoney />}
                    />

                    <Route
                        path="transactions"
                        element={<Transactions />}
                    />

                    <Route
                        path="profile"
                        element={<UserProfile />}
                    />

                </Route>

            </Route>

            {/* Admin login */}
            <Route
                path="/admin/login"
                element={<AdminLogin />}
            />

            {/* Protected admin routes */}
            <Route element={<ProtectedAdminRoute />}>

                <Route
                    path="/admin"
                    element={<AdminLayout />}
                >

                    <Route
                        index
                        element={<AdminDashboard />}
                    />

                    <Route
                        path="users"
                        element={<AdminUsers />}
                    />

                    <Route
                        path="transactions"
                        element={<AdminTransactions />}
                    />

                    <Route
                        path="reports"
                        element={<AdminReports />}
                    />

                </Route>

            </Route>

            {/* Fallback */}
            <Route
                path="*"
                element={<Navigate to="/login" replace />}
            />

        </Routes>

    );
}
