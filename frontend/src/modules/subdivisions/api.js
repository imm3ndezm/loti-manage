import api from "@/lib/api";

export const subdivisionKeys = {
    all: ["subdivisions"],
    list: ["subdivisions", "list"],
    detail: (id) => ["subdivisions", "detail", String(id)],
};

const data = (response) => response.data.data;

export const getSubdivisions = () => api.get("/api/subdivisions").then(data);

export const getSubdivision = (id) => api.get(`/api/subdivisions/${id}`).then(data);

export const createSubdivision = (values) => api.post("/api/subdivisions", values).then(data);

export const updateSubdivision = ({ id, ...values }) => api.patch(`/api/subdivisions/${id}`, values).then(data);

export const deleteSubdivision = (id) => api.delete(`/api/subdivisions/${id}`);

export const setRate = ({ id, ...values }) => api.post(`/api/subdivisions/${id}/rates`, values).then(data);

/** Devuelve cuántos lotes se crearon. */
export const addLots = ({ id, blocks }) =>
    api.post(`/api/subdivisions/${id}/lots`, { blocks }).then((r) => r.data.created);
