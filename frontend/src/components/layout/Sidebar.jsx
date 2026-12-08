import { LogOut } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import CompanyLogo from "@/components/layout/CompanyLogo";
import IconButton from "@/components/ui/IconButton";
import { findNavItem, navItemsFor } from "@/constants/navigation";
import { ROLE_LABELS } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import { cn } from "@/lib/cn";

export default function Sidebar() {
    const { user, logout } = useAuth();
    const active = findNavItem(useLocation().pathname);

    return (
        <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-cool-steel-200 bg-white">
            <div className="flex h-14 shrink-0 items-center border-b border-cool-steel-200 px-4">
                <CompanyLogo showName />
            </div>
            <nav aria-label="Menú principal" className="flex-1 overflow-y-auto py-2">
                <ul>
                    {navItemsFor(user.role).map((item) => {
                        const { path, label, icon: Icon } = item;
                        const isActive = item === active;

                        return (
                            <li key={path}>
                                <Link
                                    to={path}
                                    aria-current={isActive ? "page" : undefined}
                                    className={cn(
                                        "flex h-10 items-center gap-3 border-l-2 px-4 text-sm font-medium",
                                        "focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none focus-visible:ring-inset",
                                        isActive
                                            ? "border-pale-sky-600 bg-pale-sky-50 text-pale-sky-700"
                                            : "border-transparent text-cool-steel-700 hover:bg-cool-steel-50",
                                    )}
                                >
                                    <Icon size={16} aria-hidden="true" />
                                    {label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
            <div className="flex items-center justify-between gap-2 border-t border-cool-steel-200 p-3 pl-4">
                <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="text-xs text-cool-steel-600">{ROLE_LABELS[user.role]}</p>
                </div>
                <IconButton icon={LogOut} label="Cerrar sesión" onClick={logout} />
            </div>
        </aside>
    );
}
