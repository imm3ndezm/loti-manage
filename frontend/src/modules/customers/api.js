import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const customerKeys = {
    all: ["customers"],
    list: (filters) => ["customers", "list", filters],
};

export const getCustomers = (filters) =>
    api.get("/api/customers", { params: withoutEmpty(filters) }).then((r) => r.data);

export const createCustomer = (values) => api.post("/api/customers", values).then((r) => r.data.data);

export const updateCustomer = ({ id, ...values }) => api.put(`/api/customers/${id}`, values).then((r) => r.data.data);

export const deleteCustomer = (id) => api.delete(`/api/customers/${id}`);
