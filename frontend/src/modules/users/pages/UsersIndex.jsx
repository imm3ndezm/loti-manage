import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    CircleCheck,
    CircleOff,
    CloudOff,
    KeyRound,
    Pencil,
    ShieldAlert,
    ShieldCheck,
    ShieldOff,
    UserCheck,
    UserPlus,
    Users,
    UserX,
} from "lucide-react";
import { useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Dropdown from "@/components/ui/Dropdown";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import Select from "@/components/ui/Select";
import Skeleton from "@/components/ui/Skeleton";
import Table from "@/components/ui/Table";
import { ROLE_LABELS, ROLES } from "@/constants/roles";
import useAuth from "@/hooks/useAuth";
import useDebounce from "@/hooks/useDebounce";
import { formatDateTime } from "@/lib/format";
import { toast } from "@/lib/toast";
import { getUsers, resetPassword, resetTwoFactor, updateUser, userKeys } from "@/modules/users/api";
import TemporaryPassword from "@/modules/users/components/TemporaryPassword";
import UserForm from "@/modules/users/components/UserForm";

const ROLE_FILTERS = [
    { value: "", label: "Todos los roles" },
    ...Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
];

const STATUS_FILTERS = [
    { value: "", label: "Todos los estados" },
    { value: "active", label: "Activos" },
    { value: "inactive", label: "Inactivos" },
];

function TwoFactorBadge({ user }) {
    if (user.two_factor_enabled) {
        return (
            <Badge tone="success" icon={ShieldCheck}>
                Activos
            </Badge>
        );
    }

    return user.two_factor_required ? (
        <Badge tone="warning" icon={ShieldAlert}>
            Sin configurar
        </Badge>
    ) : (
        <Badge icon={ShieldOff}>Opcional</Badge>
    );
}

const COLUMNS = [
    {
        key: "name",
        header: "Nombre",
        primary: true,
        render: (user) => (
            <div>
                <p className="font-medium">{user.name}</p>
                <p className="text-xs font-normal text-cool-steel-600">{user.username}</p>
            </div>
        ),
    },
    {
        key: "role",
        header: "Rol",
        render: (user) => (
            <div>
                <p>{ROLE_LABELS[user.role]}</p>
                {user.role === ROLES.COLLECTOR && (
                    <p className="text-xs text-cool-steel-600">
                        {user.subdivisions?.map(({ code }) => code).join(", ") || "Sin lotificaciones"}
                    </p>
                )}
            </div>
        ),
    },
    {
        key: "is_active",
        header: "Estado",
        render: (user) =>
            user.is_active ? (
                <Badge tone="success" icon={CircleCheck}>
                    Activo
                </Badge>
            ) : (
                <Badge icon={CircleOff}>Inactivo</Badge>
            ),
    },
    { key: "two_factor", header: "Dos pasos", render: (user) => <TwoFactorBadge user={user} /> },
    {
        key: "last_login_at",
        header: "Último ingreso",
        render: (user) => formatDateTime(user.last_login_at) || "Nunca",
    },
];

// Acciones que piden confirmación antes de ejecutarse.
const CONFIRMATIONS = {
    deactivate: {
        title: "Desactivar usuario",
        description: (name) => `${name} perderá el acceso y se cerrarán sus sesiones abiertas.`,
        confirmLabel: "Desactivar",
        variant: "danger",
        run: (user) => updateUser({ id: user.id, is_active: false }),
        success: "Usuario desactivado",
    },
    activate: {
        title: "Activar usuario",
        description: (name) => `${name} podrá iniciar sesión de nuevo con su contraseña anterior.`,
        confirmLabel: "Activar",
        run: (user) => updateUser({ id: user.id, is_active: true }),
        success: "Usuario activado",
    },
    password: {
        title: "Restablecer contraseña",
        description: (name) =>
            `Se creará una contraseña temporal para ${name}. La anterior dejará de funcionar y se cerrarán sus sesiones.`,
        confirmLabel: "Restablecer",
        run: (user) => resetPassword(user.id),
        success: "Contraseña restablecida",
    },
    twoFactor: {
        title: "Reiniciar dos pasos",
        description: (name) =>
            `Se quitará el teléfono registrado de ${name} y se cerrarán sus sesiones. Úselo cuando lo haya perdido o cambiado.`,
        confirmLabel: "Reiniciar",
        variant: "danger",
        run: (user) => resetTwoFactor(user.id),
        success: "Dos pasos reiniciados",
    },
};

export default function UsersIndex() {
    const { user: me } = useAuth();
    const queryClient = useQueryClient();
    const [search, setSearch] = useState("");
    const [role, setRole] = useState("");
    const [status, setStatus] = useState("");
    const [page, setPage] = useState(1);
    const [form, setForm] = useState(null); // { user } para editar, {} para crear
    const [confirming, setConfirming] = useState(null); // { type, user }
    const [credentials, setCredentials] = useState(null); // { username, password }

    const filters = { search: useDebounce(search.trim()), role, status, page };
    const { data, isPending, isError, refetch } = useQuery({
        queryKey: userKeys.list(filters),
        queryFn: () => getUsers(filters),
        placeholderData: keepPreviousData,
    });

    const action = useMutation({
        mutationFn: ({ type, user }) => CONFIRMATIONS[type].run(user),
        meta: { toastValidation: true },
        onSuccess: (result, { type, user }) => {
            queryClient.invalidateQueries({ queryKey: userKeys.all });
            toast.success(CONFIRMATIONS[type].success);
            if (type === "password") setCredentials({ username: user.username, password: result });
        },
        onSettled: () => setConfirming(null),
    });

    const filterBy = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const onSaved = (result) => {
        setForm(null);
        if (result.temporary_password) {
            toast.success("Usuario creado");
            setCredentials({ username: result.data.username, password: result.temporary_password });
        } else {
            toast.success("Cambios guardados");
        }
    };

    const actionsFor = (user) => {
        const ask = (type) => () => setConfirming({ type, user });
        const items = [{ label: "Editar", icon: Pencil, onClick: () => setForm({ user }) }];

        // La cuenta propia se maneja desde el perfil.
        if (user.id !== me.id) {
            items.push({ label: "Restablecer contraseña", icon: KeyRound, onClick: ask("password") });
            if (user.two_factor_enabled) {
                items.push({ label: "Reiniciar dos pasos", icon: ShieldOff, onClick: ask("twoFactor") });
            }
            items.push(
                user.is_active
                    ? { label: "Desactivar", icon: UserX, onClick: ask("deactivate"), danger: true }
                    : { label: "Activar", icon: UserCheck, onClick: ask("activate") },
            );
        }

        return <Dropdown label={`Acciones de ${user.name}`} items={items} />;
    };

    const confirmation = confirming && CONFIRMATIONS[confirming.type];

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-2 lg:flex-row">
                <Input
                    type="search"
                    aria-label="Buscar por nombre o usuario"
                    placeholder="Buscar por nombre o usuario"
                    value={search}
                    onChange={(event) => filterBy(setSearch)(event.target.value)}
                    className="lg:max-w-xs"
                />
                <div className="grid grid-cols-2 gap-2 lg:w-96 lg:shrink-0">
                    <Select aria-label="Filtrar por rol" value={role} onChange={filterBy(setRole)} options={ROLE_FILTERS} />
                    <Select
                        aria-label="Filtrar por estado"
                        value={status}
                        onChange={filterBy(setStatus)}
                        options={STATUS_FILTERS}
                    />
                </div>
                <Button icon={UserPlus} onClick={() => setForm({})} className="lg:ml-auto">
                    Nuevo usuario
                </Button>
            </div>

            {isPending && (
                <div className="space-y-2" role="status" aria-label="Cargando usuarios">
                    {[1, 2, 3].map((row) => (
                        <Skeleton key={row} className="h-14" />
                    ))}
                </div>
            )}

            {isError && !data && (
                <EmptyState
                    icon={CloudOff}
                    message="No se pudieron cargar los usuarios."
                    action={<Button onClick={() => refetch()}>Reintentar</Button>}
                />
            )}

            {data?.data.length === 0 && <EmptyState icon={Users} message="Ningún usuario coincide con la búsqueda." />}

            {data?.data.length > 0 && (
                <>
                    <Table caption="Usuarios" columns={COLUMNS} rows={data.data} actions={actionsFor} />
                    <Pagination meta={data.meta} onPageChange={setPage} />
                </>
            )}

            <Modal
                open={form !== null}
                onClose={() => setForm(null)}
                title={form?.user ? "Editar usuario" : "Nuevo usuario"}
            >
                <UserForm
                    user={form?.user}
                    isSelf={form?.user?.id === me.id}
                    onSaved={onSaved}
                    onCancel={() => setForm(null)}
                />
            </Modal>

            <ConfirmDialog
                open={confirming !== null}
                onClose={() => setConfirming(null)}
                onConfirm={() => action.mutate(confirming)}
                loading={action.isPending}
                title={confirmation?.title}
                description={confirmation?.description(confirming.user.name)}
                confirmLabel={confirmation?.confirmLabel}
                variant={confirmation?.variant}
            />

            {/* No se cierra por accidente: la contraseña no se puede volver a ver. */}
            <Modal
                open={credentials !== null}
                onClose={() => setCredentials(null)}
                title="Contraseña temporal"
                dismissible={false}
            >
                <TemporaryPassword {...credentials} onClose={() => setCredentials(null)} />
            </Modal>
        </div>
    );
}
