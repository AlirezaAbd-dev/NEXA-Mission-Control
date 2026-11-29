import { tr, useUiLocale } from "@/i18n";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  Dropdown as NexaDropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem as NexaItem,
} from "./NexaDropdown";
export interface DropdownItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  danger?: boolean;
}
export interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
}
export function Dropdown({
  trigger,
  items,
  align = "right",
  className,
  triggerClassName,
  ariaLabel,
}: DropdownProps) {
  useUiLocale();
  return (
    <NexaDropdown>
      <DropdownTrigger
        showChevron={false}
        className={cn("border-0 p-1 shadow-none bg-transparent", triggerClassName)}
        aria-label={ariaLabel || tr("Open actions")}
      >
        {trigger}
      </DropdownTrigger>
      <DropdownContent
        align={align === "right" ? "end" : "start"}
        className={className}
      >
        {items.map((item) => (
          <NexaItem key={item.id} onClick={item.onClick} danger={item.danger}>
            <span className="flex items-center gap-2">
              {item.icon}
              {item.label}
            </span>
          </NexaItem>
        ))}
      </DropdownContent>
    </NexaDropdown>
  );
}
