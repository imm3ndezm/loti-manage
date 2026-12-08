import { cn } from "@/lib/cn";

export default function Card({ as: Tag = "div", title, description, className, children }) {
    return (
        <Tag className={cn("rounded-md border border-cool-steel-200 bg-white p-4", className)}>
            {title && <h2 className="text-lg font-semibold lg:text-base">{title}</h2>}
            {description && <p className="mt-1 text-sm text-cool-steel-600">{description}</p>}
            {(title || description) && children ? <div className="mt-4">{children}</div> : children}
        </Tag>
    );
}
