import { MutationCache, QueryClient } from "@tanstack/react-query";
import { errorMessage, isSessionError, isValidationError } from "@/lib/errors";
import { toast } from "@/lib/toast";

const isClientError = (error) => error?.response?.status >= 400 && error.response.status < 500;

export function createQueryClient() {
    return new QueryClient({
        mutationCache: new MutationCache({
            // Los errores de validación se muestran en su campo, salvo que la mutación no tenga
            // formulario (meta.toastValidation).
            onError: (error, _variables, _context, mutation) => {
                if (isSessionError(error)) return;
                if (isValidationError(error) && !mutation.meta?.toastValidation) return;

                toast.error(errorMessage(error));
            },
        }),
        defaultOptions: {
            queries: {
                staleTime: 30_000,
                refetchOnWindowFocus: true,
                // Reintenta con señal débil, pero no cuando el servidor ya respondió que no.
                retry: (failures, error) => !isClientError(error) && failures < 2,
            },
            // Sin reintentos, para no registrar algo dos veces.
            mutations: { retry: 0 },
        },
    });
}
