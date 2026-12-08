import { Ellipsis, LogOut } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import BottomSheet from "@/components/ui/BottomSheet";
import { bottomNavFor, findNavItem } from "@/constants/navigation";
import useAuth from "@/hooks/useAuth";
import { cn } from "@/lib/cn";

const itemStyles = (isActive) =>
    cn(
        "flex h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-medium",
        "focus-visible:ring-2 focus-visible:ring-pale-sky-500 focus-visible:outline-none focus-visible:ring-inset",
        isActive ? "text-pale-sky-700" : "text-cool-steel-600",
    );

const sheetItemStyles =
    "flex min-h-12 w-full items-center gap-3 rounded-sm px-2 text-base font-medium text-cool-steel-800 hover:bg-cool-steel-50";

export default function BottomNav() {
    const { user, logout } = useAuth();
    const active = findNavItem(useLocation().pathname);
    const [moreOpen, setMoreOpen] = useState(false);
    const { main, more } = bottomNavFor(user.role);

    return (
        <nav
            aria-label="Menú principal"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-cool-steel-200 bg-white pb-[env(safe-area-inset-bottom)]"
        >
            <ul className="flex">
                {main.map((item) => (
                    <li key={item.path} className="min-w-0 flex-1">
                        <Link
                            to={item.path}
                            aria-current={item === active ? "page" : undefined}
                            className={itemStyles(item === active)}
                        >
                            <item.icon size={24} aria-hidden="true" />
                            <span className="max-w-full truncate px-1">{item.shortLabel ?? item.label}</span>
                        </Link>
                    </li>
                ))}
                {more.length > 0 && (
                    <li className="min-w-0 flex-1">
                        <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={() => setMoreOpen(true)}
                            className={itemStyles(more.includes(active))}
                        >
                            <Ellipsis size={24} aria-hidden="true" />
                            Más
                        </button>
                    </li>
                )}
            </ul>

            <BottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Más opciones">
                <ul>
                    {more.map(({ path, label, icon: Icon }) => (
                        <li key={path}>
                            <Link to={path} onClick={() => setMoreOpen(false)} className={sheetItemStyles}>
                                <Icon size={20} aria-hidden="true" />
                                {label}
                            </Link>
                        </li>
                    ))}
                    <li className="mt-2 border-t border-cool-steel-200 pt-2">
                        <button type="button" onClick={logout} className={sheetItemStyles}>
                            <LogOut size={20} aria-hidden="true" />
                            Cerrar sesión
                        </button>
                    </li>
                </ul>
            </BottomSheet>
        </nav>
    );
}
