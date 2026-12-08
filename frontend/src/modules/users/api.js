import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const userKeys = {
    all: ["users"],
    list: (filters) => ["users", "list", filters],
};

export const getUsers = (filters) =>
    api.get("/api/users", { params: withoutEmpty(filters) }).then((r) => r.data);

/** Devuelve { data, temporary_password }. */
export const createUser = (values) => api.post("/api/users", values).then((r) => r.data);

export const updateUser = ({ id, ...values }) => api.patch(`/api/users/${id}`, values).then((r) => r.data.data);

export const resetPassword = (id) =>
    api.post(`/api/users/${id}/reset-password`).then((r) => r.data.temporary_password);

export const resetTwoFactor = (id) => api.post(`/api/users/${id}/reset-two-factor`);
