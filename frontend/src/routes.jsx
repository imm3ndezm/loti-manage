import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import ComingSoon from "@/components/layout/ComingSoon";
import Forbidden from "@/components/layout/Forbidden";
import NotFound from "@/components/layout/NotFound";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import { HOME_BY_ROLE, NAV_ITEMS } from "@/constants/navigation";
import useAuth from "@/hooks/useAuth";
import AccountSetup from "@/modules/auth/pages/AccountSetup";
import Login from "@/modules/auth/pages/Login";
import TwoFactorChallenge from "@/modules/auth/pages/TwoFactorChallenge";
import Profile from "@/modules/profile/pages/Profile";
import UsersIndex from "@/modules/users/pages/UsersIndex";

// Pantallas ya programadas. Las demás del menú muestran "Disponible próximamente".
const PAGES = {
    "/users": <UsersIndex />,
    "/profile": <Profile />,
};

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
                    <Route path="/forbidden" element={<Forbidden />} />
                    <Route path="*" element={<NotFound />} />
                </Route>
            </Route>
        </Routes>
    );
}
