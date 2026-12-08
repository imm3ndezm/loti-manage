import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Contact, Pencil, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Dropdown from "@/components/ui/Dropdown";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import QueryStatus from "@/components/ui/QueryStatus";
import Table from "@/components/ui/Table";
import TextLink from "@/components/ui/TextLink";
import useDebounce from "@/hooks/useDebounce";
import { toast } from "@/lib/toast";
import { customerKeys, deleteCustomer, getCustomers } from "@/modules/customers/api";
import CustomerForm from "@/modules/customers/components/CustomerForm";
import { DOCUMENT_LABELS } from "@/modules/customers/constants";

function LotLinks({ lots }) {
    if (lots.length === 0) return "Ninguno";

    return (
        <span className="inline-flex flex-wrap gap-x-3 gap-y-1">
            {lots.map(({ id, code }) => (
                <TextLink key={id} to={`/lots/${id}`}>
                    {code}
                </TextLink>
            ))}
        </span>
    );
}

const COLUMNS = [
    {
        key: "full_name",
        header: "Nombre",
        primary: true,
        render: (customer) => <span className="font-medium">{customer.full_name}</span>,
    },
    {
        key: "document_number",
        header: "Documento",
        render: (customer) => (
            <span className="tabular-nums">
                {DOCUMENT_LABELS[customer.document_type]} {customer.document_number}
            </span>
        ),
    },
    { key: "phone", header: "Teléfono", render: (customer) => <span className="tabular-nums">{customer.phone}</span> },
    { key: "owned_lots", header: "Propietario de", render: (customer) => <LotLinks lots={customer.owned_lots} /> },
    { key: "paid_lots", header: "Paga por", render: (customer) => <LotLinks lots={customer.paid_lots} /> },
];

export default function CustomersIndex() {
    const queryClient = useQueryClient();
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [form, setForm] = useState(null); // { customer } para editar, {} para crear
    const [deleting, setDeleting] = useState(null);

    const filters = { search: useDebounce(search.trim()), page };
    const query = useQuery({
        queryKey: customerKeys.list(filters),
        queryFn: () => getCustomers(filters),
        placeholderData: keepPreviousData,
    });
    const { data } = query;

    const remove = useMutation({
        mutationFn: () => deleteCustomer(deleting.id),
        meta: { toastValidation: true },
        onSuccess: () => {
            // Si era el único de la última página, esa página ya no existe.
            if (data.data.length === 1 && page > 1) setPage(page - 1);
            queryClient.invalidateQueries({ queryKey: customerKeys.all });
            toast.success("Cliente borrado");
        },
        onSettled: () => setDeleting(null),
    });

    const actionsFor = (customer) => (
        <Dropdown
            label={`Acciones de ${customer.full_name}`}
            items={[
                { label: "Editar", icon: Pencil, onClick: () => setForm({ customer }) },
                // Con lotes no se puede borrar.
                ...(customer.owned_lots.length + customer.paid_lots.length === 0
                    ? [{ label: "Borrar", icon: Trash2, onClick: () => setDeleting(customer), danger: true }]
                    : []),
            ]}
        />
    );

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-2 lg:flex-row">
                <Input
                    type="search"
                    aria-label="Buscar por nombre, documento o teléfono"
                    placeholder="Nombre, documento o teléfono"
                    value={search}
                    onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(1);
                    }}
                    className="lg:max-w-sm"
                />
                <Button icon={UserPlus} onClick={() => setForm({})} className="lg:ml-auto">
                    Nuevo cliente
                </Button>
            </div>

            <QueryStatus
                query={query}
                loadingLabel="Cargando clientes"
                errorMessage="No se pudieron cargar los clientes."
            />

            {data?.data.length === 0 && (
                <EmptyState
                    icon={Contact}
                    message={filters.search ? "Ningún cliente coincide con la búsqueda." : "Todavía no hay clientes."}
                />
            )}

            {data?.data.length > 0 && (
                <>
                    <Table caption="Clientes" columns={COLUMNS} rows={data.data} actions={actionsFor} />
                    <Pagination meta={data.meta} onPageChange={setPage} />
                </>
            )}

            <Modal
                open={form !== null}
                onClose={() => setForm(null)}
                title={form?.customer ? "Editar cliente" : "Nuevo cliente"}
            >
                <CustomerForm
                    customer={form?.customer}
                    onCancel={() => setForm(null)}
                    onSaved={() => {
                        toast.success(form.customer ? "Cambios guardados" : "Cliente creado");
                        setForm(null);
                    }}
                />
            </Modal>

            <ConfirmDialog
                open={deleting !== null}
                onClose={() => setDeleting(null)}
                onConfirm={() => remove.mutate()}
                loading={remove.isPending}
                title="Borrar cliente"
                description={`Se borrará a ${deleting?.full_name}. Esta acción no se puede deshacer.`}
                confirmLabel="Borrar"
                variant="danger"
            />
        </div>
    );
}
