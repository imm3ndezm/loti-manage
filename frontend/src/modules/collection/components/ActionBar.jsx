/** Botones de la pantalla: en celular, fijos abajo, encima de la barra inferior. */
export default function ActionBar({ children }) {
    return (
        <>
            {/* Reserva el espacio que ocupan los botones fijos. */}
            <div className="h-16 lg:hidden" aria-hidden="true" />
            <div className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-20 flex gap-2 border-t border-cool-steel-200 bg-white px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:p-0">
                {children}
            </div>
        </>
    );
}
