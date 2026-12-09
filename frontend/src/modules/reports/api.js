import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const reportKeys = {
    all: ["reports"],
    dashboard: (subdivision) => ["reports", "dashboard", subdivision],
    options: ["reports", "options"],
    report: (type, params) => ["reports", type, params],
    audit: (filters) => ["reports", "audit", filters],
};

export const getDashboard = (subdivision) =>
    api.get("/api/dashboard", { params: withoutEmpty({ subdivision_id: subdivision }) }).then((r) => r.data.data);

export const getReportOptions = () => api.get("/api/reports/options").then((r) => r.data.data);

export const getReport = (type, params) =>
    api.get(`/api/reports/${type}`, { params: withoutEmpty(params) }).then((r) => r.data.data);

/** El archivo del reporte en Excel o PDF, con el nombre que manda el servidor. */
export const exportReport = (type, params, format) =>
    api.get(`/api/reports/${type}`, { params: withoutEmpty({ ...params, format }), responseType: "blob" }).then((r) => {
        const name = /filename="?([^";]+)"?/.exec(r.headers["content-disposition"] ?? "")?.[1];

        return new File([r.data], name ?? `reporte-${type}.${format}`, { type: r.data.type });
    }, async (error) => {
        // Con responseType "blob" el error también llega como Blob: se lee el JSON para mostrar su mensaje.
        const data = error.response?.data;
        if (data instanceof Blob && data.type.includes("json")) {
            error.response.data = JSON.parse(await data.text());
        }

        throw error;
    });

export const getAuditLogs = (filters) => api.get("/api/audit-logs", { params: withoutEmpty(filters) }).then((r) => r.data);
