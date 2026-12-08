import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatMonth, upcomingMonths } from "@/lib/format";
import * as authApi from "@/modules/auth/api";
import * as subdivisionsApi from "@/modules/subdivisions/api";
import { codeRange, followingBlock, newBlock, totalLots } from "@/modules/subdivisions/blocks";
import { httpError, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/subdivisions/api", async (original) => ({
    subdivisionKeys: (await original()).subdivisionKeys,
    getSubdivisions: vi.fn(),
    getSubdivision: vi.fn(),
    createSubdivision: vi.fn(),
    updateSubdivision: vi.fn(),
    deleteSubdivision: vi.fn(),
    setRate: vi.fn(),
    addLots: vi.fn(),
}));

const [thisMonth, nextMonth] = upcomingMonths(2);
const rate = { id: 1, month: thisMonth, price_per_m3: "0.7500", late_fee: "2.00", reconnection_fee: "5.00" };
const subdivision = {
    id: 5,
    name: "Los Pinos",
    code: "LP",
    is_active: true,
    payment_due_day: null,
    lots_count: 35,
    incomplete_lots_count: 32,
    current_rate: rate,
    rates: [rate],
    collectors: [],
};

beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockResolvedValue(makeUser());
    subdivisionsApi.getSubdivisions.mockResolvedValue([subdivision]);
    subdivisionsApi.getSubdivision.mockResolvedValue(subdivision);
});

describe("manzanas", () => {
    it("propone la siguiente y calcula los códigos", () => {
        expect(followingBlock({ block: "A", count: "20" })).toMatchObject({ block: "B", count: "20" });
        expect(followingBlock({ block: "9", count: "" }).block).toBe("10");
        expect(followingBlock({ block: "Z", count: "" }).block).toBe("");
        expect(codeRange("LP", newBlock({ block: "A", count: "20" }))).toBe("LP-A-1 a LP-A-20");
        expect(codeRange("LP", newBlock({ block: "A", count: "1", first_number: "8" }))).toBe("LP-A-8");
        expect(codeRange("", newBlock({ block: "A", count: "1" }))).toBeNull();
        expect(totalLots([{ count: "20" }, { count: "" }, { count: "15" }])).toBe(35);
    });
});

describe("crear lotificación", () => {
    const fill = async () => {
        await userEvent.type(await screen.findByLabelText("Nombre"), "Las Flores");
        await userEvent.type(screen.getByLabelText("Código"), "lf");
        await userEvent.type(screen.getByLabelText("Precio por m³ ($)"), "0.75");
        await userEvent.type(screen.getByLabelText("Recargo por atraso ($)"), "2");
        await userEvent.type(screen.getByLabelText("Lotes"), "20");
        await userEvent.click(screen.getByRole("button", { name: "Agregar manzana" }));
        const second = within(screen.getByRole("group", { name: "Manzana 2" }));
        await userEvent.clear(second.getByLabelText("Lotes"));
        await userEvent.type(second.getByLabelText("Lotes"), "15");
        await userEvent.click(screen.getByRole("button", { name: "Revisar y crear" }));
    };

    it("muestra el total y los códigos antes de crear todo de una vez", async () => {
        subdivisionsApi.createSubdivision.mockResolvedValue(subdivision);
        renderApp("/subdivisions/new");

        await fill();
        expect(await screen.findByText("Se crearán 35 lotes: LF-A-1 a LF-A-20, LF-B-1 a LF-B-15.")).toBeInTheDocument();
        expect(subdivisionsApi.createSubdivision).not.toHaveBeenCalled();
        await userEvent.click(screen.getByRole("button", { name: "Crear lotificación" }));

        expect(await screen.findByRole("heading", { name: "Los Pinos" })).toBeInTheDocument();
        expect(subdivisionsApi.createSubdivision).toHaveBeenCalledWith({
            name: "Las Flores",
            code: "LF",
            payment_due_day: null,
            price_per_m3: "0.75",
            late_fee: "2",
            reconnection_fee: "5.00",
            blocks: [
                { block: "A", count: "20", first_number: "1" },
                { block: "B", count: "15", first_number: "1" },
            ],
        });
    });

    it("marca los errores del servidor en su campo y conserva lo escrito", async () => {
        subdivisionsApi.createSubdivision.mockRejectedValue(
            httpError(422, { errors: { code: ["Ese código ya existe."], "blocks.1.count": ["Son demasiados lotes."] } }),
        );
        renderApp("/subdivisions/new");

        await fill();
        await userEvent.click(await screen.findByRole("button", { name: "Crear lotificación" }));

        expect(await screen.findByText("Ese código ya existe.")).toBeInTheDocument();
        expect(screen.getByText("Son demasiados lotes.")).toBeInTheDocument();
        expect(screen.getByLabelText("Nombre")).toHaveValue("Las Flores");
    });
});

describe("ficha de la lotificación", () => {
    it("programa una tarifa desde el mes siguiente", async () => {
        subdivisionsApi.setRate.mockResolvedValue({});
        renderApp("/subdivisions/5");

        await userEvent.click(await screen.findByRole("button", { name: "Nueva tarifa" }));
        const price = await screen.findByLabelText("Precio por m³ ($)");
        await userEvent.clear(price);
        await userEvent.type(price, "0.90");
        expect(within(screen.getByRole("dialog")).getByText(formatMonth(nextMonth))).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Guardar tarifa" }));

        expect(await screen.findByText("Tarifa guardada")).toBeInTheDocument();
        expect(subdivisionsApi.setRate).toHaveBeenCalledWith({
            id: 5,
            month: nextMonth,
            price_per_m3: "0.90",
            late_fee: "2.00",
            reconnection_fee: "5.00",
        });
    });

    it("explica por qué no se puede borrar", async () => {
        subdivisionsApi.deleteSubdivision.mockRejectedValue(
            httpError(422, { message: "Tiene lotes con datos.", errors: { subdivision: ["Tiene lotes con datos."] } }),
        );
        renderApp("/subdivisions/5");

        await userEvent.click(await screen.findByRole("button", { name: "Acciones de la lotificación" }));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Borrar" }));
        await userEvent.click(await screen.findByRole("button", { name: "Borrar" }));

        expect(await screen.findByText("Tiene lotes con datos.")).toBeInTheDocument();
    });

    it("el supervisor agrega lotes, pero no cambia la lotificación ni sus tarifas", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeUser({ role: "supervisor" }));
        renderApp("/subdivisions/5");

        expect(await screen.findByRole("button", { name: "Agregar lotes" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Nueva tarifa" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Acciones de la lotificación" })).not.toBeInTheDocument();
    });
});
