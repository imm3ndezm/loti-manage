import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import { lateFeeCents, toDecimal, totalCents } from "@/modules/collection/amounts";
import * as api from "@/modules/collection/api";
import * as paymentsApi from "@/modules/payments/api";
import { httpError, makeCollector, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/collection/api", async (original) => ({
    collectionKeys: (await original()).collectionKeys,
    getRound: vi.fn(),
    getCollectionLots: vi.fn(),
    getTodayPayments: vi.fn(),
    getVisit: vi.fn(),
    getReadings: vi.fn(),
    saveReading: vi.fn(),
    correctReading: vi.fn(),
    reportUnread: vi.fn(),
    registerPayment: vi.fn(),
    getReceipt: vi.fn(),
}));
vi.mock("@/modules/payments/api", async (original) => ({
    paymentKeys: (await original()).paymentKeys,
    getCorrection: vi.fn(),
}));

const charge = (id, period, amount, due_date, status) => ({
    id,
    period,
    amount,
    due_date,
    status,
    consumption_m3: 10,
    price_per_m3: "0.7500",
    late_fee: "2.00",
    total: status === "overdue" ? toDecimal(Number(amount) * 100 + 200) : amount,
});
const october = charge(1, "2026-10-01", "7.50", "2026-10-31", "overdue");
const november = charge(2, "2026-11-01", "15.00", "2026-11-30", "overdue");
const december = charge(3, "2026-12-01", "3.00", "2026-12-31", "pending");

const visit = {
    lot: {
        id: 9,
        code: "LP-A-2",
        service_status: "active",
        subdivision: { id: 5, name: "Los Pinos", code: "LP" },
        owner: { id: 7, full_name: "José Núñez", phone: "7234-5678" },
        payer: null,
        meter: { id: 3, serial_number: "M-2" },
        missing: [],
    },
    today: "2026-12-08",
    period: "2026-12-01",
    reading: null,
    can_correct: false,
    base: { previous: 130, carried: 0, last_period: "2026-11-01" },
    charges: [october, november],
    unverified_payments: [],
    bank_account: "Banco Uno 123",
};
const reading = { id: 4, status: "read", value: 134, previous_value: 130, consumption: 4, note: null, period: "2026-12-01" };
const readVisit = { ...visit, reading, can_correct: true, charges: [october, november, december] };

const payment = {
    id: 20,
    lot: { id: 9, code: "LP-A-2" },
    customer: "José Núñez",
    method: "cash",
    status: "confirmed",
    amount: "29.50",
    remaining_debt: "0.00",
    created_at: "2026-12-08T16:30:00Z",
    receipt_number: "0001",
    reference_number: null,
    received_by: "Carlos Cobrador",
    periods: ["2026-10-01", "2026-11-01", "2026-12-01"],
};

const listLot = {
    id: 9,
    code: "LP-A-2",
    customer: "José Núñez",
    service_status: "active",
    missing: [],
    reading_status: null,
    pending_count: 2,
    overdue_count: 2,
    has_unverified_payment: false,
};
const meta = { current_page: 1, last_page: 1 };

const click = async (name) => userEvent.click(await screen.findByRole("button", { name }));

beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn(() => Promise.resolve()); // como en Chrome
    authApi.getCurrentUser.mockResolvedValue(makeCollector());
    api.getVisit.mockResolvedValue(visit);
    api.getReceipt.mockResolvedValue(new Blob(["%PDF"]));
    api.getCollectionLots.mockResolvedValue({ data: [listLot], meta });
    api.getRound.mockResolvedValue([
        {
            id: 5,
            name: "Los Pinos",
            code: "LP",
            blocks: [
                { block: "A", total: 20, read: 4, unread: 1, pending: 15 },
                { block: "B", total: 15, read: 0, unread: 0, pending: 8 },
            ],
        },
    ]);
});

afterEach(() => {
    delete navigator.canShare;
    delete navigator.share;
});

describe("montos", () => {
    it("cobra un solo recargo fijo por cada mes vencido en la fecha del pago", () => {
        expect(totalCents([october, november, december], "2026-12-08")).toBe(2950);
        expect(lateFeeCents(october, "2026-10-31")).toBe(0);
        expect(lateFeeCents(october, "2026-11-01")).toBe(200);
    });

    it("no pierde centavos", () => {
        expect(toDecimal(totalCents([{ amount: "0.10" }, { amount: "0.20" }].map((c) => ({ ...december, ...c })), "2026-12-08"))).toBe("0.30");
    });
});

