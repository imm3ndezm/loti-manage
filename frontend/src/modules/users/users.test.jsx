import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import * as subdivisionsApi from "@/modules/subdivisions/api";
import * as usersApi from "@/modules/users/api";
import { httpError, makeCollector, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");
vi.mock("@/modules/subdivisions/api", async (original) => ({
    subdivisionKeys: (await original()).subdivisionKeys,
    getSubdivisions: vi.fn(),
}));
vi.mock("@/modules/users/api", async (original) => {
    const actual = await original();

    return {
        userKeys: actual.userKeys,
        getUsers: vi.fn(),
        createUser: vi.fn(),
        updateUser: vi.fn(),
        resetPassword: vi.fn(),
        resetTwoFactor: vi.fn(),
    };
});

beforeEach(() => {
    authApi.getCurrentUser.mockResolvedValue(makeUser());
    subdivisionsApi.getSubdivisions.mockResolvedValue([
        { id: 5, name: "Los Pinos", code: "LP", is_active: true },
        { id: 6, name: "Cerrada", code: "CE", is_active: false },
    ]);
    usersApi.getUsers.mockResolvedValue({
        data: [makeUser(), makeCollector()],
        meta: { current_page: 1, last_page: 1 },
    });
});

const openActions = async (name) =>
    userEvent.click(await screen.findByRole("button", { name: `Acciones de ${name}` }));

describe("usuarios", () => {
    it("crea un usuario y muestra su contraseña temporal", async () => {
        usersApi.createUser.mockResolvedValue({
            data: makeCollector({ username: "nuevo" }),
            temporary_password: "Temporal2345",
        });
        renderApp("/users");

        await userEvent.click(await screen.findByRole("button", { name: "Nuevo usuario" }));
        await userEvent.type(await screen.findByLabelText("Nombre completo"), "Nuevo Cobrador");
        await userEvent.type(screen.getByLabelText("Usuario"), "nuevo");
        await userEvent.click(await screen.findByRole("checkbox", { name: "Los Pinos (LP)" }));
        expect(screen.queryByRole("checkbox", { name: "Cerrada (CE)" })).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Crear usuario" }));

        expect(await screen.findByTestId("temporary-password")).toHaveTextContent("Temporal2345");
        expect(usersApi.createUser).toHaveBeenCalledWith({
            name: "Nuevo Cobrador",
            username: "nuevo",
            email: null,
            role: "collector",
            subdivision_ids: [5],
        });
    });

    it("muestra los errores de validación en su campo", async () => {
        usersApi.createUser.mockRejectedValue(
            httpError(422, { errors: { username: ["Ese nombre de usuario ya existe. Elija otro."] } }),
        );
        renderApp("/users");

        await userEvent.click(await screen.findByRole("button", { name: "Nuevo usuario" }));
        await userEvent.type(await screen.findByLabelText("Nombre completo"), "Otro");
        await userEvent.type(screen.getByLabelText("Usuario"), "ana");
        await userEvent.click(screen.getByRole("button", { name: "Crear usuario" }));

        expect(await screen.findByText("Ese nombre de usuario ya existe. Elija otro.")).toBeInTheDocument();
        expect(screen.getByLabelText("Usuario")).toBeInvalid();
    });

    it("pide confirmación antes de desactivar", async () => {
        usersApi.updateUser.mockResolvedValue(makeCollector({ is_active: false }));
        renderApp("/users");

        await openActions("Carlos Cobrador");
        await userEvent.click(await screen.findByRole("menuitem", { name: "Desactivar" }));
        expect(usersApi.updateUser).not.toHaveBeenCalled();
        await userEvent.click(await screen.findByRole("button", { name: "Desactivar" }));

        expect(await screen.findByText("Usuario desactivado")).toBeInTheDocument();
        expect(usersApi.updateUser).toHaveBeenCalledWith({ id: 2, is_active: false });
    });

    it("en la cuenta propia solo permite editar", async () => {
        renderApp("/users");

        await openActions("Ana Admin");

        expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Editar"]);
    });
});
