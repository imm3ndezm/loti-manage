import { Ban, CircleCheck, CircleX, Clock, Hourglass } from "lucide-react";

export const PAYMENT_STATUSES = {
    confirmed: { tone: "success", icon: CircleCheck, label: "Confirmado" },
    pending_verification: { tone: "info", icon: Hourglass, label: "Por verificar" },
    rejected: { tone: "danger", icon: CircleX, label: "Rechazado" },
    voided: { tone: "neutral", icon: Ban, label: "Anulado" },
};

export const CORRECTION_STATUSES = {
    pending: { tone: "warning", icon: Clock, label: "Por revisar" },
    approved: { tone: "success", icon: CircleCheck, label: "Aprobada" },
    rejected: { tone: "neutral", icon: CircleX, label: "Rechazada" },
};

export const statusOptions = (statuses, all) => [
    { value: "", label: all },
    ...Object.entries(statuses).map(([value, { label }]) => ({ value, label })),
];

/** Pagos que todavía se pueden corregir. */
export const isActivePayment = (payment) => ["confirmed", "pending_verification"].includes(payment.status);
