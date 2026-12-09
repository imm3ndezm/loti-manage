import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as alertsApi from "@/modules/alerts/api";
import * as authApi from "@/modules/auth/api";
import * as api from "@/modules/payments/api";
import { makeCollector, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/payments/api", async (original) => ({
    paymentKeys: (await original()).paymentKeys,
    getPayments: vi.fn(),
    verifyPayment: vi.fn(),
    rejectPayment: vi.fn(),
    getCorrections: vi.fn(),
    getMyCorrections: vi.fn(),
    requestCorrection: vi.fn(),
    approveCorrection: vi.fn(),
    rejectCorrection: vi.fn(),
}));
vi.mock("@/modules/alerts/api", async (original) => ({
    alertKeys: (await original()).alertKeys,
    getAlerts: vi.fn(),
    getCutOffLots: vi.fn(),
    getEstimate: vi.fn(),
    resolveAlert: vi.fn(),
}));
vi.mock("@/modules/subdivisions/api", async (original) => ({
    subdivisionKeys: (await original()).subdivisionKeys,
    getSubdivisions: vi.fn().mockResolvedValue([{ id: 5, name: "Los Pinos" }]),
}));

const meta = { current_page: 1, last_page: 1 };
const payment = {
    id: 20,
    lot: { id: 9, code: "LP-A-2" },
    customer: "José Núñez",
    method: "transfer",
    status: "pending_verification",
    amount: "15.00",
    paid_at: "2026-11-30",
    created_at: "2026-12-08T16:30:00Z",
    receipt_number: null,
    reference_number: "AB1",
    received_by: "Carlos Cobrador",
    received_by_id: 2,
    correction: null,
    periods: ["2026-11-01"],
};
const correction = {
    id: 3,
    status: "pending",
    reason: "Era del lote LP-A-3",
    requested_by: "Carlos Cobrador",
    created_at: "2026-12-08T17:00:00Z",
    reviewed_by: null,
    review_note: null,
    payment: { ...payment, method: "cash", status: "confirmed", receipt_number: "0001", reference_number: null },
    replacement: null,
};
const urgent = {
    id: 7,
    type: "urgent_reading",
    lot: { id: 12, code: "LP-A-5", subdivision: "Los Pinos", customer: "Carlos Ernesto Ruiz" },
    reading: {
        period: "2026-11-01",
        status: "unread",
        unread_reason: "locked",
        previous_value: null,
        value: null,
        note: null,
        recorded_by: "Carlos Cobrador",
    },
};
const counts = { urgent_reading: 1, unread_meter: 0, reading_note: 0, cut_off: 1, pending_verification: 2 };

const click = async (name) => userEvent.click(await screen.findByRole("button", { name }));

beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockResolvedValue(makeUser({ role: "supervisor" }));
    api.getPayments.mockResolvedValue({ data: [payment], meta });
    api.getCorrections.mockResolvedValue({ data: [correction], meta });
    api.getMyCorrections.mockResolvedValue({ data: [], meta });
    alertsApi.getAlerts.mockResolvedValue({ data: [urgent], meta: { ...meta, counts } });
    alertsApi.getCutOffLots.mockResolvedValue({
        data: [{ id: 11, code: "LP-A-4", customer: "Ana Beatriz Flores", subdivision: "Los Pinos", overdue_count: 3, oldest_period: "2026-08-01", debt: "36.00" }],
        meta: { ...meta, required: 3 },
    });
});

