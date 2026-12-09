import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import * as authApi from "@/modules/auth/api";
import { httpError, makeCollector, makeUser, renderApp } from "@/test/render";

vi.mock("@/modules/auth/api");

async function fillLogin() {
    await userEvent.type(await screen.findByLabelText("Usuario"), "ana");
    await userEvent.type(screen.getByLabelText("Contraseña"), "secreta-123");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("inicio de sesión", () => {
    it("lleva al cobrador a buscar lote", async () => {
        authApi.getCurrentUser.mockResolvedValue(null);
        authApi.login.mockImplementation(async () => {
            authApi.getCurrentUser.mockResolvedValue(makeCollector());
            return false;
        });
        renderApp("/login");
        await fillLogin();

        expect(await screen.findByRole("heading", { name: "Buscar lote" })).toBeInTheDocument();
        expect(authApi.login).toHaveBeenCalledWith({ username: "ana", password: "secreta-123" });
    });

    it("no devuelve a un rol a una pantalla que no puede ver", async () => {
        authApi.getCurrentUser.mockResolvedValue(null);
        authApi.login.mockImplementation(async () => {
            authApi.getCurrentUser.mockResolvedValue(makeCollector());
            return false;
        });
        renderApp("/users");
        await fillLogin();

        expect(await screen.findByRole("heading", { name: "Buscar lote" })).toBeInTheDocument();
    });

    it("muestra el error en el campo", async () => {
        authApi.getCurrentUser.mockResolvedValue(null);
        authApi.login.mockRejectedValue(
            httpError(422, { errors: { username: ["El usuario o la contraseña no son correctos."] } }),
        );
        renderApp("/login");
        await fillLogin();

        expect(await screen.findByRole("alert")).toHaveTextContent("El usuario o la contraseña no son correctos.");
    });

    it("pide el segundo paso", async () => {
        authApi.getCurrentUser.mockResolvedValue(null);
        authApi.login.mockResolvedValue(true);
        authApi.submitTwoFactorChallenge.mockImplementation(async () => {
            authApi.getCurrentUser.mockResolvedValue(makeUser());
        });
        renderApp("/login");
        await fillLogin();

        await userEvent.type(await screen.findByLabelText("Código de 6 dígitos"), "123 456");
        await userEvent.click(screen.getByRole("button", { name: "Verificar" }));

        expect(await screen.findByRole("heading", { name: "Panel" }, { timeout: 5000 })).toBeInTheDocument();
        expect(authApi.submitTwoFactorChallenge).toHaveBeenCalledWith({ code: "123456" });
    });
});

describe("configuración obligatoria de dos pasos", () => {
    it("muestra los códigos de recuperación antes de dejar entrar", async () => {
        authApi.getCurrentUser.mockResolvedValue(makeUser({ two_factor_enabled: false }));
        authApi.confirmPassword.mockResolvedValue();
        authApi.startTwoFactorSetup.mockResolvedValue({ qrSvg: "<svg></svg>", secretKey: "CLAVE" });
        authApi.confirmTwoFactorSetup.mockImplementation(async () => {
            authApi.getCurrentUser.mockResolvedValue(makeUser());
        });
        authApi.getRecoveryCodes.mockResolvedValue(["codigo-uno", "codigo-dos"]);
        renderApp("/");

        await userEvent.type(await screen.findByLabelText("Confirme su contraseña"), "secreta-123");
        await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
        expect(await screen.findByText("CLAVE")).toBeInTheDocument();

        await userEvent.type(screen.getByLabelText("Código de 6 dígitos"), "123456");
        await userEvent.click(screen.getByRole("button", { name: "Activar" }));
        expect(await screen.findByText("codigo-uno")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Ya los guardé" }));
        expect(await screen.findByRole("heading", { name: "Panel" }, { timeout: 5000 })).toBeInTheDocument();
    });
});