describe("visita", () => {
    it("lee, calcula, cobra en efectivo y entrega el recibo", async () => {
        api.saveReading.mockImplementation(async () => {
            api.getVisit.mockResolvedValue(readVisit);
            return reading;
        });
        api.registerPayment.mockResolvedValue(payment);
        renderApp("/collect/9");

        expect(await screen.findByText("José Núñez")).toBeInTheDocument();
        await click("Ingresar lectura");
        await userEvent.type(screen.getByLabelText("Lectura actual (m³)"), "134");
        expect(screen.getByText("4 m³")).toBeInTheDocument();
        await click("Guardar lectura");

        expect(await screen.findByText("$29.50")).toBeInTheDocument();
        expect(api.saveReading).toHaveBeenCalledWith({ lotId: 9, value: "134", note: "" });
        await click("Continuar");
        expect(screen.getByRole("button", { name: "Cobrar $29.50" })).toBeDisabled();
        await userEvent.type(screen.getByLabelText("Número de recibo del talonario"), "0001");
        await click("Cobrar $29.50");
        expect(await screen.findByText(/los pagos no se pueden borrar/)).toBeInTheDocument();
        expect(api.registerPayment).not.toHaveBeenCalled();
        await click("Registrar pago");

        expect(await screen.findByText("Pago registrado")).toBeInTheDocument();
        expect(api.registerPayment).toHaveBeenCalledWith({
            lotId: 9,
            request_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
            charge_ids: [1, 2, 3],
            amount: "29.50",
            method: "cash",
            receipt_number: "0001",
        });
        expect(await screen.findByRole("button", { name: "Descargar recibo" })).toBeEnabled();
    });

    it("paga desde el mes más antiguo, sin saltarse ninguno", async () => {
        api.getVisit.mockResolvedValue(readVisit);
        renderApp("/collect/9");

        await click("Cobrar");
        const boxes = screen.getAllByRole("checkbox");
        expect(boxes[0]).toBeDisabled();
        await userEvent.click(boxes[1]);
        expect(boxes.map((box) => box.checked)).toEqual([true, false, false]);
        await userEvent.click(boxes[2]);
        expect(boxes.map((box) => box.checked)).toEqual([true, true, true]);
    });

    it("calcula el recargo con la fecha de la transferencia y reintenta con el mismo identificador", async () => {
        api.getVisit.mockResolvedValue({ ...readVisit, charges: [november] });
        api.registerPayment.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce({
            ...payment,
            method: "transfer",
            status: "pending_verification",
            receipt_number: null,
            reference_number: "AB1",
        });
        renderApp("/collect/9");

        await click("Cobrar");
        await click("Continuar");
        await userEvent.click(screen.getByRole("radio", { name: "Transferencia" }));
        expect(screen.getByText("Banco Uno 123")).toBeInTheDocument();
        await userEvent.type(screen.getByLabelText("Número de referencia"), "ab1");
        const date = screen.getByLabelText("Fecha de la transferencia");
        await userEvent.clear(date);
        await userEvent.type(date, "2026-11-30");
        await click("Cobrar $15.00");
        await click("Registrar pago");
        expect(await screen.findByText(/Revise su conexión/)).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        await click("Cobrar $15.00");
        await click("Registrar pago");
        expect(await screen.findByText("Pago por verificar")).toBeInTheDocument();

        const [[first], [second]] = api.registerPayment.mock.calls;
        expect(first).toEqual(second);
        expect(first).toMatchObject({ amount: "15.00", method: "transfer", reference_number: "AB1", paid_at: "2026-11-30" });
    });

    it("registra el pago correcto de una corrección con la fecha del pago anulado", async () => {
        paymentsApi.getCorrection.mockResolvedValue({
            id: 3,
            status: "approved",
            replacement: null,
            payment: { ...payment, lot: { id: 8, code: "LP-A-3" }, status: "voided", paid_at: "2026-11-20" },
        });
        api.getVisit.mockResolvedValue({ ...readVisit, charges: [november] });
        api.registerPayment.mockResolvedValue({ ...payment, amount: "15.00" });
        renderApp("/collect/9?correction=3");

        expect(await screen.findByText(/En efectivo se registra con fecha/)).toBeInTheDocument();
        await click("Cobrar");
        // Noviembre vence el 30: con la fecha del 20 no lleva recargo.
        await click("Continuar");
        await userEvent.type(screen.getByLabelText("Número de recibo del talonario"), "0002");
        await click("Cobrar $15.00");
        await click("Registrar pago");

        await waitFor(() =>
            expect(api.registerPayment).toHaveBeenCalledWith(expect.objectContaining({ amount: "15.00", correction_id: 3 })),
        );
    });

    it("la búsqueda conserva la corrección hasta la visita", async () => {
        renderApp("/collect?correction=3");

        expect(await screen.findByText(/Busque el lote donde va el pago correcto/)).toBeInTheDocument();
        expect(await screen.findByRole("link", { name: /Los Pinos/ })).toHaveAttribute("href", expect.stringContaining("correction=3"));
    });

    it("actualiza la deuda si el total cambió", async () => {
        api.getVisit.mockResolvedValue({ ...readVisit, charges: [december] });
        api.registerPayment.mockImplementation(async () => {
            api.getVisit.mockResolvedValue({ ...readVisit, today: "2027-01-01", charges: [december] });
            throw httpError(422, { errors: { amount: ["El total cambió: ahora es $5.00."] } });
        });
        renderApp("/collect/9");

        await click("Cobrar");
        await click("Continuar");
        await userEvent.type(screen.getByLabelText("Número de recibo del talonario"), "1");
        await click("Cobrar $3.00");
        await click("Registrar pago");

        expect(await screen.findByText(/El total cambió/)).toBeInTheDocument();
        expect(await screen.findByRole("button", { name: "Cobrar $5.00", hidden: true })).toBeInTheDocument();
    });

    it("pide una nota si la lectura es menor", async () => {
        api.saveReading.mockRejectedValue(httpError(422, { errors: { note: ["Explique por qué la lectura es menor."] } }));
        renderApp("/collect/9");

        await click("Ingresar lectura");
        await userEvent.type(screen.getByLabelText("Lectura actual (m³)"), "90");
        await userEvent.type(screen.getByLabelText("¿Por qué es menor que la anterior?"), "Al revés");
        expect(screen.getByText("0 m³")).toBeInTheDocument();
        await click("Guardar lectura");

        expect(await screen.findByText("Explique por qué la lectura es menor.")).toBeInTheDocument();
        expect(api.saveReading).toHaveBeenCalledWith({ lotId: 9, value: "90", note: "Al revés" });
    });

    it("muestra lo guardado si otra persona ya leyó el lote", async () => {
        api.saveReading.mockImplementation(async () => {
            api.getVisit.mockResolvedValue({ ...readVisit, can_correct: false });
            throw httpError(422, { errors: { value: ["Este lote ya tiene la lectura de este mes."] } });
        });
        renderApp("/collect/9");

        await click("Ingresar lectura");
        await userEvent.type(screen.getByLabelText("Lectura actual (m³)"), "135");
        await click("Guardar lectura");

        expect(await screen.findByText("Lectura de diciembre 2026")).toBeInTheDocument();
        expect(await screen.findByText("Este lote ya tiene la lectura de este mes.")).toBeInTheDocument();
    });

    it("reporta un medidor que no se pudo leer", async () => {
        api.reportUnread.mockImplementation(async () => {
            api.getVisit.mockResolvedValue({ ...visit, reading: { id: 4, status: "unread", unread_reason: "other", note: "Perro" } });
        });
        renderApp("/collect/9");

        await click("No se pudo leer el medidor");
        expect(screen.getByRole("button", { name: "Guardar reporte" })).toBeDisabled();
        await userEvent.click(screen.getByRole("radio", { name: "Otro motivo" }));
        await userEvent.type(screen.getByLabelText("Explique el motivo"), "Perro");
        await click("Guardar reporte");

        expect(await screen.findByText(/otro motivo \(Perro\)/)).toBeInTheDocument();
        expect(api.reportUnread).toHaveBeenCalledWith({ lotId: 9, reason: "other", note: "Perro" });
    });

    it("corrige la lectura del día", async () => {
        api.getVisit.mockResolvedValue(readVisit);
        api.correctReading.mockResolvedValue(reading);
        renderApp("/collect/9");

        await click("Corregir lectura");
        const input = screen.getByLabelText("Lectura actual (m³)");
        expect(input).toHaveValue("134");
        await userEvent.clear(input);
        await userEvent.type(input, "135");
        await click("Guardar corrección");

        await waitFor(() => expect(api.correctReading).toHaveBeenCalledWith({ readingId: 4, value: "135", note: "" }));
    });

    it("no deja leer un lote cortado, pero sí cobrar su deuda", async () => {
        api.getVisit.mockResolvedValue({ ...visit, lot: { ...visit.lot, service_status: "cut_off" } });
        renderApp("/collect/9");

        expect(await screen.findByText("Cortado")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Ingresar lectura" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Cobrar" })).toBeEnabled();
    });

    it("no deja leer ni cobrar un lote incompleto", async () => {
        api.getVisit.mockResolvedValue({ ...visit, lot: { ...visit.lot, owner: null, meter: null, missing: ["owner", "meter"] } });
        renderApp("/collect/9");

        expect(await screen.findByText(/le falta el propietario/)).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Ingresar lectura|Cobrar/ })).not.toBeInTheDocument();
    });

    it("desactiva el botón principal sin conexión", async () => {
        const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        renderApp("/collect/9");

        expect(await screen.findByRole("button", { name: "Ingresar lectura" })).toBeDisabled();
        onLine.mockRestore();
    });
});