describe("pagos", () => {
    it("filtra el historial desde la dirección", async () => {
        renderApp("/payments?status=voided&method=cash");

        expect(await screen.findByRole("table")).toBeInTheDocument();
        expect(api.getPayments).toHaveBeenCalledWith(expect.objectContaining({ status: "voided", method: "cash", page: 1 }));
    });

    it("confirma una transferencia", async () => {
        api.verifyPayment.mockResolvedValue({ ...payment, status: "confirmed" });
        renderApp("/payments/verify");

        const card = within(await screen.findByRole("list", { name: "Transferencias por verificar" }));
        expect(card.getByText("AB1")).toBeInTheDocument();
        await userEvent.click(card.getByRole("button", { name: "Confirmar" }));
        await click("Confirmar");

        await waitFor(() => expect(api.verifyPayment).toHaveBeenCalledWith(20));
        expect(api.getPayments).toHaveBeenCalledWith({ status: "pending_verification", method: "transfer", page: 1 });
    });

    it("rechaza una transferencia solo con motivo", async () => {
        api.rejectPayment.mockResolvedValue({ ...payment, status: "rejected" });
        renderApp("/payments/verify");

        await click("Rechazar");
        const dialog = within(await screen.findByRole("dialog"));
        expect(dialog.getByRole("button", { name: "Rechazar" })).toBeDisabled();
        await userEvent.type(dialog.getByLabelText("Motivo"), "No aparece en el banco");
        await userEvent.click(dialog.getByRole("button", { name: "Rechazar" }));

        await waitFor(() => expect(api.rejectPayment).toHaveBeenCalledWith({ id: 20, note: "No aparece en el banco" }));
    });

    it("pide la corrección de un pago desde el historial", async () => {
        api.getPayments.mockResolvedValue({ data: [{ ...payment, status: "confirmed" }], meta });
        api.requestCorrection.mockResolvedValue(correction);
        renderApp("/payments");

        await click("Más acciones del pago de LP-A-2");
        await userEvent.click(await screen.findByRole("menuitem", { name: "Pedir corrección" }));
        await userEvent.type(screen.getByLabelText("Qué está mal"), "Era del lote LP-A-3");
        await click("Enviar corrección");

        await waitFor(() => expect(api.requestCorrection).toHaveBeenCalledWith({ payment_id: 20, reason: "Era del lote LP-A-3" }));
    });

    it("no ofrece corregir un pago anulado", async () => {
        api.getPayments.mockResolvedValue({ data: [{ ...payment, status: "voided" }], meta });
        renderApp("/payments");

        expect(await screen.findByText("Anulado")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Más acciones/ })).not.toBeInTheDocument();
    });
});

describe("correcciones", () => {
    it("aprueba una corrección y ofrece registrar el pago correcto", async () => {
        api.approveCorrection.mockImplementation(async () => {
            const approved = { ...correction, status: "approved", payment: { ...correction.payment, status: "voided" } };
            api.getCorrections.mockResolvedValue({ data: [approved], meta });
            return approved;
        });
        renderApp("/payment-corrections");

        expect(await screen.findByText("“Era del lote LP-A-3”")).toBeInTheDocument();
        await click("Aprobar");
        await click("Aprobar y anular el pago");

        await waitFor(() => expect(api.approveCorrection).toHaveBeenCalledWith({ id: 3, note: null }));
        expect(await screen.findByRole("link", { name: "Registrar el pago correcto" })).toHaveAttribute(
            "href",
            "/collect?correction=3",
        );
    });

    it("el cobrador ve sus correcciones en su perfil", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeCollector());
        api.getMyCorrections.mockResolvedValue({ data: [correction], meta });
        renderApp("/profile");

        expect(await screen.findByText("“Era del lote LP-A-3”")).toBeInTheDocument();
        expect(screen.getByText("Por revisar")).toBeInTheDocument();
    });
});

describe("alertas", () => {
    it("muestra los conteos y autoriza el cobro estimado después de ver el monto", async () => {
        alertsApi.getEstimate.mockResolvedValue({ period: "2026-12-01", consumption: 8, months: 3, amount: "6.00" });
        alertsApi.resolveAlert.mockResolvedValue({ ...urgent, status: "resolved" });
        renderApp("/alerts");

        expect(await screen.findByRole("button", { name: "Lectura urgente 1" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByText(/2 transferencias/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Ir a leer" })).toHaveAttribute("href", "/collect/12");
        await click("Cobrar estimado");

        expect(await screen.findByText("8 m³ · $6.00")).toBeInTheDocument();
        await click("Autorizar cobro estimado");
        await waitFor(() => expect(alertsApi.resolveAlert).toHaveBeenCalledWith({ id: 7, action: "estimate", note: null }));
    });

    it("explica por qué no se puede estimar", async () => {
        const { httpError } = await import("@/test/render");
        alertsApi.getEstimate.mockRejectedValue(
            httpError(422, { message: "x", errors: { alert: ["El lote no tiene lecturas reales: hay que ir a leerlo."] } }),
        );
        renderApp("/alerts");

        await click("Cobrar estimado");
        expect(await screen.findByText(/hay que ir a leerlo/)).toBeInTheDocument();
    });

    it("lista los lotes para corte", async () => {
        renderApp("/alerts?type=cut_off");

        const table = await screen.findByRole("table", { name: "Lotes para corte" });
        expect(within(table).getByText("$36.00")).toBeInTheDocument();
        expect(screen.getByText(/3 o más cobros vencidos/)).toBeInTheDocument();
    });

    it("el cobrador no entra a las alertas", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeCollector());
        renderApp("/alerts");

        await waitFor(() => expect(alertsApi.getAlerts).not.toHaveBeenCalled());
    });
});
