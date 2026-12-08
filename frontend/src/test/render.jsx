import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AppToaster from "@/components/layout/AppToaster";
import { AuthProvider } from "@/context/AuthContext";
import { createQueryClient } from "@/lib/queryClient";
import AppRoutes from "@/routes";

export const makeUser = (overrides = {}) => ({
    id: 1,
    name: "Ana Admin",
    username: "ana",
    email: null,
    role: "admin",
    is_active: true,
    must_change_password: false,
    two_factor_enabled: true,
    two_factor_required: true,
    last_login_at: null,
    ...overrides,
});

export const makeCollector = (overrides = {}) =>
    makeUser({
        id: 2,
        name: "Carlos Cobrador",
        username: "carlos",
        role: "collector",
        two_factor_enabled: false,
        two_factor_required: false,
        ...overrides,
    });

export const httpError = (status, data = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });

/** Abre la app completa en una ruta. Las llamadas a la API se simulan en cada prueba. */
export function renderApp(path = "/") {
    return render(
        <QueryClientProvider client={createQueryClient()}>
            <MemoryRouter initialEntries={[path]}>
                <AuthProvider>
                    <AppRoutes />
                </AuthProvider>
            </MemoryRouter>
            <AppToaster />
        </QueryClientProvider>,
    );
}
