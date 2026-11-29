import { useDesktopNotifications } from "@/hooks/notification/useDesktopNotifications";
import { useRealtime } from "@/hooks/realtime/useRealtime";
import { KeyboardShortcuts } from "@/features/card/KeyboardShortcuts";
import { Outlet, Navigate, useMatch } from "react-router";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { CommandPalette } from "@/components/common/CommandPalette";
import { CardDetailModal } from "@/features/card/CardDetailModal";
import { ReleaseUpdateBanner } from "@/components/common/ReleaseUpdateBanner";
import { useAuthStore } from "@/stores/auth.store";
import { useUiStore } from "@/stores/ui.store";
import { useCurrentUser } from "@/hooks/auth/useCurrentUser";

export const AppLayout = () => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const onBoard = !!useMatch("/p/:projectId/board");
  useRealtime();
  useDesktopNotifications();
  useCurrentUser(); // Bootstrap current user profile

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div
      data-nexa-surface="app"
      className="fixed inset-0 h-dvh w-screen overflow-hidden bg-[var(--nexa-surface-l0)] ps-[var(--safe-start)] pe-[var(--safe-end)] text-foreground"
    >
      <div
        data-nexa-shell={sidebarCollapsed ? "collapsed" : "expanded"}
        className="relative flex h-full w-full flex-col overflow-hidden lg:flex-row"
      >
        <Sidebar showBoardUtilities={onBoard} />
        <div className="nexa-shell-main flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:h-full transition-[padding] duration-300 motion-reduce:transition-none">
          <TopBar hideOnMobile={onBoard} />
          <ReleaseUpdateBanner />
          <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col">
            <Outlet />
          </main>
        </div>
      </div>

      <CommandPalette />
      <CardDetailModal />
      <KeyboardShortcuts />
    </div>
  );
};
