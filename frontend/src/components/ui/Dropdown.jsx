import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisVertical } from "lucide-react";
import { floatingOption, floatingPanel } from "@/components/ui/controlStyles";
import IconButton from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";

/** Menú de acciones. items: [{ label, icon, onClick, danger, disabled }] */
export default function Dropdown({ label, items }) {
    return (
        <Menu>
            <MenuButton as={IconButton} icon={EllipsisVertical} label={label} />
            <MenuItems
                transition
                anchor={{ to: "bottom end", gap: 4, padding: 8 }}
                className={cn(floatingPanel, "min-w-56")}
            >
                {items.map(({ label: text, icon: Icon, onClick, danger, disabled }) => (
                    <MenuItem key={text} disabled={disabled}>
                        <button
                            type="button"
                            onClick={onClick}
                            className={cn(floatingOption, "w-full text-left", danger && "text-red-700")}
                        >
                            {Icon && <Icon size={16} aria-hidden="true" />}
                            {text}
                        </button>
                    </MenuItem>
                ))}
            </MenuItems>
        </Menu>
    );
}
