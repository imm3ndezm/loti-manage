import api from "@/lib/api";
import { withoutEmpty } from "@/lib/params";

export const collectionKeys = {
    all: ["collection"],
    round: ["collection", "round"],
    lots: (filters) => ["collection", "lots", filters],
    today: (page) => ["collection", "today", page],
    visit: (lotId) => ["collection", "visit", String(lotId)],
    readings: (lotId, page) => ["collection", "readings", String(lotId), page],
    // Aparte: un recibo no se vuelve a descargar cuando se actualizan las listas.
    receipt: (paymentId) => ["receipt", paymentId],
};

export const getRound = () => api.get("/api/collection/round").then((r) => r.data.data);

export const getCollectionLots = (filters) =>
    api.get("/api/collection/lots", { params: withoutEmpty(filters) }).then((r) => r.data);

export const getTodayPayments = (page) => api.get("/api/collection/today", { params: { page } }).then((r) => r.data);

export const getVisit = (lotId) => api.get(`/api/lots/${lotId}/visit`).then((r) => r.data.data);

export const getReadings = (lotId, page) =>
    api.get(`/api/lots/${lotId}/readings`, { params: { page } }).then((r) => r.data);

export const saveReading = ({ lotId, ...values }) =>
    api.post(`/api/lots/${lotId}/readings`, values).then((r) => r.data.data);

export const correctReading = ({ readingId, ...values }) =>
    api.patch(`/api/readings/${readingId}`, values).then((r) => r.data.data);

export const reportUnread = ({ lotId, ...values }) =>
    api.post(`/api/lots/${lotId}/unread-reports`, values).then((r) => r.data.data);

export const registerPayment = ({ lotId, ...values }) =>
    api.post(`/api/lots/${lotId}/payments`, values).then((r) => r.data.data);

export const getReceipt = (paymentId) =>
    api.get(`/api/payments/${paymentId}/receipt`, { responseType: "blob" }).then((r) => r.data);
