import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import * as collectionApi from "@/modules/collection/api";
import * as api from "@/modules/reports/api";
import * as usersApi from "@/modules/users/api";
import { makeCollector, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/reports/api", async (original) => ({
    reportKeys: (await original()).reportKeys,
    getDashboard: vi.fn(),
    getReportOptions: vi.fn(),
    getReport: vi.fn(),
    exportReport: vi.fn(),
    getAuditLogs: vi.fn(),
}));
vi.mock("@/modules/collection/api", async (original) => ({
    collectionKeys: (await original()).collectionKeys,
    getRound: vi.fn(),
}));
vi.mock("@/modules/users/api", async (original) => ({
    userKeys: (await original()).userKeys,
    getUsers: vi.fn(),
}));
vi.mock("@/modules/subdivisions/api", async (original) => ({
    subdivisionKeys: (await original()).subdivisionKeys,
    getSubdivisions: vi.fn().mockResolvedValue([{ id: 5, name: "Los Pinos" }]),
}));

const months = ["2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"].map((month, index) => ({
    month,
    billed: index === 5 ? "3.00" : "0.00",
    collected: index === 5 ? "9.50" : "0.00",
    m3: index === 5 ? 4 : 0,
}));

const billing = {
    title: "Facturado contra cobrado",
    subtitle: "Octubre 2026 a Diciembre 2026",
    uses_period: true,
    period: { period: "quarter", from: "2026-10-01", to: "2026-12-31" },
    columns: [
        { key: "month", label: "Mes", type: "month" },
        { key: "billed", label: "Facturado", type: "money" },
        { key: "collected", label: "Cobrado", type: "money" },
    ],
    rows: [
        { month: "2026-10-01", billed: "9.50", collected: "0.00" },
        { month: "2026-11-01", billed: "17.00", collected: "0.00" },
        { month: "2026-12-01", billed: "3.00", collected: "9.50" },
    ],
    totals: { month: "Total", billed: "29.50", collected: "9.50" },
    summary: [
        ["Facturado", "$29.50"],
        ["Cobrado", "$9.50"],
    ],
};

const click = async (name) => userEvent.click(await screen.findByRole("button", { name }));

beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockResolvedValue(makeUser({ role: "supervisor" }));
    api.getDashboard.mockResolvedValue({
        month: "2026-12-01",
        collected_month: "9.50",
        debt_total: "20.00",
        lots_with_debt: 1,
        pending_readings: 2,
        months,
    });
    api.getReportOptions.mockResolvedValue({ subdivisions: [{ id: 5, name: "Los Pinos" }], collectors: [{ id: 2, name: "Carlos" }] });
    api.getReport.mockResolvedValue(billing);
    collectionApi.getRound.mockResolvedValue([
        { id: 5, name: "Los Pinos", code: "LP", blocks: [{ block: "A", total: 5, read: 3, unread: 0, pending: 2 }] },
    ]);
});

describe("panel", () => {
    it("muestra las cifras del mes, la tabla de cada gráfica y la ronda", async () => {
        renderApp("/dashboard");

        // El panel se carga aparte (lazy): la primera vez tarda más.
        expect(await screen.findByText("$20.00", {}, { timeout: 5000 })).toBeInTheDocument();
        expect(screen.getByText("Cobrado este mes").nextSibling).toHaveTextContent("$9.50");
        expect(await screen.findByRole("progressbar", { name: "Manzana A de Los Pinos" })).toHaveAttribute("aria-valuenow", "60");

        await userEvent.click(screen.getAllByRole("button", { name: "Tabla" })[0]);
        const table = screen.getByRole("table", { name: "Facturado contra cobrado" });
        expect(within(table).getByText("Diciembre 2026")).toBeInTheDocument();
    });

    it("filtra por lotificación", async () => {
        renderApp("/dashboard?subdivision=5");

        await screen.findByText("$20.00", {}, { timeout: 5000 });
        expect(api.getDashboard).toHaveBeenCalledWith("5");
    });

    it("el cobrador no entra al panel", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeCollector());
        renderApp("/dashboard");

        await waitFor(() => expect(api.getDashboard).not.toHaveBeenCalled());
    });
});

describe("reportes", () => {
    it("pide el periodo elegido y muestra totales y resumen", async () => {
        renderApp("/reports?type=billing&period=quarter");

        expect(await screen.findByText("$29.50", { selector: "dd" })).toBeInTheDocument();
        expect(api.getReport).toHaveBeenCalledWith("billing", expect.objectContaining({ period: "quarter" }));
        expect(screen.getByRole("button", { name: "Trimestral" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByText("Total")).toBeInTheDocument();

        await click("Año");
        await waitFor(() => expect(api.getReport).toHaveBeenLastCalledWith("billing", expect.objectContaining({ period: "year" })));
    });

    it("entre fechas espera a tener las dos", async () => {
        renderApp("/reports?type=billing&period=range");

        expect(await screen.findByText("Elija las dos fechas.")).toBeInTheDocument();
        expect(api.getReport).not.toHaveBeenCalled();
    });

    it("descarga el reporte en Excel", async () => {
        const file = new File(["x"], "reporte-billing.xlsx");
        api.exportReport.mockResolvedValue(file);
        URL.createObjectURL = vi.fn(() => "blob:x");
        URL.revokeObjectURL = vi.fn();
        renderApp("/reports?type=billing&period=quarter");

        await click("Excel");
        await waitFor(() => expect(api.exportReport).toHaveBeenCalledWith("billing", expect.objectContaining({ period: "quarter" }), "xlsx"));
        expect(URL.createObjectURL).toHaveBeenCalledWith(file);
    });

    it("la deuda es a hoy y no pide periodo", async () => {
        api.getReport.mockResolvedValue({ ...billing, title: "Lotes con deuda", uses_period: false });
        renderApp("/reports");

        expect(await screen.findByText("Lotes con deuda", { selector: "h2" })).toBeInTheDocument();
        expect(screen.queryByRole("group", { name: "Periodo" })).not.toBeInTheDocument();
    });
});

describe("auditoría", () => {
    it("muestra quién cambió qué, solo al administrador", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeUser());
        usersApi.getUsers.mockResolvedValue({ data: [{ id: 2, name: "Carlos" }], meta: {} });
        api.getAuditLogs.mockResolvedValue({
            data: [
                {
                    id: 1,
                    created_at: "2026-12-08T16:30:00Z",
                    user: "Carlos",
                    action: "updated",
                    type: "reading",
                    auditable_id: 4,
                    old_values: { value: 130 },
                    new_values: { value: 134 },
                    ip_address: "127.0.0.1",
                },
            ],
            meta: { current_page: 1, last_page: 1 },
        });
        renderApp("/audit?type=reading");

        expect(await screen.findByText("Lectura #4")).toBeInTheDocument();
        expect(api.getAuditLogs).toHaveBeenCalledWith(expect.objectContaining({ type: "reading" }));
        await userEvent.click(screen.getByText("1 campo"));
        expect(screen.getByText("130 → 134")).toBeInTheDocument();
    });

    it("el supervisor no entra a la auditoría", async () => {
        renderApp("/audit");

        await waitFor(() => expect(api.getAuditLogs).not.toHaveBeenCalled());
    });
});
