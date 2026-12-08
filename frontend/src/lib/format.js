const DATE_PARTS = new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/El_Salvador",
});

/** Fecha y hora de El Salvador: "07 dic 2026, 18:30". */
export function formatDateTime(value) {
    if (!value) return "";

    const parts = Object.fromEntries(DATE_PARTS.formatToParts(new Date(value)).map(({ type, value }) => [type, value]));

    return `${parts.day} ${parts.month.replace(".", "")} ${parts.year}, ${parts.hour}:${parts.minute}`;
}
