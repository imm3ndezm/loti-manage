import Button from "@/components/ui/Button";
import useOnline from "@/hooks/useOnline";
import ActionBar from "@/modules/collection/components/ActionBar";
import ReadingForm from "@/modules/collection/components/ReadingForm";

/** Paso 2: lectura del mes, o su corrección si ya se guardó. */
export default function ReadingStep({ visit, onSaved, onRejected, onBack }) {
    const isOnline = useOnline();
    const reading = visit.reading?.status === "read" ? visit.reading : undefined;

    return (
        <ReadingForm
            lotId={visit.lot.id}
            reading={reading}
            previous={visit.base.previous}
            carried={visit.base.carried}
            onSaved={onSaved}
            onRejected={onRejected}
            actions={({ isPending, isEmpty }) => (
                <ActionBar>
                    <Button variant="secondary" size="lg" onClick={onBack} disabled={isPending}>
                        Volver
                    </Button>
                    <Button
                        type="submit"
                        size="lg"
                        className="flex-1 lg:flex-none"
                        loading={isPending}
                        disabled={!isOnline || isEmpty}
                    >
                        {reading ? "Guardar corrección" : "Guardar lectura"}
                    </Button>
                </ActionBar>
            )}
        />
    );
}
