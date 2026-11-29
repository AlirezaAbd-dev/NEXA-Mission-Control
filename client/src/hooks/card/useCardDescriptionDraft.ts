import { useCallback, useEffect, useRef, useState } from "react";
import { useBeforeUnload } from "react-router";
import { useAuthStore } from "@/stores/auth.store";
import type { Card } from "@/types";
import { useUpdateCard } from "./useUpdateCard";

const saveDelay = 700;

export function useCardDescriptionDraft(card: Card, userId?: string) {
  const { id, project_id: projectId } = card;
  const storageKey = userId ? `mission-control:description-draft:${userId}:${id}` : undefined;
  const [draft, setDraft] = useState<string | null>(() => {
    try {
      const cached = storageKey ? sessionStorage.getItem(storageKey) : null;
      return cached === (card.description || "") ? null : cached;
    } catch {
      return null;
    }
  });
  const latest = useRef(draft);
  const submitted = useRef<string | null>(null);
  const edited = useRef(false);
  const backedUp = useRef(draft !== null);
  const { mutateAsync, isPending, error, reset } = useUpdateCard(projectId, `description:${id}`);

  const save = useCallback((description: string) => {
    if (submitted.current === description || (userId && useAuthStore.getState().user?.id !== userId)) return;
    submitted.current = description;
    void mutateAsync({ id, description }).then(() => {
      try {
        if (storageKey && sessionStorage.getItem(storageKey) === description) {
          sessionStorage.removeItem(storageKey);
        }
      } catch {
        // Server persistence is independent of browser storage.
      }
      if (latest.current === description) {
        latest.current = null;
        setDraft(null);
      }
    }, () => {
      // Keep the draft and let the mutation expose the error for retry.
    }).finally(() => {
      if (submitted.current === description) submitted.current = null;
    });
  }, [id, mutateAsync, storageKey, userId]);

  useEffect(() => {
    if (draft === null || isPending || error) return;
    const timer = setTimeout(() => save(draft), saveDelay);
    return () => clearTimeout(timer);
  }, [draft, error, isPending, save]);

  useEffect(() => () => {
    if (edited.current && latest.current !== null) save(latest.current);
  }, [save]);

  useBeforeUnload(event => {
    if (latest.current !== null && !backedUp.current) event.preventDefault();
  });

  const change = (value: string) => {
    if (value === (latest.current ?? card.description ?? "")) return;
    latest.current = value;
    edited.current = true;
    setDraft(value);
    backedUp.current = false;
    if (storageKey) {
      try {
        sessionStorage.setItem(storageKey, value);
        backedUp.current = true;
      } catch {
        // Autosave still works when browser storage is unavailable.
      }
    }
    if (error) reset();
  };

  return {
    draft,
    change,
    isPending,
    error,
    retry: () => { if (latest.current !== null) save(latest.current); },
  };
}
