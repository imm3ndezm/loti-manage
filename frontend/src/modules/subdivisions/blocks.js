/** Manzana en edición. "id" solo identifica la fila en pantalla. */
let nextId = 0;
export const newBlock = (values = {}) => ({ id: ++nextId, block: "", count: "", first_number: "1", ...values });

/** Propone la siguiente manzana: después de A va B; después de 1 va 2. Si no sabe, la deja vacía. */
export function followingBlock(last) {
    const name = last?.block ?? "";
    let block = "";

    if (/^\d+$/.test(name)) block = String(Number(name) + 1);
    if (/^[A-Y]$/.test(name)) block = String.fromCharCode(name.charCodeAt(0) + 1);

    return newBlock({ block, count: last?.count ?? "" });
}

export const toPayload = (blocks) =>
    blocks.map(({ block, count, first_number }) => ({ block, count, first_number: first_number || "1" }));

export const totalLots = (blocks) => blocks.reduce((total, { count }) => total + (Number(count) || 0), 0);

/** Códigos que se crearán en una manzana: "LP-A-1 a LP-A-20". Null si faltan datos. */
export function codeRange(code, { block, count, first_number }) {
    const total = Number(count);
    const first = Number(first_number || 1);

    if (!code || !block || total < 1) return null;

    const name = (number) => `${code}-${block}-${number}`;

    return total === 1 ? name(first) : `${name(first)} a ${name(first + total - 1)}`;
}
