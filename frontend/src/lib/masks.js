const digits = (value, max) => value.replace(/\D/g, "").slice(0, max);

const split = (value, at) => (value.length > at ? `${value.slice(0, at)}-${value.slice(at)}` : value);

/** 01234567-8 */
export const maskDui = (value) => split(digits(value, 9), 8);

/** 7123-4567 */
export const maskPhone = (value) => split(digits(value, 8), 4);

/** Código de lotificación o manzana: mayúsculas y números, sin guiones. */
export const maskCode = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);

/** Solo números enteros. */
export const maskInteger = (value) => digits(value, 8);

/** Monto: números y un punto decimal. */
export function maskDecimal(value, decimals = 2) {
    const [whole, ...rest] = value.replace(",", ".").replace(/[^\d.]/g, "").split(".");

    return rest.length > 0 ? `${whole}.${rest.join("").slice(0, decimals)}` : whole;
}
