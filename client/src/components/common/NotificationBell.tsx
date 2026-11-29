import { Button } from "@/components/ui/Button";
import { NativeBottomSheet } from "@/components/ui/NativeBottomSheet";
import { useMobileViewport } from "@/hooks/useMobileViewport";
import { tr, useUiLocale } from "@/i18n";
import { useUiStore } from "@/stores/ui.store";
import { useState, useRef, useEffect } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useNotifications } from "@/hooks/notification/useNotifications";
import { useMarkAllNotificationsRead } from "@/hooks/notification/useMarkAllNotificationsRead";
import { useMarkNotificationRead } from "@/hooks/notification/useMarkNotificationRead";
import { formatDateTime } from "@/lib/utils";

export const NotificationBell = ({ navigationItemClassName }: { navigationItemClassName?: string }) => {
  useUiLocale();
  const isMobile = useMobileViewport("(max-width: 1023px)");
  const panelRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { data: notifications = [] } = useNotifications();
  const markAllRead = useMarkAllNotificationsRead();
  const markRead = useMarkNotificationRead();

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const unreadLabel = tr("Notifications (") + unreadCount + ")";

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node) && !panelRef.current?.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen && !isMobile) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, isMobile]);

  const panel = (
          <div ref={panelRef} data-nexa-popup-surface="" className={isMobile ? "flex min-h-0 flex-col" : "absolute end-0 z-50 mt-2 flex max-h-[min(520px,calc(100dvh-5rem))] w-80 flex-col overflow-hidden rounded-2xl bg-[var(--nexa-popup-fill)] p-4 text-foreground"}>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--nexa-divider)] shrink-0">
              <h4 className="text-xs font-bold text-foreground">{tr("Notifications (")}{unreadCount})
              </h4>
              {unreadCount > 0 && (
                <Button
                  variant="ghost" size="sm"
                  onClick={() => markAllRead.mutate()}
                  className="text-[11px] text-primary hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />{tr("Mark all read")}</Button>
              )}
            </div>

            <div className="flex-1 max-h-[min(380px,calc(100dvh-10rem))] overflow-y-auto divide-y divide-[var(--nexa-divider)] mt-2 pe-1">
              {notifications.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">{tr("No notifications")}</p>
              ) : (
                notifications.map((n) => (
                  <Button
                    type="button"
                    variant="ghost"
                    key={n.id}
                    onClick={() => {
                      if (!n.read_at) markRead.mutate(n.id);
                      if (typeof n.payload?.card_id === "string") {
                        useUiStore.getState().openCardModal(n.payload.card_id);
                        setIsOpen(false);
                      }
                    }}
                    className={`h-auto min-h-11 w-full flex-col items-start gap-0 whitespace-normal px-2 py-2 text-start text-xs ${
                      !n.read_at
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <p className="break-words line-clamp-2">
                      {typeof n.payload?.message === "string"
                        ? n.payload.message
                        : n.type_}
                    </p>
                    <span className="text-[10px] text-muted-foreground block mt-0.5">
                      {formatDateTime(n.created_at)}
                    </span>
                  </Button>
                ))
              )}
            </div>
          </div>
  );

  return (
    <div className="relative" ref={containerRef}>
      <Button
        type="button"
        variant="ghost"
        aria-label={navigationItemClassName ? `${tr("Inbox")} · ${unreadLabel}` : unreadLabel}
        aria-expanded={isOpen}
        aria-haspopup={isMobile ? "dialog" : undefined}
        onClick={() => setIsOpen(open => !open)}
        className={navigationItemClassName || "relative nexa-header-icon nexa-tonal-action text-muted-foreground"}
      >
        <span className="relative">
          <Bell className={navigationItemClassName ? "size-[19px]" : "size-4"} aria-hidden="true" />
          {unreadCount > 0 && <span className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-danger" />}
        </span>
        {navigationItemClassName && tr("Inbox")}
      </Button>

      {isOpen && (isMobile ? <NativeBottomSheet open onClose={() => setIsOpen(false)} title={unreadLabel}>{panel}</NativeBottomSheet> : panel)}

    </div>
  );
};
