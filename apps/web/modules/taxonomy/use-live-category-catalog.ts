"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminCategoryListRow } from "./taxonomy.service";

const CHANNEL_NAME = "ps-cms-category-catalog";
const POLL_MS = 2000;

let sharedChannel: BroadcastChannel | null = null;

function catalogChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (sharedChannel) return sharedChannel;
  try {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    return sharedChannel;
  } catch {
    return null;
  }
}

function catalogKey(rows: AdminCategoryListRow[]): string {
  return rows
    .map((row) =>
      [row.id, row.name, row.slug, row.parentId ?? "", row.parentName ?? "", row.postCount, row.childCount].join("\u001f"),
    )
    .join("\u001e");
}

function isCatalog(value: unknown): value is AdminCategoryListRow[] {
  if (!Array.isArray(value)) return false;
  return value.every((row) => {
    if (typeof row !== "object" || row === null) return false;
    const item = row as Record<string, unknown>;
    return typeof item.id === "string" && typeof item.name === "string" && typeof item.slug === "string";
  });
}

export function publishCategoryCatalogChange(): void {
  catalogChannel()?.postMessage({ type: "categories-changed" });
}

export function useLiveCategoryCatalog(initial: AdminCategoryListRow[]): {
  categories: AdminCategoryListRow[];
  fetchedAt: number;
  refresh: () => void;
  replaceCategories: (next: AdminCategoryListRow[]) => void;
} {
  const [categories, setCategories] = useState(initial);
  const [fetchedAt, setFetchedAt] = useState(0);
  const keyRef = useRef(catalogKey(initial));
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const initialKey = catalogKey(initial);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  const commit = useCallback((next: AdminCategoryListRow[]) => {
    const key = catalogKey(next);
    if (key === keyRef.current) return;
    keyRef.current = key;
    setCategories(next);
    setFetchedAt(Date.now());
  }, []);

  const refresh = useCallback(() => {
    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }
    inFlightRef.current = true;
    void (async () => {
      try {
        const response = await fetch("/api/admin/categories", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!response.ok) return;
        const body = (await response.json()) as { categories?: unknown };
        if (!isCatalog(body.categories)) return;
        commit(body.categories);
      } catch {
        // Keep the last list if this poll fails.
      } finally {
        inFlightRef.current = false;
        if (queuedRef.current) {
          queuedRef.current = false;
          refresh();
        }
      }
    })();
  }, [commit]);

  useEffect(() => {
    commit(initialRef.current);
  }, [initialKey, commit]);

  useEffect(() => {
    const channel = catalogChannel();
    const onCatalogChange = () => {
      refresh();
    };
    channel?.addEventListener("message", onCatalogChange);

    const onShow = () => {
      if (document.visibilityState === "hidden") return;
      refresh();
    };
    const intervalId = window.setInterval(() => {
      refresh();
    }, POLL_MS);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    refresh();

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      channel?.removeEventListener("message", onCatalogChange);
    };
  }, [refresh]);

  const replaceCategories = useCallback((next: AdminCategoryListRow[]) => {
    keyRef.current = catalogKey(next);
    setCategories(next);
    setFetchedAt(Date.now());
  }, []);

  return { categories, fetchedAt, refresh, replaceCategories };
}
