import axios from "axios";

const api = axios.create({
    baseURL: "/", // mismo dominio; todas las rutas de Laravel empiezan con /api
    withCredentials: true, // envía la cookie de sesión
    withXSRFToken: true, // envía el token CSRF
    headers: { Accept: "application/json" },
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;

        if (!error.config?.skipAuthEvents) {
            // La sesión ya no es válida: se cierra en el frontend.
            if (status === 401 || status === 419) {
                window.dispatchEvent(new Event("auth:expired"));
            }
            // El rol o el estado de la cuenta pudo cambiar: se vuelve a pedir el usuario.
            if (status === 403) {
                window.dispatchEvent(new Event("auth:forbidden"));
            }
        }

        return Promise.reject(error);
    },
);

export default api;
