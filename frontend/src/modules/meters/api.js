import api from "@/lib/api";

const data = (response) => response.data.data;

export const registerMeter = ({ lotId, ...values }) => api.post(`/api/lots/${lotId}/meters`, values).then(data);

export const changeMeter = ({ lotId, ...values }) => api.post(`/api/lots/${lotId}/meter-changes`, values).then(data);

export const updateMeter = ({ id, ...values }) => api.put(`/api/meters/${id}`, values).then(data);

export const deleteMeter = (id) => api.delete(`/api/meters/${id}`);
