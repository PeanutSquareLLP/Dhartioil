"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { MediaLibraryDialog } from "./media-library-dialog";

type SelectHandler = (url: string, meta?: { alt?: string; id?: string }) => void;

type MediaInsertContextValue = {
  openForInsert: (onSelect: SelectHandler) => void;
};

const MediaInsertContext = createContext<MediaInsertContextValue | null>(null);

export function MediaInsertProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const handlerRef = useRef<SelectHandler | null>(null);

  const openForInsert = useCallback((onSelect: SelectHandler) => {
    handlerRef.current = onSelect;
    setOpen(true);
  }, []);

  const handleSelect = useCallback((url: string, meta?: { alt?: string; id?: string }) => {
    handlerRef.current?.(url, meta);
    handlerRef.current = null;
    setOpen(false);
  }, []);

  const handleOpenChange = useCallback((next: boolean) => {
    if (!next) {
      handlerRef.current = null;
    }
    setOpen(next);
  }, []);

  return (
    <MediaInsertContext.Provider value={{ openForInsert }}>
      {children}
      <MediaLibraryDialog open={open} onOpenChange={handleOpenChange} onSelectAsset={handleSelect} />
    </MediaInsertContext.Provider>
  );
}

export function useMediaInsert(): MediaInsertContextValue {
  const ctx = useContext(MediaInsertContext);
  if (!ctx) {
    return {
      openForInsert: () => {
        /* no-op when provider missing */
      },
    };
  }
  return ctx;
}
