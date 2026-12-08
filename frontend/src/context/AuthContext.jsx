import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import useIdleLogout from "@/hooks/useIdleLogout";
import { isSessionError } from "@/lib/errors";
import { toast } from "@/lib/toast";
import * as authApi from "@/modules/auth/api";
import { COMPANY_KEY } from "@/modules/company/api";

export const AuthContext = createContext(null);

export const USER_KEY = ["auth", "user"];

/** Sin sesión no es un error: simplemente no hay usuario. */
async function fetchUser() {
    try {
        return await authApi.getCurrentUser();
    } catch (error) {
        if (isSessionError(error)) return null;
        throw error;
    }
}

export function AuthProvider({ children }) {
    const queryClient = useQueryClient();
    const { pathname } = useLocation();

    // El usuario vive solo en memoria, nunca en localStorage.
    const { data, isPending, isError, refetch } = useQuery({
        queryKey: USER_KEY,
        queryFn: fetchUser,
        refetchInterval: ({ state }) => (state.data ? 5 * 60 * 1000 : false),
        refetchOnWindowFocus: "always",
    });

    const user = data ?? null;
    const isLoggedIn = Boolean(user);

    const clear = useCallback(() => {
        // El nombre y el logo de la empresa son públicos y el login los sigue mostrando.
        const keep = [USER_KEY[0], COMPANY_KEY[0]];
        queryClient.removeQueries({ predicate: ({ queryKey }) => !keep.includes(queryKey[0]) });
        queryClient.setQueryData(USER_KEY, null);
    }, [queryClient]);

    const refreshUser = useCallback(
        () => queryClient.fetchQuery({ queryKey: USER_KEY, queryFn: fetchUser, staleTime: 0 }),
        [queryClient],
    );

    const logout = useCallback(async () => {
        try {
            await authApi.logout();
        } catch (error) {
            if (!isSessionError(error)) {
                toast.error("No se pudo cerrar la sesión", "Revise su conexión e intente de nuevo.");
                return;
            }
        }
        clear();
    }, [clear]);

    useIdleLogout(isLoggedIn, async () => {
        // Aunque falle la red, la pantalla se cierra; el servidor vence la sesión por su cuenta.
        await authApi.logout().catch(() => {});
        clear();
        toast.info("Sesión cerrada por inactividad", "Inicie sesión de nuevo.");
    }, user?.idle_minutes);

    useEffect(() => {
        const onExpired = () => {
            if (!queryClient.getQueryData(USER_KEY)) return;
            clear();
            toast.error("Su sesión expiró", "Inicie sesión de nuevo.");
        };
        const onForbidden = () => queryClient.invalidateQueries({ queryKey: USER_KEY });

        window.addEventListener("auth:expired", onExpired);
        window.addEventListener("auth:forbidden", onForbidden);

        return () => {
            window.removeEventListener("auth:expired", onExpired);
            window.removeEventListener("auth:forbidden", onForbidden);
        };
    }, [clear, queryClient]);

    // Al cambiar de pantalla se confirma que la sesión y el rol siguen vigentes.
    useEffect(() => {
        if (queryClient.getQueryData(USER_KEY)) {
            queryClient.invalidateQueries({ queryKey: USER_KEY });
        }
    }, [pathname, queryClient]);

    const value = useMemo(
        () => ({
            user,
            loading: isPending,
            failed: isError && data === undefined,
            retry: refetch,
            refreshUser,
            logout,
        }),
        [user, isPending, isError, data, refetch, refreshUser, logout],
    );

    return <AuthContext value={value}>{children}</AuthContext>;
}
