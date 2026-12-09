"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  acceptAllConsent,
  readConsentFromDocumentCookie,
  readConsentFromLocalStorage,
  rejectAllConsent,
  saveCustomConsent,
} from "./storage";
import {
  DEFAULT_CONSENT,
  type CookieConsentContextValue,
  type CookieConsentPreferences,
  type CookieConsentProviderProps,
  type CookieConsentState,
} from "./types";

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export function CookieConsentProvider({
  children,
  storageKey,
  cookieName,
}: CookieConsentProviderProps) {
  const [consent, setConsent] = useState<CookieConsentState>(DEFAULT_CONSENT);
  const [hydrated, setHydrated] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    const stored =
      readConsentFromLocalStorage(storageKey) ??
      readConsentFromDocumentCookie(cookieName);
    if (stored) setConsent(stored);
    setHydrated(true);
  }, [storageKey, cookieName]);

  const acceptAll = useCallback(() => {
    setConsent(acceptAllConsent({ storageKey, cookieName }));
    setPreferencesOpen(false);
  }, [storageKey, cookieName]);

  const rejectAll = useCallback(() => {
    setConsent(rejectAllConsent({ storageKey, cookieName }));
    setPreferencesOpen(false);
  }, [storageKey, cookieName]);

  const savePreferences = useCallback(
    (prefs: CookieConsentPreferences) => {
      setConsent(saveCustomConsent(prefs, { storageKey, cookieName }));
      setPreferencesOpen(false);
    },
    [storageKey, cookieName],
  );

  const openPreferences = useCallback(() => {
    setPreferencesOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      consent,
      hydrated,
      preferencesOpen,
      setPreferencesOpen,
      acceptAll,
      rejectAll,
      savePreferences,
      openPreferences,
    }),
    [
      consent,
      hydrated,
      preferencesOpen,
      acceptAll,
      rejectAll,
      savePreferences,
      openPreferences,
    ],
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error("useCookieConsent must be used within CookieConsentProvider");
  }
  return ctx;
}

/** Safe hook for optional use outside provider (returns null). */
export function useCookieConsentOptional(): CookieConsentContextValue | null {
  return useContext(CookieConsentContext);
}
