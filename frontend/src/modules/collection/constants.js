import { Banknote, Landmark } from "lucide-react";

export const UNREAD_REASONS = [
    { value: "closed_house", label: "Casa cerrada" },
    { value: "damaged", label: "Medidor dañado" },
    { value: "illegible", label: "Medidor ilegible" },
    { value: "other", label: "Otro motivo" },
];

export const unreadReasonLabel = (reason) => UNREAD_REASONS.find(({ value }) => value === reason)?.label;

export const PAYMENT_METHODS = [
    { value: "cash", label: "Efectivo", icon: Banknote },
    { value: "transfer", label: "Transferencia", icon: Landmark },
];

export const methodLabel = (method) => PAYMENT_METHODS.find(({ value }) => value === method)?.label;
