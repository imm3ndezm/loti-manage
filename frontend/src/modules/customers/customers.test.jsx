import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import * as customersApi from "@/modules/customers/api";
import { httpError, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/customers/api", async (original) => ({
    customerKeys: (await original()).customerKeys,
    getCustomers: vi.fn(),
    createCustomer: vi.fn(),
    updateCustomer: vi.fn(),
    deleteCustomer: vi.fn(),
}));

const customer = (overrides) => ({
    id: 1,
    full_name: "María López",
    document_type: "dui",
    document_number: "01234567-8",
    phone: "7123-4567",
    email: null,
    owned_lots: [],
    paid_lots: [],
    ...overrides,
});

beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockResolvedValue(makeUser({ role: "supervisor" }));
    customersApi.getCustomers.mockResolvedValue({
        data: [customer(), customer({ id: 2, full_name: "José Díaz", owned_lots: [{ id: 9, code: "LP-A-1" }] })],
        meta: { current_page: 1, last_page: 1 },
    });
});

const fill = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Nuevo cliente" }));
    await userEvent.type(await screen.findByLabelText("Nombre completo"), "Rosa Pérez");
    await userEvent.type(screen.getByLabelText("Número de documento"), "098765432");
    await userEvent.type(screen.getByLabelText("Teléfono"), "61234567");
    await userEvent.click(screen.getByRole("button", { name: "Crear cliente" }));
};

describe("clientes", () => {
    it("aplica las máscaras y acepta un cliente sin correo", async () => {
        customersApi.createCustomer.mockResolvedValue(customer());
        renderApp("/customers");

        await fill();

        expect(await screen.findByText("Cliente creado")).toBeInTheDocument();
        expect(customersApi.createCustomer).toHaveBeenCalledWith({
            full_name: "Rosa Pérez",
            document_type: "dui",
            document_number: "09876543-2",
            phone: "6123-4567",
            email: null,
        });
    });

    it("muestra el documento repetido en su campo", async () => {
        customersApi.createCustomer.mockRejectedValue(
            httpError(422, { errors: { document_number: ["Ya hay un cliente con ese documento."] } }),
        );
        renderApp("/customers");

        await fill();

        expect(await screen.findByText("Ya hay un cliente con ese documento.")).toBeInTheDocument();
        expect(screen.getByLabelText("Número de documento")).toBeInvalid();
    });

    it("solo ofrece borrar a quien no tiene lotes", async () => {
        customersApi.deleteCustomer.mockResolvedValue();
        renderApp("/customers");

        await userEvent.click(await screen.findByRole("button", { name: "Acciones de José Díaz" }));
        expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Editar"]);
        await userEvent.keyboard("{Escape}");

        await userEvent.click(screen.getByRole("button", { name: "Acciones de María López" }));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Borrar" }));
        await userEvent.click(await screen.findByRole("button", { name: "Borrar" }));

        expect(await screen.findByText("Cliente borrado")).toBeInTheDocument();
        expect(customersApi.deleteCustomer).toHaveBeenCalledWith(1);
    });
});
