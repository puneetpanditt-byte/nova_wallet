
import {
    Link,
    NavLink,
    Outlet,
    useNavigate
} from "react-router-dom";

import {
    LayoutDashboard,
    Send,
    QrCode,
    Receipt,
    UserCircle,
    LogOut,
    Wallet
} from "lucide-react";

import {
    useUserAuth
} from "../context/UserAuthContext.jsx";

const navigation = [
    {
        name: "Dashboard",
        path: "/app",
        icon: LayoutDashboard,
        end: true
    },
    {
        name: "Send Money",
        path: "/app/send",
        icon: Send
    },
    {
        name: "Receive",
        path: "/app/receive",
        icon: QrCode
    },
    {
        name: "Transactions",
        path: "/app/transactions",
        icon: Receipt
    },
    {
        name: "Profile",
        path: "/app/profile",
        icon: UserCircle
    }
];

export default function UserLayout() {

    const {
        user,
        logout
    } = useUserAuth();

    const navigate = useNavigate();

    async function handleLogout() {

        try {
            await logout();
        } finally {
            navigate("/login", {
                replace: true
            });
        }
    }

    return (
        <div className="min-h-screen bg-slate-50">

            {/* Top navigation */}
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">

                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">

                    <Link
                        to="/app"
                        className="flex items-center gap-3"
                    >

                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                            <Wallet size={23} />
                        </div>

                        <div>
                            <h1 className="text-lg font-bold text-slate-900">
                                NOVA Wallet
                            </h1>

                            <p className="text-[10px] uppercase tracking-widest text-slate-400">
                                Personal Wallet
                            </p>
                        </div>

                    </Link>

                    <div className="flex items-center gap-3">

                        <div className="hidden sm:block text-right">

                            <p className="text-sm font-semibold text-slate-900">
                                {user?.name}
                            </p>

                            <p className="text-xs text-slate-500">
                                {user?.email}
                            </p>

                        </div>

                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                            <UserCircle size={22} />
                        </div>

                        <button
                            onClick={handleLogout}
                            title="Logout"
                            className="rounded-xl p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                            <LogOut size={19} />
                        </button>

                    </div>

                </div>

            </header>

            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">

                {/* User navigation */}
                <nav className="mb-7 flex gap-2 overflow-x-auto pb-2">

                    {navigation.map(item => {

                        const Icon = item.icon;

                        return (

                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.end || false}
                                className={({ isActive }) => `
                                    flex shrink-0 items-center gap-2
                                    rounded-xl px-4 py-2.5
                                    text-sm font-semibold transition
                                    ${isActive
                                        ? "bg-blue-600 text-white"
                                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                    }
                                `}
                            >
                                <Icon size={17} />
                                {item.name}
                            </NavLink>

                        );

                    })}

                </nav>

                <Outlet />

            </div>

            <footer className="mt-12 border-t border-slate-200 bg-white">

                <div className="mx-auto max-w-7xl px-4 py-5 text-center text-xs text-slate-400 sm:px-6">
                    NOVA Wallet · Demonstration wallet application
                </div>

            </footer>

        </div>
    );
}
