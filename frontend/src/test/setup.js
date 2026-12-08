import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { getCompany } from "@/modules/company/api";

// Todas las pantallas muestran el logo de la empresa.
vi.mock("@/modules/company/api", () => ({ COMPANY_KEY: ["company"], getCompany: vi.fn() }));

// jsdom no trae estas funciones del navegador.
globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
};
Element.prototype.getAnimations ??= () => [];

/** Simula el ancho de pantalla: por defecto, computadora. */
export function setDesktop(isDesktop) {
    window.matchMedia = vi.fn((query) => ({
        matches: query.includes("min-width") ? isDesktop : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
    }));
}

beforeEach(() => {
    setDesktop(true);
    localStorage.clear();
    getCompany.mockResolvedValue({ name: "LotiManage", logo_url: null });
});

afterEach(cleanup);
