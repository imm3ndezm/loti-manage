import { describe, expect, it } from "vitest";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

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
