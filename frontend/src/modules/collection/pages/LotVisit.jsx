import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudOff } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import QueryStatus from "@/components/ui/QueryStatus";
import TextLink from "@/components/ui/TextLink";
import { cn } from "@/lib/cn";
import { errorMessage, isValidationError } from "@/lib/errors";
import { fade } from "@/lib/motion";
import { toast } from "@/lib/toast";
import { collectionKeys, getVisit } from "@/modules/collection/api";
import CalculationStep from "@/modules/collection/components/CalculationStep";
import DetailsStep from "@/modules/collection/components/DetailsStep";
import PaymentStep from "@/modules/collection/components/PaymentStep";
import ReadingStep from "@/modules/collection/components/ReadingStep";
import ReceiptStep from "@/modules/collection/components/ReceiptStep";
import UnreadStep from "@/modules/collection/components/UnreadStep";
import { getCorrection, paymentKeys } from "@/modules/payments/api";

const STEPS = { details: "Datos", reading: "Lectura", calculation: "Cálculo", payment: "Cobro", receipt: "Recibo" };

function StepHeader({ code, step }) {
    const heading = useRef(null);
    const names = Object.keys(STEPS);
    // "No se pudo leer" es parte del paso de lectura.
    const current = names.indexOf(step === "unread" ? "reading" : step);

    // Al cambiar de paso, el lector de pantalla sigue desde aquí, salvo que el paso ya enfoque su campo.
    useEffect(() => {
        if (document.activeElement === document.body) heading.current.focus({ preventScroll: true });
    }, [step]);

    return (
        <div ref={heading} tabIndex={-1} className="space-y-2 outline-none">
            <div className="flex items-baseline justify-between gap-2">
                <h2 className="min-w-0 text-2xl font-semibold break-words tabular-nums">{code}</h2>
                <p className="shrink-0 text-base text-cool-steel-700">
                    {step === "unread" ? "No se pudo leer" : STEPS[step]}
                    <span className="sr-only">
                        , paso {current + 1} de {names.length}
                    </span>
                </p>
            </div>
            <div className="grid grid-cols-5 gap-1" aria-hidden="true">
                {names.map((name, index) => (
                    <span
                        key={name}
                        className={cn("h-1.5 rounded-sm", index <= current ? "bg-pale-sky-600" : "bg-cool-steel-200")}
                    />
                ))}
            </div>
        </div>
    );
}

function Visit({ lotId, correctionId }) {
    const queryClient = useQueryClient();
    const [step, setStep] = useState("details");
    const [months, setMonths] = useState(Infinity); // meses a pagar, desde el más antiguo
    const [payment, setPayment] = useState(null);

    const query = useQuery({
        queryKey: collectionKeys.visit(lotId),
        queryFn: () => getVisit(lotId),
        // La deuda debe ser la de ahora, pero sin cambiar mientras se escribe.
        staleTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const visit = query.data;
    // Pago correcto de una corrección aprobada que todavía no lo tiene.
    const correctionQuery = useQuery({
        queryKey: paymentKeys.correction(correctionId),
        queryFn: () => getCorrection(correctionId),
        enabled: Boolean(correctionId),
    });
    const correction =
        correctionQuery.data?.status === "approved" && !correctionQuery.data.replacement ? correctionQuery.data : null;
    const correctionError = !correctionId
        ? null
        : correctionQuery.isError
          ? "No se pudo cargar la corrección."
          : correctionQuery.data && !correction
            ? "Esta corrección ya no espera un pago."
            : null;

    // Con llaves: en los navegadores nuevos scrollTo devuelve una promesa y React no la acepta.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [step, payment]);

    if (payment) {
        return (
            <div className="mx-auto max-w-xl space-y-4">
                <StepHeader code={payment.lot.code} step="receipt" />
                <ReceiptStep payment={payment} />
            </div>
        );
    }

    if (correctionId && correctionQuery.isPending) {
        return <QueryStatus query={correctionQuery} loadingLabel="Cargando corrección" errorMessage="" />;
    }

    if (!visit) {
        return <QueryStatus query={query} loadingLabel="Cargando lote" errorMessage="No se pudo cargar el lote." />;
    }

    // Lo guardado sí quedó guardado, pero sin los montos nuevos no se debe cobrar.
    if (query.isRefetchError) {
        return (
            <EmptyState
                icon={CloudOff}
                message="No se pudieron actualizar los datos del lote."
                action={
                    <Button loading={query.isFetching} onClick={() => query.refetch()}>
                        Reintentar
                    </Button>
                }
            />
        );
    }

    const refresh = () => queryClient.invalidateQueries({ queryKey: collectionKeys.all });
    const openStep = (next) => {
        setMonths(Infinity);
        setStep(next);
    };
    const back = () => setStep("details");
    const onSaved = (message, next) => async () => {
        await refresh();
        toast.success(message);
        openStep(next);
    };

    // Si otra persona ya registró este mes, se muestra lo que hay en vez del formulario.
    const onRejected = async (error) => {
        if (!isValidationError(error)) return;

        await refresh();
        const { reading } = queryClient.getQueryData(collectionKeys.visit(lotId));

        if (reading?.id !== visit.reading?.id || reading?.status !== visit.reading?.status) {
            toast.error(errorMessage(error));
            back();
        }
    };

    const { charges } = visit;
    const selected = Math.min(months, charges.length);
    const needsDebt = step === "calculation" || step === "payment";
    const current = needsDebt && charges.length === 0 ? "details" : step;

    return (
        <div className="mx-auto max-w-xl space-y-4">
            {current === "details" && (
                <TextLink to="/collect" className="inline-flex min-h-12 items-center text-base lg:min-h-0">
                    Buscar otro lote
                </TextLink>
            )}
            <StepHeader code={visit.lot.code} step={current} />
            <motion.div key={current} initial={fade.initial} animate={fade.animate}>
                {current === "details" && <DetailsStep visit={visit} correction={correction} correctionError={correctionError} onStep={openStep} />}
                {current === "reading" && (
                    <ReadingStep
                        visit={visit}
                        onBack={back}
                        onSaved={onSaved("Lectura guardada", "calculation")}
                        onRejected={onRejected}
                    />
                )}
                {current === "unread" && (
                    <UnreadStep
                        visit={visit}
                        onBack={back}
                        onSaved={onSaved("Reporte guardado", "details")}
                        onRejected={onRejected}
                    />
                )}
                {current === "calculation" && (
                    <CalculationStep
                        visit={visit}
                        payDate={correction?.payment.paid_at ?? visit.today}
                        months={selected}
                        onMonthsChange={setMonths}
                        onNext={() => setStep("payment")}
                        onBack={back}
                    />
                )}
                {current === "payment" && (
                    <PaymentStep
                        visit={visit}
                        correction={correction}
                        charges={charges.slice(0, selected)}
                        onPaid={(paid) => {
                            setPayment(paid);
                            refresh();
                            queryClient.invalidateQueries({ queryKey: paymentKeys.all });
                        }}
                        onRejected={() => {
                            refresh();
                            queryClient.invalidateQueries({ queryKey: paymentKeys.all });
                        }}
                        onBack={() => setStep("calculation")}
                    />
                )}
            </motion.div>
        </div>
    );
}

/** Visita a un lote en una sola pantalla: datos, lectura, cálculo, cobro y recibo. */
export default function LotVisit() {
    const { lotId } = useParams();
    const [params] = useSearchParams();

    return <Visit key={lotId} lotId={lotId} correctionId={params.get("correction")} />;
}
