import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const lotKeys = {
    all: ["lots"],
    list: (filters) => ["lots", "list", filters],
    detail: (id) => ["lots", "detail", String(id)],
};

export const getLots = (filters) => api.get("/api/lots", { params: withoutEmpty(filters) }).then((r) => r.data);

export const getLot = (id) => api.get(`/api/lots/${id}`).then((r) => r.data.data);

export const updateLot = ({ id, ...values }) => api.patch(`/api/lots/${id}`, values).then((r) => r.data.data);

export const deleteLot = (id) => api.delete(`/api/lots/${id}`);
