import { controlStyles } from "@/components/ui/controlStyles";
import { cn } from "@/lib/cn";

export default function Textarea({ invalid = false, rows = 4, className, ...props }) {
    return (
        <textarea
            rows={rows}
            aria-invalid={invalid || undefined}
            className={cn(controlStyles(invalid), "h-auto py-2 lg:h-auto", className)}
            {...props}
        />
    );
}