describe("listas", () => {
    it("baja de lotificación a manzana y a lote, con el contador", async () => {
        renderApp("/collect");

        expect(await screen.findByText("Faltan 23 lotes por leer este mes")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("link", { name: /Los Pinos/ }));
        await userEvent.click(await screen.findByRole("link", { name: /Manzana A/ }));
        expect(await screen.findByText("2 meses atrasados")).toBeInTheDocument();
        expect(api.getCollectionLots).toHaveBeenCalledWith({ subdivision_id: 5, block: "A", page: 1 });
        await userEvent.click(screen.getByRole("link", { name: /LP-A-2/ }));

        expect(await screen.findByRole("button", { name: "Ingresar lectura" })).toBeInTheDocument();
    });

    it("busca mientras se escribe y abre el lote", async () => {
        renderApp("/collect");

        await userEvent.type(await screen.findByRole("combobox"), "lpa2");
        await userEvent.click(await screen.findByRole("option", { name: /LP-A-2/ }));

        expect(await screen.findByRole("button", { name: "Ingresar lectura" })).toBeInTheDocument();
        expect(api.getCollectionLots).toHaveBeenCalledWith({ search: "lpa2" });
    });

    it("la ruta empieza por los lotes que faltan", async () => {
        renderApp("/collect/route");

        expect(await screen.findByText("Por leer", { selector: "span.inline-flex" })).toBeInTheDocument();
        expect(api.getCollectionLots).toHaveBeenCalledWith({ subdivision_id: "", reading: "pending", page: 1 });
    });

    it("la ruta vuelve a la última página que existe", async () => {
        api.getCollectionLots.mockImplementation(async ({ page }) =>
            page === 2 ? { data: [], meta: { current_page: 2, last_page: 1 } } : { data: [listLot], meta },
        );
        renderApp("/collect/route?page=2");

        expect(await screen.findByRole("link", { name: /LP-A-2/ })).toBeInTheDocument();
        expect(screen.queryByText("No quedan lotes por leer.")).not.toBeInTheDocument();
    });

    it("muestra los cobros de hoy y comparte su recibo", async () => {
        navigator.canShare = vi.fn(() => true);
        navigator.share = vi.fn().mockResolvedValue();
        api.getTodayPayments.mockResolvedValue({
            data: [payment],
            meta: { ...meta, totals: { cash: "29.50", transfer: "0.00" } },
        });
        renderApp("/collect/today");

        const table = await screen.findByRole("table");
        expect(within(table).getByText("10:30")).toBeInTheDocument();
        expect(within(table).queryByText("Recibió")).not.toBeInTheDocument();
        await click("Recibo de LP-A-2");
        await click("Compartir PDF por WhatsApp");

        expect(navigator.share.mock.calls[0][0].files[0].name).toBe("recibo-LP-A-2-20.pdf");
    });

    it("la oficina ve quién recibió cada cobro", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeUser());
        api.getTodayPayments.mockResolvedValue({
            data: [payment],
            meta: { ...meta, totals: { cash: "29.50", transfer: "0.00" } },
        });
        renderApp("/collect/today");

        expect(await screen.findByText("Carlos Cobrador")).toBeInTheDocument();
    });
});
