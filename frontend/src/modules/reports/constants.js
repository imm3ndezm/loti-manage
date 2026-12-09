export const REPORTS = [
    { value: "debt", label: "Lotes con deuda" },
    { value: "billing", label: "Facturado contra cobrado" },
    { value: "collected", label: "Total cobrado" },
    { value: "consumption", label: "Consumo por lotificación" },
];

/** Todos terminan en el mes presente y lo incluyen. */
export const PERIODS = [
    { value: "month", label: "Mensual" },
    { value: "bimonth", label: "Bimestral" },
    { value: "quarter", label: "Trimestral" },
    { value: "semester", label: "6 meses" },
    { value: "year", label: "Año" },
    { value: "range", label: "Entre fechas" },
];
