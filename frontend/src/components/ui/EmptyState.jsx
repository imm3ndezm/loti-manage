export default function EmptyState({ icon: Icon, message, action }) {
    return (
        <div className="flex flex-col items-center gap-3 rounded-md border border-cool-steel-200 bg-white px-4 py-12 text-center">
            {Icon && <Icon size={32} className="text-cool-steel-400" aria-hidden="true" />}
            <p className="text-base text-cool-steel-700 lg:text-sm">{message}</p>
            {action}
        </div>
    );
}
