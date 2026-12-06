
import { useState } from "react";

import {
    NavLink,
    Outlet,
    useLocation,
    useNavigate
} from "react-router-dom";

import {
    LayoutDashboard,
    Users,
    ArrowLeftRight,
    ChartNoAxesCombined,
    Wallet,
    LogOut,
    ShieldCheck,
    Menu,
    X
} from "lucide-react";

import { useAdminAuth } from "../context/AdminAuthContext.jsx";

const navigation = [
    {
        name: "Dashboard",
        path: "/admin",
        icon: LayoutDashboard
    },
    {
        name: "Users",
        path: "/admin/users",
        icon: Users
    },
    {
        name: "Transactions",
        path: "/admin/transactions",
        icon: ArrowLeftRight
    },
    {
        name: "Reports",
        path: "/admin/reports",
        icon: ChartNoAxesCombined
    }
];

export default function AdminLayout() {

    const { admin, logout } = useAdminAuth();

    const navigate = useNavigate();

    const location = useLocation();

    const [mobileOpen, setMobileOpen] = useState(false);

    const pageTitle =
        navigation.find(item =>
            item.path === location.pathname
        )?.name || "NOVA Admin";

    async function handleLogout() {

        try {
            await logout();
        } finally {
            navigate("/admin/login", {
                replace: true
            });
        }
    }

    return (
        <div className="min-h-screen bg-slate-50">

            {/* Mobile header */}
            <header className="lg:hidden flex items-center justify-between bg-slate-950 text-white px-5 py-4">
                <div className="flex items-center gap-2">
                    <Wallet size={23} />
                    <span className="font-bold">NOVA Admin</span>
                </div>

                <button
                    onClick={() => setMobileOpen(!mobileOpen)}
                    aria-label="Toggle navigation"
                >
                    {mobileOpen ? <X /> : <Menu />}
                </button>
            </header>

            <div className="flex min-h-screen">

                {/* Sidebar */}
                <aside className={`
                    fixed lg:sticky top-0 left-0 z-40
                    h-screen w-64 bg-slate-950 text-white
                    flex flex-col transition-transform duration-200
                    ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
                    lg:translate-x-0
                `}>

                    {/* Brand */}
                    <div className="h-20 px-6 flex items-center gap-3 border-b border-white/10">
                        <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center">
                            <Wallet size={22} />
                        </div>

                        <div>
                            <h1 className="font-bold text-lg">
                                NOVA Wallet
                            </h1>

                            <p className="text-xs text-slate-400">
                                Administration
                            </p>
                        </div>
                    </div>

                    {/* Navigation */}
                    <div className="px-4 py-6 flex-1">

                        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 px-3 mb-4">
                            Main Menu
                        </p>

                        <nav className="space-y-2">

                            {navigation.map((item) => {

                                const Icon = item.icon;

                                return (
                                    <NavLink
                                        key={item.path}
                                        to={item.path}
                                        end={item.path === "/admin"}
                                        onClick={() => setMobileOpen(false)}
                                        className={({ isActive }) => `
                                            flex items-center gap-3 px-3 py-3
                                            rounded-xl text-sm font-medium
                                            transition-colors
                                            ${isActive
                                                ? "bg-blue-600 text-white"
                                                : "text-slate-400 hover:bg-white/10 hover:text-white"
                                            }
                                        `}
                                    >
                                        <Icon size={19} />

                                        {item.name}
                                    </NavLink>
                                );

                            })}

                        </nav>

                        <div className="mt-10 rounded-xl border border-white/10 bg-white/5 p-4">

                            <div className="flex items-center gap-2 text-blue-400">
                                <ShieldCheck size={18} />
                                <span className="text-xs font-semibold">
                                    Secure Admin
                                </span>
                            </div>

                            <p className="mt-2 text-xs leading-5 text-slate-400">
                                Protected NOVA Wallet administration area.
                            </p>

                        </div>

                    </div>

                    {/* Admin details */}
                    <div className="border-t border-white/10 p-4">

                        <div className="flex items-center gap-3 mb-4">

                            <div className="h-10 w-10 rounded-full bg-blue-600 flex items-center justify-center font-bold">
                                {admin?.name?.charAt(0)?.toUpperCase() || "A"}
                            </div>

                            <div className="min-w-0">
                                <p className="text-sm font-semibold truncate">
                                    {admin?.name}
                                </p>

                                <p className="text-xs text-slate-400 truncate">
                                    {admin?.role}
                                </p>
                            </div>

                        </div>

                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-300 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                        >
                            <LogOut size={18} />
                            Sign Out
                        </button>

                    </div>

                </aside>

                {/* Mobile sidebar overlay */}
                {mobileOpen && (
                    <button
                        aria-label="Close navigation"
                        onClick={() => setMobileOpen(false)}
                        className="fixed inset-0 z-30 bg-black/50 lg:hidden"
                    />
                )}

                {/* Main area */}
                <main className="min-w-0 flex-1">

                    <header className="hidden lg:flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8">

                        <div>
                            <h2 className="text-xl font-bold text-slate-900">
                                {pageTitle}
                            </h2>

                            <p className="text-sm text-slate-500">
                                NOVA Wallet Administration
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="text-sm text-slate-500">
                                {admin?.email}
                            </span>

                            <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                                {admin?.name?.charAt(0)?.toUpperCase() || "A"}
                            </div>
                        </div>

                    </header>

                    <div className="p-4 sm:p-6 lg:p-8">
                        <Outlet />
                    </div>

                </main>

            </div>

        </div>
    );
}
