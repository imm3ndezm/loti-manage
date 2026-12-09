// Sumas en centavos enteros. El servidor vuelve a calcular el total y rechaza el cobro si no coincide.

export const toCents = (amount) => Math.round(Number(amount) * 100);

export const toDecimal = (cents) => (cents / 100).toFixed(2);

/** Recargo de un cobro si se paga en esa fecha ("2026-12-08"): uno solo, si ya venció. */
export const lateFeeCents = (charge, date) => (charge.due_date < date ? toCents(charge.late_fee) : 0);

export const totalCents = (charges, date) =>
    charges.reduce((total, charge) => total + toCents(charge.amount) + lateFeeCents(charge, date), 0);
