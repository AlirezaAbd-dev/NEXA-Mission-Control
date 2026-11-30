import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth.store";
import { create } from "zustand";
const CONNECT_TIMEOUT = 10_000;
const HEARTBEAT_TIMEOUT = 60_000;

export const useRealtimeState = create<{
  status: "connecting" | "live" | "offline";
}>(() => ({ status: "connecting" }));
export function useRealtime() {
  const token = useAuthStore((s) => s.token),
    cache = useQueryClient();
  useEffect(() => {
    if (!token) return;
    let stopped = false,
      socket: WebSocket | undefined,
      retry: ReturnType<typeof setTimeout> | undefined,
      batch: ReturnType<typeof setTimeout> | undefined,
      watchdog: ReturnType<typeof setTimeout> | undefined,
      deadline = 0,
      attempt = 0;
    const projects = new Set<string>();
    let resync = false;
    const refresh = () => {
      if (batch) return;
      batch = setTimeout(() => {
        batch = undefined;
        const ids = new Set(projects);
        projects.clear();
        const all = resync;
        resync = false;
        void cache.invalidateQueries({
          predicate: (q) => {
            if (all) return q.queryKey[0] !== "auth";
            const root = String(q.queryKey[0]);
            return (
              q.queryKey.some((v) => typeof v === "string" && ids.has(v)) ||
              [
                "cards",
                "comments",
                "checklists",
                "customFields",
                "timeLogs",
                "activities",
                "notifications",
                "search",
                "workspaces",
                "projects",
                "productivity",
                "localops",
              ].includes(root)
            );
          },
          refetchType: "active",
        });
      }, 50);
    };
    const disconnect = () => {
      clearTimeout(watchdog);
      clearTimeout(retry);
      deadline = 0;
      const disconnected = socket;
      socket = undefined;
      disconnected?.close();
      useRealtimeState.setState({ status: "offline" });
    };
    const reconnect = () => {
      disconnect();
      if (navigator.onLine) {
        retry = setTimeout(
          connect,
          Math.min(15_000, 500 * 2 ** attempt++) + Math.random() * 300,
        );
      }
    };
    const monitor = (timeout: number) => {
      clearTimeout(watchdog);
      deadline = Date.now() + timeout;
      watchdog = setTimeout(reconnect, timeout);
    };
    function connect() {
      if (stopped || !navigator.onLine) return;
      useRealtimeState.setState({ status: "connecting" });
      const current = new WebSocket(
        `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/v1/realtime/socket`,
      );
      socket = current;
      let authenticated = false;
      let hasHeartbeat = false;
      monitor(CONNECT_TIMEOUT);
      current.onopen = () => {
        if (socket === current) current.send(JSON.stringify({ token, heartbeat: true }));
      };
      current.onmessage = (e) => {
        if (socket !== current) return;
        let event: { kind?: string; project_id?: string; heartbeat?: boolean };
        try {
          event = JSON.parse(String(e.data));
        } catch {
          return;
        }
        if (typeof event?.kind !== "string") return;
        if (event.kind === "connected") {
          authenticated = true;
          hasHeartbeat = event.heartbeat === true;
          clearTimeout(watchdog);
          deadline = 0;
          if (hasHeartbeat) monitor(HEARTBEAT_TIMEOUT);
          attempt = 0;
          useRealtimeState.setState({ status: "live" });
          resync = true;
          refresh();
        } else if (!authenticated) {
          return;
        } else if (event.kind === "heartbeat") {
          if (hasHeartbeat) monitor(HEARTBEAT_TIMEOUT);
        } else if (event.kind === "permissions_changed") {
          void cache.resetQueries();
        } else {
          if (event.project_id) projects.add(event.project_id);
          else resync = true;
          refresh();
        }
      };
      current.onclose = current.onerror = () => {
        if (socket === current) reconnect();
      };
    }
    const resume = () => {
      if (!navigator.onLine) return;
      if (
        !socket ||
        socket.readyState >= WebSocket.CLOSING ||
        (deadline > 0 && Date.now() >= deadline)
      ) {
        disconnect();
        connect();
        return;
      }
      // The page may have missed changes while backgrounded, even on an open socket.
      resync = true;
      refresh();
    };
    const visible = () => {
      if (document.visibilityState === "visible") resume();
    };
    if (navigator.onLine) retry = setTimeout(connect, 0);
    else useRealtimeState.setState({ status: "offline" });
    window.addEventListener("online", resume);
    window.addEventListener("offline", disconnect);
    window.addEventListener("pageshow", visible);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true;
      clearTimeout(batch);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("pageshow", visible);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
      disconnect();
    };
  }, [token, cache]);
}
