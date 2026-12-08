import { Copy } from "lucide-react";
import Button from "@/components/ui/Button";
import ModalActions from "@/components/ui/ModalActions";
import useCopy from "@/hooks/useCopy";

export default function TemporaryPassword({ username, password, onClose }) {
    const copy = useCopy();

    return (
        <div className="space-y-4">
            <p className="text-base text-cool-steel-700 lg:text-sm">
                Entregue esta contraseña a <strong className="font-semibold">{username}</strong>. Solo se muestra esta
                vez, y deberá cambiarla al entrar.
            </p>
            <p
                data-testid="temporary-password"
                className="rounded-sm border border-cool-steel-200 bg-cool-steel-50 p-3 text-center font-mono text-lg break-all select-all"
            >
                {password}
            </p>
            <ModalActions>
                <Button variant="secondary" icon={Copy} onClick={() => copy(password, "Contraseña copiada")}>
                    Copiar
                </Button>
                <Button onClick={onClose}>Listo</Button>
            </ModalActions>
        </div>
    );
}
