import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { today } from "@/lib/format";
import * as authApi from "@/modules/auth/api";
import * as collectionApi from "@/modules/collection/api";
import * as customersApi from "@/modules/customers/api";
import * as lotsApi from "@/modules/lots/api";
import * as metersApi from "@/modules/meters/api";
import * as paymentsApi from "@/modules/payments/api";
import * as subdivisionsApi from "@/modules/subdivisions/api";
import { makeCollector, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/meters/api");
vi.mock("@/modules/collection/api", async (original) => ({
    collectionKeys: (await original()).collectionKeys,
    getReadings: vi.fn(),
    correctReading: vi.fn(),
    getReceipt: vi.fn(),
}));
vi.mock("@/modules/customers/api", async (original) => ({
    customerKeys: (await original()).customerKeys,
    getCustomers: vi.fn(),
    createCustomer: vi.fn(),
}));
vi.mock("@/modules/lots/api", async (original) => ({
    lotKeys: (await original()).lotKeys,
    serviceKey: (await original()).serviceKey,
    getLots: vi.fn(),
    getLot: vi.fn(),
    updateLot: vi.fn(),
    deleteLot: vi.fn(),
    getService: vi.fn(),
    cutOff: vi.fn(),
    reconnect: vi.fn(),
    changeServiceStatus: vi.fn(),
}));
vi.mock("@/modules/payments/api", async (original) => ({
    paymentKeys: (await original()).paymentKeys,
    getPayments: vi.fn(),
}));
vi.mock("@/modules/subdivisions/api", async (original) => ({
    subdivisionKeys: (await original()).subdivisionKeys,
    getSubdivisions: vi.fn(),
}));

const meter = {
    id: 3,
    serial_number: "M-100",
    installed_at: "2026-01-15",
    initial_reading: 120,
    removed_at: null,
    final_reading: null,
    removal_reason: null,
};
const owner = { id: 7, full_name: "María López", phone: "7123-4567" };
const emptyLot = {
    id: 9,
    code: "LP-A-1",
    block: "A",
    number: 1,
    subdivision: { id: 5, name: "Los Pinos", code: "LP" },
    owner: null,
    payer: null,
    meter: null,
    meters: [],
    missing: ["owner", "meter"],
};
const completeLot = { ...emptyLot, owner, meter, meters: [meter], missing: [] };

beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockResolvedValue(makeUser({ role: "supervisor" }));
    subdivisionsApi.getSubdivisions.mockResolvedValue([{ id: 5, name: "Los Pinos", code: "LP", is_active: true }]);
    lotsApi.getLots.mockResolvedValue({ data: [emptyLot], meta: { current_page: 1, last_page: 1 } });
    lotsApi.getLot.mockResolvedValue(emptyLot);
    collectionApi.getReadings.mockResolvedValue({ data: [], meta: { correctable_id: null } });
    paymentsApi.getPayments.mockResolvedValue({ data: [], meta: { current_page: 1, last_page: 1 } });
    lotsApi.getService.mockResolvedValue({
        status: "active",
        overdue_count: 0,
        required_for_cut_off: 3,
        debt: "0.00",
        reconnection_fee: "5.00",
        last_reading: 100,
        events: [],
    });
});

describe("lista de lotes", () => {
    it("toma los filtros de la dirección y dice qué falta", async () => {
        renderApp("/lots?subdivision=5&data=incomplete");

        expect(await screen.findByText("Falta propietario y medidor")).toBeInTheDocument();
        expect(lotsApi.getLots).toHaveBeenCalledWith({ search: "", subdivision_id: "5", data: "incomplete", page: 1 });
    });

    it("busca al dejar de escribir y vuelve a la primera página", async () => {
        renderApp("/lots?page=3");

        await userEvent.type(await screen.findByRole("searchbox"), "lpa1");

        await waitFor(() =>
            expect(lotsApi.getLots).toHaveBeenLastCalledWith({ search: "lpa1", subdivision_id: "", data: "", page: 1 }),
        );
    });

    it("el cobrador no abre estas pantallas", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeCollector());
        renderApp("/lots/9");

        await waitFor(() => expect(authApi.getCurrentUser).toHaveBeenCalled());
        expect(await screen.findByRole("main")).toBeInTheDocument();
        expect(lotsApi.getLot).not.toHaveBeenCalled();
    });
});

