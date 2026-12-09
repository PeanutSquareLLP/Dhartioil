export const DEFAULT_SESSION_DISMISS_KEY = "ps-home-popup-dismissed";

export function isPopupDismissed(key: string = DEFAULT_SESSION_DISMISS_KEY): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function markPopupDismissed(key: string = DEFAULT_SESSION_DISMISS_KEY): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    // ignore
  }
}

export function resetPopupDismissed(key: string = DEFAULT_SESSION_DISMISS_KEY): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function isHomePageRoute(pathname: string, customHomePaths: string[] = ["/"]): boolean {
  if (!pathname) return false;
  const cleanPath = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  return customHomePaths.includes(cleanPath);
}
