"use client";

/**
 * Framework-free reCAPTCHA token helper for forms that are not wrapped in a
 * reCAPTCHA provider (consultation form, home popup). Reads the public config from
 * /api/public/recaptcha-config, loads Google's script only when reCAPTCHA is enabled,
 * and returns a token (V3 execute, or V2 invisible widget).
 *
 * Returns { required: false } when reCAPTCHA is off, so forms keep working unchanged.
 */

type PublicConfig = { enabled: boolean; version: "V2" | "V3"; siteKey: string | null };

type Grecaptcha = {
  ready: (cb: () => void) => void;
  execute: ((siteKey: string, opts: { action: string }) => Promise<string>) & ((widgetId?: number) => void);
  render: (el: HTMLElement, opts: Record<string, unknown>) => number;
  reset: (widgetId?: number) => void;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

let configPromise: Promise<PublicConfig> | null = null;
let scriptPromise: Promise<void> | null = null;
let v2Widget: { id: number; resolve: ((t: string | null) => void) | null } | null = null;

function loadConfig(): Promise<PublicConfig> {
  if (!configPromise) {
    configPromise = fetch("/api/public/recaptcha-config", { cache: "no-store" })
      .then((r) => r.json() as Promise<PublicConfig>)
      .catch(() => ({ enabled: false, version: "V3" as const, siteKey: null }));
  }
  return configPromise;
}

function loadScript(src: string): Promise<void> {
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.defer = true;
      el.onload = () => resolve();
      el.onerror = () => {
        scriptPromise = null;
        reject(new Error("recaptcha script failed"));
      };
      document.head.appendChild(el);
    });
  }
  return scriptPromise;
}

function whenReady(): Promise<Grecaptcha> {
  return new Promise((resolve, reject) => {
    const g = window.grecaptcha;
    if (!g) return reject(new Error("grecaptcha missing"));
    g.ready(() => resolve(g));
  });
}

async function v3Token(siteKey: string, action: string): Promise<string | null> {
  await loadScript(`https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`);
  const g = await whenReady();
  return (await g.execute(siteKey, { action })) || null;
}

async function v2Token(siteKey: string): Promise<string | null> {
  await loadScript("https://www.google.com/recaptcha/api.js?render=explicit");
  const g = await whenReady();
  if (!v2Widget) {
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    document.body.appendChild(host);
    const widget: { id: number; resolve: ((t: string | null) => void) | null } = { id: -1, resolve: null };
    widget.id = g.render(host, {
      sitekey: siteKey,
      size: "invisible",
      badge: "bottomright",
      callback: (token: string) => widget.resolve?.(token || null),
      "error-callback": () => widget.resolve?.(null),
      "expired-callback": () => widget.resolve?.(null),
    });
    v2Widget = widget;
  }
  const widget = v2Widget;
  return new Promise<string | null>((resolve) => {
    const timer = window.setTimeout(() => resolve(null), 60_000);
    widget.resolve = (t) => {
      window.clearTimeout(timer);
      widget.resolve = null;
      g.reset(widget.id);
      resolve(t);
    };
    (g.execute as (id?: number) => void)(widget.id);
  });
}

export async function getFormRecaptchaToken(
  action = "submit",
): Promise<{ required: false } | { required: true; token: string | null }> {
  const config = await loadConfig();
  if (!config.enabled || !config.siteKey) return { required: false };
  try {
    const token = config.version === "V2" ? await v2Token(config.siteKey) : await v3Token(config.siteKey, action);
    return { required: true, token };
  } catch {
    return { required: true, token: null };
  }
}
