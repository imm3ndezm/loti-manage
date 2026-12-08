const TIME_ZONE = "America/El_Salvador";

const DATE_PARTS = new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
});

const MONTHS = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
];

/** Fecha y hora de El Salvador: "07 dic 2026, 18:30". */
export function formatDateTime(value) {
    if (!value) return "";

    const parts = Object.fromEntries(DATE_PARTS.formatToParts(new Date(value)).map(({ type, value }) => [type, value]));

    return `${parts.day} ${parts.month.replace(".", "")} ${parts.year}, ${parts.hour}:${parts.minute}`;
}

/** Fecha sin hora, como la envía Laravel: "2026-12-07" pasa a "07 dic 2026". */
export function formatDate(value) {
    if (!value) return "";

    const [year, month, day] = value.split("-");

    return `${day} ${MONTHS[month - 1].slice(0, 3).toLowerCase()} ${year}`;
}

/** "2026-12" pasa a "Diciembre 2026". */
export function formatMonth(value) {
    const [year, month] = value.split("-");

    return `${MONTHS[month - 1]} ${year}`;
}

/** Monto en USD con 2 decimales, o hasta 4 en el precio por m³: "0.7500" pasa a "$0.75". */
export const formatMoney = (value) =>
    Number(value).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
    });

export const formatNumber = (value) => Number(value).toLocaleString("en-US");

/** Hoy en El Salvador: "2026-12-07". */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());

/** Este mes y los siguientes: ["2026-12", "2027-01", ...]. */
export function upcomingMonths(count) {
    const [year, month] = today().split("-").map(Number);

    return Array.from({ length: count }, (_, index) => {
        const total = year * 12 + (month - 1) + index;

        return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
    });
}
