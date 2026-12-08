import { afterEach, describe, expect, it, vi } from "vitest";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { formatDate, formatDateTime, formatMoney, formatMonth, today, upcomingMonths } from "@/lib/format";
import { maskCode, maskDecimal, maskDui, maskInteger, maskPhone } from "@/lib/masks";

describe("formatDateTime", () => {
    it("usa la hora de El Salvador", () => {
        expect(formatDateTime("2026-12-08T00:30:00Z")).toBe("07 dic 2026, 18:30");
    });

    it("acepta fechas vacías", () => {
        expect(formatDateTime(null)).toBe("");
    });
});

describe("errores", () => {
    const error = (status, data = {}) => ({ response: { status, data } });

    it("toma el primer mensaje de cada campo", () => {
        expect(fieldErrors(error(422, { errors: { name: ["Uno", "Dos"] } }))).toEqual({ name: "Uno" });
        expect(fieldErrors(error(500))).toEqual({});
        expect(fieldErrors(null)).toEqual({});
    });

    it("nunca muestra mensajes técnicos", () => {
        expect(errorMessage(error(500, { message: "SQLSTATE[42P01]" }))).toMatch(/^No se pudo completar/);
        expect(errorMessage(new Error("Network Error"))).toMatch(/^No se pudo completar/);
        expect(errorMessage(error(403))).toBe("No tiene permiso para esta acción.");
    });
});

describe("fechas y montos", () => {
    afterEach(() => vi.useRealTimers());

    it("muestra fechas, meses y montos", () => {
        expect(formatDate("2026-12-07")).toBe("07 dic 2026");
        expect(formatMonth("2027-01")).toBe("Enero 2027");
        expect(formatMoney("0.7500")).toBe("$0.75");
        expect(formatMoney("0.1255")).toBe("$0.1255");
    });

    it("usa el día de El Salvador y cruza el fin de año", () => {
        vi.useFakeTimers({ now: new Date("2027-01-01T03:00:00Z") });

        expect(today()).toBe("2026-12-31");
        expect(upcomingMonths(3)).toEqual(["2026-12", "2027-01", "2027-02"]);
    });
});

describe("máscaras", () => {
    it("dan formato mientras se escribe", () => {
        expect(maskDui("0123")).toBe("0123");
        expect(maskDui("012345678999")).toBe("01234567-8");
        expect(maskPhone("71234567")).toBe("7123-4567");
        expect(maskCode("lp-1 ñ")).toBe("LP1");
        expect(maskInteger("12a.5")).toBe("125");
        expect(maskDecimal("0,12555", 4)).toBe("0.1255");
        expect(maskDecimal("5.")).toBe("5.");
    });
});
