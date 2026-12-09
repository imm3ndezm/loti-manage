import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const paymentKeys = {
    all: ["payments"],
    list: (filters) => ["payments", "list", filters],
    corrections: (status, page) => ["payments", "corrections", status, page],
    myCorrections: (page) => ["payments", "my-corrections", page],
    correction: (id) => ["payments", "correction", String(id)],
};

export const getPayments = (filters) => api.get("/api/payments", { params: withoutEmpty(filters) }).then((r) => r.data);

export const verifyPayment = (id) => api.post(`/api/payments/${id}/verify`).then((r) => r.data.data);

export const rejectPayment = ({ id, note }) => api.post(`/api/payments/${id}/reject`, { note }).then((r) => r.data.data);

export const getCorrections = (status, page) =>
    api.get("/api/payment-corrections", { params: { status, page } }).then((r) => r.data);

export const getMyCorrections = (page) => api.get("/api/me/payment-corrections", { params: { page } }).then((r) => r.data);

export const getCorrection = (id) => api.get(`/api/payment-corrections/${id}`).then((r) => r.data.data);

export const requestCorrection = (values) => api.post("/api/payment-corrections", values).then((r) => r.data.data);

export const approveCorrection = ({ id, note }) =>
    api.post(`/api/payment-corrections/${id}/approve`, { note }).then((r) => r.data.data);

export const rejectCorrection = ({ id, note }) =>
    api.post(`/api/payment-corrections/${id}/reject`, { note }).then((r) => r.data.data);
