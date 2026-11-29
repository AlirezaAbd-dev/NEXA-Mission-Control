// Adapted from frontend/src/components/mobile-ui/NativeBottomSheet.tsx.
// Reuses the workspace's Vaul drawer pattern and Mission Control's theme/Button.
import { useState, type ReactNode, type RefObject } from "react";
import { Drawer } from "vaul";
import { ChevronLeft, X } from "lucide-react";
import { Button } from "./Button";
import { DirectionalIcon } from "./DirectionalIcon";
import { tr, useUiLocale } from "@/i18n";
import { cn } from "@/lib/utils";
let nextLayer = 100;
export function NativeBottomSheet({ open, onClose, title, description, header, footer, children, contentClassName = "", initialFocusRef, fullscreen = false }: { open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; header?: ReactNode; footer?: ReactNode; children: ReactNode; contentClassName?: string; initialFocusRef?: RefObject<HTMLElement | null>; fullscreen?: boolean }) {
  useUiLocale();
  const [layer] = useState(() => nextLayer += 2);
  const [returnFocus] = useState(() => fullscreen && document.activeElement instanceof HTMLElement ? document.activeElement : null);
  return <Drawer.Root open={open} onOpenChange={value => { if (!value) onClose(); }} handleOnly={fullscreen} repositionInputs shouldScaleBackground={false}>
    <Drawer.Portal>
      <Drawer.Overlay data-popup-backdrop="" style={{ zIndex: layer }} className="fixed inset-0 bg-black/60 backdrop-blur-md" onClick={event => {
        event.stopPropagation();
        onClose();
      }} />
      <Drawer.Content onPointerDownOutside={event => event.preventDefault()} onEscapeKeyDown={event => {
        if (event.target instanceof Element && event.target.closest("[data-dismiss-on-escape]")) {
          event.preventDefault();
        }
      }} onCloseAutoFocus={event => {
        if (!returnFocus?.isConnected) return;
        event.preventDefault();
        returnFocus.focus({ preventScroll: true });
      }} onOpenAutoFocus={event => {
        if (!initialFocusRef?.current) return;
        event.preventDefault();
        initialFocusRef.current.focus({ preventScroll: true });
      }} style={{ zIndex: layer + 1 }} data-native-sheet data-nexa-sheet="" data-mobile-fullscreen={fullscreen ? "" : undefined}
        className={cn("fixed inset-x-0 bottom-0 flex flex-col bg-[var(--nexa-surface-l1)] text-foreground outline-none",
          fullscreen ? "h-dvh max-h-dvh pt-[var(--safe-top)] pb-[var(--safe-bottom)] ps-[var(--safe-start)] pe-[var(--safe-end)]" : "max-h-[92dvh] rounded-t-2xl border-t border-[var(--nexa-divider)]",
          header && !fullscreen && "h-[92dvh]")}
        aria-describedby={undefined}>
        {!fullscreen && <div className="mx-auto mt-3 mb-2 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/40" />}
        <div className={cn("flex shrink-0 items-center gap-3 border-b border-border px-4", fullscreen ? "min-h-12 gap-2 ps-2" : "justify-between pb-2")}>
          {fullscreen && <Button type="button" variant="ghost" size="sm" className="gap-1 ps-1.5" onClick={onClose}>
            <DirectionalIcon icon={ChevronLeft} size={21} aria-hidden="true" />{tr("Back")}
          </Button>}
          <div className="min-w-0"><Drawer.Title className={header && !fullscreen ? "sr-only" : "font-semibold text-base leading-relaxed"}>{title || tr("Task details")}</Drawer.Title>{description && <Drawer.Description className="text-sm text-muted-foreground mt-1">{description}</Drawer.Description>}</div>
          {!header && !fullscreen && <Button variant="ghost" size="icon" aria-label={tr("Close modal")} onClick={onClose}><X size={18} /></Button>}
        </div>
        {header && <div className="shrink-0">{header}</div>}
        <div data-vaul-no-drag className={cn("min-h-0 flex-1 overflow-y-auto overscroll-y-contain p-4", !footer && !fullscreen && "pb-[calc(var(--safe-bottom)+1rem)]", contentClassName)}>{children}</div>
        {footer && <div data-vaul-no-drag data-dialog-footer="" className={cn("shrink-0 border-t border-border bg-card px-4 pt-3", fullscreen ? "pb-3" : "pb-[calc(var(--safe-bottom)+.75rem)]")}>{footer}</div>}
      </Drawer.Content>
    </Drawer.Portal>
  </Drawer.Root>;
}
