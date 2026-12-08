import api from "@/lib/api";

/** Incluye idle_minutes: el tiempo sin actividad que eligió el administrador. */
export const getCurrentUser = () =>
    api.get("/api/user").then(({ data }) => ({ ...data.data, idle_minutes: data.idle_minutes }));

/** Devuelve true si falta el segundo paso. */
export async function login(credentials) {
    await api.get("/api/sanctum/csrf-cookie");
    const { data } = await api.post("/api/login", credentials);

    return data.two_factor === true;
}

export const submitTwoFactorChallenge = (payload) => api.post("/api/two-factor-challenge", payload);

export const logout = () => api.post("/api/logout", null, { skipAuthEvents: true });

export const updatePassword = (payload) => api.put("/api/user/password", payload);

export const confirmPassword = (password) => api.post("/api/user/confirm-password", { password });

/** Genera el secreto y devuelve lo necesario para agregarlo a la app autenticadora. */
export async function startTwoFactorSetup() {
    await api.post("/api/user/two-factor-authentication");
    const [qr, secret] = await Promise.all([
        api.get("/api/user/two-factor-qr-code"),
        api.get("/api/user/two-factor-secret-key"),
    ]);

    return { qrSvg: qr.data.svg, secretKey: secret.data.secretKey };
}

export const confirmTwoFactorSetup = (code) => api.post("/api/user/confirmed-two-factor-authentication", { code });

export const disableTwoFactor = () => api.delete("/api/user/two-factor-authentication");

export const getRecoveryCodes = () => api.get("/api/user/two-factor-recovery-codes").then((r) => r.data);

export const regenerateRecoveryCodes = () => api.post("/api/user/two-factor-recovery-codes");
