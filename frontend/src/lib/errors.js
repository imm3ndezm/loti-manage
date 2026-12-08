const statusOf = (error) => error?.response?.status;

export const isValidationError = (error) => statusOf(error) === 422;

/** El aviso de sesión expirada lo muestra AuthContext una sola vez. */
export const isSessionError = (error) => [401, 419].includes(statusOf(error));

/** Primer mensaje de cada campo en un error 422: { username: "..." }. */
export function fieldErrors(error) {
    if (!isValidationError(error)) return {};

    return Object.fromEntries(
        Object.entries(error.response.data.errors ?? {}).map(([field, messages]) => [field, messages[0]]),
    );
}

/** Mensaje para el usuario, sin detalles técnicos. */
export function errorMessage(error) {
    const status = statusOf(error);

    if (status === 422) {
        return Object.values(fieldErrors(error))[0] ?? "Revise los datos e intente de nuevo.";
    }
    if (status === 403) return error.response.data?.message ?? "No tiene permiso para esta acción.";
    if (status === 404) return "No se encontró lo que busca.";
    if (status === 423) return "Confirme su contraseña e intente de nuevo.";
    if (status === 429) return "Demasiados intentos. Espere un minuto e intente de nuevo.";

    return "No se pudo completar la acción. Revise su conexión e intente de nuevo.";
}
