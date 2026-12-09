// Colores de las gráficas (frontend.md, sección 8). Recharts necesita los valores, no las clases de Tailwind.
export const CHART_COLORS = {
    billed: "#7c9fb6", // cool-steel-400
    collected: "#326b9a", // pale-sky-600
    consumption: "#5492ab", // air-force-blue-500
    grid: "#becfda", // cool-steel-200
    text: "#496c83", // cool-steel-600
};

/** "2026-12-01" pasa a "Dic". */
export const shortMonth = (value) => {
    const names = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

    return names[Number(value.slice(5, 7)) - 1];
};

export const axisProps = {
    tickLine: false,
    axisLine: false,
    tick: { fill: CHART_COLORS.text, fontSize: 12 },
};
