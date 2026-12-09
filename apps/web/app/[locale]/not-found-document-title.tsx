"use client";

import { useEffect } from "react";

/**
 * The locale layout title replaces this page's metadata title after hydration.
 * The server response already has the right title; this puts it back in the tab.
 */
export function NotFoundDocumentTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