describe("ficha del lote", () => {
    it("crea y asigna el propietario sin salir", async () => {
        customersApi.createCustomer.mockResolvedValue(owner);
        lotsApi.updateLot.mockResolvedValue(completeLot);
        renderApp("/lots/9");

        await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
        await userEvent.click(await screen.findByRole("button", { name: "Crear propietario" }));
        await userEvent.type(await screen.findByLabelText("Nombre completo"), "María López");
        await userEvent.click(screen.getByRole("button", { name: "Crear cliente" }));
        await userEvent.click(await screen.findByRole("button", { name: "Guardar cambios" }));

        expect(await screen.findByText("Cambios guardados")).toBeInTheDocument();
        expect(lotsApi.updateLot).toHaveBeenCalledWith({ id: 9, block: "A", number: "1", owner_id: 7, payer_id: null });
    });

    it("registra el medidor con lectura inicial 0, editable", async () => {
        metersApi.registerMeter.mockResolvedValue(meter);
        renderApp("/lots/9");

        expect(await screen.findByText(/no se puede leer ni cobrar/)).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Registrar medidor" }));
        await userEvent.type(await screen.findByLabelText("Número de medidor"), "m-100");
        const reading = screen.getByLabelText("Lectura inicial (m³)");
        expect(reading).toHaveValue("0");
        await userEvent.clear(reading);
        await userEvent.type(reading, "120");
        await userEvent.click(
            within(screen.getByRole("dialog")).getByRole("button", { name: "Registrar medidor" }),
        );

        expect(await screen.findByText("Medidor registrado")).toBeInTheDocument();
        expect(metersApi.registerMeter).toHaveBeenCalledWith({
            lotId: 9,
            serial_number: "M-100",
            initial_reading: "120",
            installed_at: today(),
        });
    });

    it("cambia el medidor con lectura final y motivo", async () => {
        lotsApi.getLot.mockResolvedValue(completeLot);
        metersApi.changeMeter.mockResolvedValue(meter);
        renderApp("/lots/9");

        await userEvent.click(await screen.findByRole("button", { name: "Cambiar medidor" }));
        await userEvent.type(await screen.findByLabelText("Lectura final del medidor M-100 (m³)"), "450");
        await userEvent.type(screen.getByLabelText("Motivo del cambio"), "Dañado");
        await userEvent.type(screen.getByLabelText("Número del medidor nuevo"), "M-200");
        await userEvent.click(screen.getByRole("button", { name: "Registrar cambio" }));

        expect(await screen.findByText("Cambio registrado")).toBeInTheDocument();
        expect(metersApi.changeMeter).toHaveBeenCalledWith({
            lotId: 9,
            changed_at: today(),
            final_reading: "450",
            removal_reason: "Dañado",
            serial_number: "M-200",
            initial_reading: "0",
        });
    });

    it("muestra el historial y ya no deja quitar el medidor después de un cambio", async () => {
        const old = { ...meter, id: 2, serial_number: "M-050", removed_at: "2026-01-15", final_reading: 900, removal_reason: "Dañado" };
        lotsApi.getLot.mockResolvedValue({ ...completeLot, meters: [meter, old] });
        renderApp("/lots/9");

        expect(await screen.findByText("M-050")).toBeInTheDocument();
        expect(screen.getByText("En uso")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Quitar" })).not.toBeInTheDocument();
    });

    it("borra un lote vacío y vuelve a la lista", async () => {
        lotsApi.deleteLot.mockResolvedValue();
        renderApp("/lots/9");

        await userEvent.click(await screen.findByRole("button", { name: "Más acciones del lote" }));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Borrar lote" }));
        await userEvent.click(await screen.findByRole("button", { name: "Borrar" }));

        expect(await screen.findByText("Lote borrado")).toBeInTheDocument();
        expect(await screen.findByRole("searchbox")).toBeInTheDocument();
        expect(lotsApi.deleteLot).toHaveBeenCalledWith(9);
    });

    it("no ofrece borrar un lote con datos", async () => {
        lotsApi.getLot.mockResolvedValue(completeLot);
        renderApp("/lots/9");

        expect(await screen.findByText("Completo")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Más acciones del lote" })).not.toBeInTheDocument();
    });

    it("muestra las lecturas y corrige la última sin pagos", async () => {
        const reading = {
            id: 41,
            period: "2026-12-01",
            status: "read",
            previous_value: 120,
            value: 130,
            consumption: 10,
            unread_reason: null,
            note: null,
            recorded_by: "Carlos",
            charge: { total: "7.50", status: "pending", payment_id: null },
        };
        const paid = { ...reading, id: 40, period: "2026-11-01", charge: { total: "5.00", status: "paid", payment_id: 8 } };
        lotsApi.getLot.mockResolvedValue(completeLot);
        collectionApi.getReadings.mockResolvedValue({ data: [reading, paid], meta: { correctable_id: 41 } });
        collectionApi.correctReading.mockResolvedValue(reading);
        renderApp("/lots/9");

        expect(await screen.findByRole("button", { name: "Recibo de Noviembre 2026" })).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Corregir" }));
        const input = await screen.findByLabelText("Lectura actual (m³)");
        await userEvent.clear(input);
        await userEvent.type(input, "131");
        await userEvent.click(screen.getByRole("button", { name: "Guardar corrección" }));

        expect(await screen.findByText("Lectura corregida")).toBeInTheDocument();
        expect(collectionApi.correctReading).toHaveBeenCalledWith({ readingId: 41, value: "131", note: "" });
    });
});
