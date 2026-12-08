import { controlStyles } from "@/components/ui/controlStyles";
import { cn } from "@/lib/cn";

export default function Input({ invalid = false, className, type = "text", ...props }) {
    return (
        <input
            type={type}
            aria-invalid={invalid || undefined}
            className={cn(controlStyles(invalid), className)}
            {...props}
        />
    );
}
