import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import Badge from "@/components/ui/Badge";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Combobox from "@/components/ui/Combobox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Dropdown from "@/components/ui/Dropdown";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import Table from "@/components/ui/Table";
import { setDesktop } from "@/test/setup";

describe("Button", () => {
    it("no responde mientras carga", async () => {
        const onClick = vi.fn();
        render(
            <Button loading onClick={onClick}>
                Guardar
            </Button>,
        );

        await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

        expect(onClick).not.toHaveBeenCalled();
        expect(screen.getByRole("button")).toBeDisabled();
    });
});

describe("FormField", () => {
    it("une la etiqueta y el error con el control", () => {
        render(
            <FormField label="Usuario" hint="Sin espacios" error="Ese usuario ya existe.">
                <Input />
            </FormField>,
        );

        const input = screen.getByLabelText("Usuario");
        expect(input).toBeInvalid();
        expect(input).toHaveAccessibleDescription("Ese usuario ya existe.");
        expect(screen.queryByText("Sin espacios")).not.toBeInTheDocument();
    });
});

describe("Select", () => {
    it("muestra la opción elegida y avisa del cambio", async () => {
        const onChange = vi.fn();
        render(
            <FormField label="Rol">
                <Select
                    value="a"
                    onChange={onChange}
                    options={[
                        { value: "a", label: "Administrador" },
                        { value: "b", label: "Cobrador" },
                    ]}
                />
            </FormField>,
        );

        await userEvent.click(screen.getByRole("button", { name: /Rol/ }));
        await userEvent.click(await screen.findByRole("option", { name: "Cobrador" }));

        expect(onChange).toHaveBeenCalledWith("b");
    });
});

describe("Combobox", () => {
    function Example({ onChange }) {
        const [query, setQuery] = useState("");
        const options = [
            { value: 1, label: "A-01" },
            { value: 2, label: "B-02" },
        ].filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));

        return (
            <Combobox
                aria-label="Buscar lote"
                value={null}
                onChange={onChange}
                query={query}
                onQueryChange={setQuery}
                options={options}
            />
        );
    }

    it("filtra mientras se escribe y entrega la opción elegida", async () => {
        const onChange = vi.fn();
        render(<Example onChange={onChange} />);

        await userEvent.type(screen.getByRole("combobox"), "b-");
        expect(screen.queryByRole("option", { name: "A-01" })).not.toBeInTheDocument();
        await userEvent.click(await screen.findByRole("option", { name: "B-02" }));

        expect(onChange).toHaveBeenCalledWith({ value: 2, label: "B-02" });
    });

    it("avisa cuando no hay resultados", async () => {
        render(<Example onChange={() => {}} />);

        await userEvent.type(screen.getByRole("combobox"), "zzz");

        expect(await screen.findByText("Sin resultados")).toBeInTheDocument();
    });
});

describe("Dropdown", () => {
    it("abre el menú y ejecuta la acción", async () => {
        const onClick = vi.fn();
        render(<Dropdown label="Acciones" items={[{ label: "Editar", onClick }]} />);

        await userEvent.click(screen.getByRole("button", { name: "Acciones" }));
        await userEvent.click(await screen.findByRole("menuitem", { name: "Editar" }));

        expect(onClick).toHaveBeenCalledOnce();
    });
});

describe("Modal", () => {
    it("se cierra con Escape", async () => {
        const onClose = vi.fn();
        render(
            <Modal open onClose={onClose} title="Título">
                <button type="button">Dentro</button>
            </Modal>,
        );

        expect(await screen.findByRole("dialog", { name: "Título" })).toBeInTheDocument();
        await userEvent.keyboard("{Escape}");

        expect(onClose).toHaveBeenCalled();
    });

    it("no se cierra con Escape si no es descartable", async () => {
        const onClose = vi.fn();
        render(
            <Modal open onClose={onClose} title="Título" dismissible={false}>
                <button type="button">Dentro</button>
            </Modal>,
        );

        await screen.findByRole("dialog");
        await userEvent.keyboard("{Escape}");

        expect(onClose).not.toHaveBeenCalled();
    });
});

describe("ConfirmDialog", () => {
    it("confirma o cancela", async () => {
        const onConfirm = vi.fn();
        const onClose = vi.fn();
        render(
            <ConfirmDialog
                open
                onClose={onClose}
                onConfirm={onConfirm}
                title="Desactivar"
                description="Perderá el acceso."
                confirmLabel="Sí, desactivar"
            />,
        );

        await userEvent.click(await screen.findByRole("button", { name: "Sí, desactivar" }));
        expect(onConfirm).toHaveBeenCalledOnce();

        await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(onClose).toHaveBeenCalledOnce();
    });
});

describe("BottomSheet", () => {
    it("se cierra con su botón", async () => {
        const onClose = vi.fn();
        render(
            <BottomSheet open onClose={onClose} title="Más">
                <p>Contenido</p>
            </BottomSheet>,
        );

        await userEvent.click(await screen.findByRole("button", { name: "Cerrar" }));

        expect(onClose).toHaveBeenCalled();
    });
});

describe("Table", () => {
    const props = {
        caption: "Usuarios",
        columns: [
            { key: "name", header: "Nombre", primary: true },
            { key: "role", header: "Rol", render: (row) => row.role.toUpperCase() },
        ],
        rows: [{ id: 1, name: "Ana", role: "admin" }],
        actions: (row) => <button type="button">Editar {row.name}</button>,
    };

    it("es una tabla en computadora", () => {
        render(<Table {...props} />);

        const table = screen.getByRole("table", { name: "Usuarios" });
        expect(within(table).getByRole("cell", { name: "ADMIN" })).toBeInTheDocument();
        expect(within(table).getByRole("button", { name: "Editar Ana" })).toBeInTheDocument();
    });

    it("es una lista de tarjetas en celular", () => {
        setDesktop(false);
        render(<Table {...props} />);

        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(within(screen.getByRole("list", { name: "Usuarios" })).getByText("ADMIN")).toBeInTheDocument();
    });
});

describe("Pagination", () => {
    it("cambia de página y respeta los límites", async () => {
        const onPageChange = vi.fn();
        render(<Pagination meta={{ current_page: 1, last_page: 3 }} onPageChange={onPageChange} />);

        expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
        await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));

        expect(onPageChange).toHaveBeenCalledWith(2);
    });

    it("no aparece con una sola página", () => {
        const { container } = render(<Pagination meta={{ current_page: 1, last_page: 1 }} />);

        expect(container).toBeEmptyDOMElement();
    });
});

describe("Badge y Card", () => {
    it("muestran su contenido", () => {
        render(
            <Card title="Cuenta" description="Detalle">
                <Badge tone="success">Activa</Badge>
            </Card>,
        );

        expect(screen.getByRole("heading", { name: "Cuenta" })).toBeInTheDocument();
        expect(screen.getByText("Activa")).toBeInTheDocument();
    });
});
