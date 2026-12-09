import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const alertKeys = {
    all: ["alerts"],
    list: (filters) => ["alerts", "list", filters],
    cutOff: (page) => ["alerts", "cut-off", page],
    estimate: (id) => ["alerts", "estimate", id],
};

export const getAlerts = (filters) => api.get("/api/alerts", { params: withoutEmpty(filters) }).then((r) => r.data);

export const getCutOffLots = (page) => api.get("/api/alerts/cut-off", { params: { page } }).then((r) => r.data);

export const getEstimate = (id) => api.get(`/api/alerts/${id}/estimate`).then((r) => r.data.data);

export const resolveAlert = ({ id, ...values }) => api.post(`/api/alerts/${id}/resolve`, values).then((r) => r.data.data);
