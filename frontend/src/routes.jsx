import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import ComingSoon from "@/components/layout/ComingSoon";
import Forbidden from "@/components/layout/Forbidden";
import NotFound from "@/components/layout/NotFound";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import { HOME_BY_ROLE, NAV_ITEMS } from "@/constants/navigation";
import { ROLES } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import AccountSetup from "@/modules/auth/pages/AccountSetup";
import Login from "@/modules/auth/pages/Login";
import TwoFactorChallenge from "@/modules/auth/pages/TwoFactorChallenge";
import CollectorRoute from "@/modules/collection/pages/CollectorRoute";
import LotSearch from "@/modules/collection/pages/LotSearch";
import LotVisit from "@/modules/collection/pages/LotVisit";
import TodayPayments from "@/modules/collection/pages/TodayPayments";
import AlertsIndex from "@/modules/alerts/pages/AlertsIndex";
import AuditLog from "@/modules/audit/pages/AuditLog";
import CustomersIndex from "@/modules/customers/pages/CustomersIndex";
import LotShow from "@/modules/lots/pages/LotShow";
import LotsIndex from "@/modules/lots/pages/LotsIndex";
import CorrectionsIndex from "@/modules/payments/pages/CorrectionsIndex";
import PaymentsIndex from "@/modules/payments/pages/PaymentsIndex";
import VerifyTransfers from "@/modules/payments/pages/VerifyTransfers";
import Profile from "@/modules/profile/pages/Profile";
import Reports from "@/modules/reports/pages/Reports";
import Settings from "@/modules/settings/pages/Settings";
import SubdivisionForm from "@/modules/subdivisions/pages/SubdivisionForm";
import SubdivisionShow from "@/modules/subdivisions/pages/SubdivisionShow";
import SubdivisionsIndex from "@/modules/subdivisions/pages/SubdivisionsIndex";
import UsersIndex from "@/modules/users/pages/UsersIndex";

// Las gráficas pesan: se cargan solo al abrir el panel, así el celular del cobrador no las descarga.
const Dashboard = lazy(() => import("@/modules/dashboard/pages/Dashboard"));

// Pantallas ya programadas. Las demás del menú muestran "Disponible próximamente".
const PAGES = {
    "/collect": <LotSearch />,
    "/collect/route": <CollectorRoute />,
    "/collect/today": <TodayPayments />,
    "/subdivisions": <SubdivisionsIndex />,
    "/lots": <LotsIndex />,
    "/customers": <CustomersIndex />,
    "/payments": <PaymentsIndex />,
    "/payments/verify": <VerifyTransfers />,
    "/payment-corrections": <CorrectionsIndex />,
    "/alerts": <AlertsIndex />,
    "/dashboard": (
        <Suspense fallback={<p className="text-cool-steel-600">Cargando el panel…</p>}>
            <Dashboard />
        </Suspense>
    ),
    "/reports": <Reports />,
    "/audit": <AuditLog />,
    "/settings": <Settings />,
    "/users": <UsersIndex />,
    "/profile": <Profile />,
};

// Pantallas que se abren desde otra y no están en el menú.
const INNER_PAGES = [
    { path: "/collect/:lotId", roles: Object.values(ROLES), element: <LotVisit /> },
    { path: "/subdivisions/new", roles: [ROLES.ADMIN], element: <SubdivisionForm /> },
    { path: "/subdivisions/:subdivisionId", roles: [ROLES.ADMIN, ROLES.SUPERVISOR], element: <SubdivisionShow /> },
    { path: "/lots/:lotId", roles: [ROLES.ADMIN, ROLES.SUPERVISOR], element: <LotShow /> },
];

function Home() {
    const { user } = useAuth();

    return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
}

export default function AppRoutes() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/two-factor" element={<TwoFactorChallenge />} />
            <Route path="/account-setup" element={<AccountSetup />} />

            <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                    <Route index element={<Home />} />
                    {NAV_ITEMS.map(({ path, roles }) => (
                        <Route key={path} element={<ProtectedRoute roles={roles} />}>
                            <Route path={path} element={PAGES[path] ?? <ComingSoon />} />
                        </Route>
                    ))}
                    {INNER_PAGES.map(({ path, roles, element }) => (
                        <Route key={path} element={<ProtectedRoute roles={roles} />}>
                            <Route path={path} element={element} />
                        </Route>
                    ))}
                    <Route path="/forbidden" element={<Forbidden />} />
                    <Route path="*" element={<NotFound />} />
                </Route>
            </Route>
        </Routes>
    );
}
