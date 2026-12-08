import api from "@/lib/api";

export const COMPANY_KEY = ["company"];

/** Nombre y logo de la empresa. Es público: lo usa la pantalla de login. */
export const getCompany = () => api.get("/api/company", { skipAuthEvents: true }).then((r) => r.data.data);
