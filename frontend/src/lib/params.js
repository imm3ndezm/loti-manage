/** Quita los filtros vacíos para no enviarlos. */
export const withoutEmpty = (params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""));
