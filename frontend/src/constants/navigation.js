import {
    Banknote,
    BellRing,
    Building2,
    ChartColumn,
    CircleUser,
    ClipboardPen,
    Contact,
    LandPlot,
    LayoutDashboard,
    Receipt,
    Route,
    ScrollText,
    Search,
    Settings,
    ShieldCheck,
    Users,
} from "lucide-react";
import { ROLES } from "@/constants/roles";

const { ADMIN, SUPERVISOR, COLLECTOR } = ROLES;
const OFFICE = [ADMIN, SUPERVISOR];
const EVERYONE = [ADMIN, SUPERVISOR, COLLECTOR];

// Única lista de pantallas y roles: la usan las rutas, el menú lateral y la barra inferior.
export const NAV_ITEMS = [
    { path: "/dashboard", label: "Panel", shortLabel: "Inicio", icon: LayoutDashboard, roles: OFFICE },
    { path: "/collect", label: "Buscar lote", icon: Search, roles: EVERYONE },
    { path: "/collect/route", label: "Mi ruta", icon: Route, roles: [COLLECTOR] },
    { path: "/collect/today", label: "Cobros de hoy", shortLabel: "Cobros", icon: Banknote, roles: EVERYONE },
    { path: "/subdivisions", label: "Lotificaciones", icon: Building2, roles: OFFICE },
    { path: "/lots", label: "Lotes", icon: LandPlot, roles: OFFICE },
    { path: "/customers", label: "Clientes", icon: Contact, roles: OFFICE },
    { path: "/payments", label: "Pagos", icon: Receipt, roles: OFFICE },
    { path: "/payments/verify", label: "Verificar transferencias", icon: ShieldCheck, roles: OFFICE },
    { path: "/payment-corrections", label: "Correcciones", icon: ClipboardPen, roles: OFFICE },
    { path: "/alerts", label: "Alertas", icon: BellRing, roles: OFFICE },
    { path: "/reports", label: "Reportes", icon: ChartColumn, roles: OFFICE },
    { path: "/users", label: "Usuarios", icon: Users, roles: [ADMIN] },
    { path: "/audit", label: "Auditoría", icon: ScrollText, roles: [ADMIN] },
    { path: "/settings", label: "Configuración", icon: Settings, roles: [ADMIN] },
    { path: "/profile", label: "Perfil", icon: CircleUser, roles: EVERYONE },
];

export const HOME_BY_ROLE = {
    [ADMIN]: "/dashboard",
    [SUPERVISOR]: "/dashboard",
    [COLLECTOR]: "/collect",
};

// Destinos directos de la barra inferior. Lo demás va en "Más".
const BOTTOM_PATHS = {
    [ADMIN]: ["/dashboard", "/lots", "/payments", "/alerts"],
    [SUPERVISOR]: ["/dashboard", "/lots", "/payments", "/alerts"],
    [COLLECTOR]: ["/collect", "/collect/route", "/collect/today", "/profile"],
};

export const navItemsFor = (role) => NAV_ITEMS.filter((item) => item.roles.includes(role));

export function bottomNavFor(role) {
    const items = navItemsFor(role);
    const paths = BOTTOM_PATHS[role];

    return {
        main: paths.map((path) => items.find((item) => item.path === path)),
        more: items.filter((item) => !paths.includes(item.path)),
    };
}

/** Pantalla del menú a la que pertenece una ruta: gana la más específica. */
export function findNavItem(pathname) {
    return NAV_ITEMS.filter(({ path }) => pathname === path || pathname.startsWith(`${path}/`)).sort(
        (a, b) => b.path.length - a.path.length,
    )[0];
}

export const canVisit = (role, pathname) => Boolean(findNavItem(pathname)?.roles.includes(role));
