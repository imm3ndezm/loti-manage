/** Datos de una ficha. items: [[etiqueta, valor]] */
export default function DetailList({ items }) {
    return (
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {items.map(([label, value]) => (
                <div key={label} className="min-w-0">
                    <dt className="text-sm text-cool-steel-600 lg:text-xs">{label}</dt>
                    <dd className="text-base break-words lg:text-sm">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
