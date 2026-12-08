import { Copy } from "lucide-react";
import Button from "@/components/ui/Button";
import useCopy from "@/hooks/useCopy";

export default function RecoveryCodes({ codes, onDone }) {
    const copy = useCopy();

    return (
        <div className="space-y-4">
            <p className="text-base text-cool-steel-700 lg:text-sm">
                Guarde estos códigos en un lugar seguro. Si pierde su teléfono, cada uno le permite entrar una sola vez.
            </p>
            <ul
                aria-label="Códigos de recuperación"
                className="grid gap-1 rounded-sm border border-cool-steel-200 bg-cool-steel-50 p-3 font-mono text-sm break-all"
            >
                {codes.map((code) => (
                    <li key={code}>{code}</li>
                ))}
            </ul>
            <div className="flex flex-col gap-2">
                <Button
                    variant="secondary"
                    icon={Copy}
                    onClick={() => copy(codes.join("\n"), "Códigos copiados")}
                >
                    Copiar códigos
                </Button>
                <Button onClick={onDone}>Ya los guardé</Button>
            </div>
        </div>
    );
}
