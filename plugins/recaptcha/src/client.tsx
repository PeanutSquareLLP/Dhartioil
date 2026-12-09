"use client";

import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useRef } from "react";
import ReCAPTCHA from "react-google-recaptcha";
import {
  GoogleReCaptchaProvider,
  useGoogleReCaptcha,
} from "react-google-recaptcha-v3";
import type { RecaptchaPublicConfig } from "./types";

// React 19 type compatibility adapter for react-google-recaptcha v2
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ReCAPTCHAWidget = ReCAPTCHA as any;

export { ReCAPTCHA, GoogleReCaptchaProvider, useGoogleReCaptcha };

export type RecaptchaContextValue = {
  getRecaptchaToken: (action?: string) => Promise<string | null>;
  isReady: boolean;
  config: RecaptchaPublicConfig;
};

const RecaptchaContext = createContext<RecaptchaContextValue>({
  getRecaptchaToken: async () => null,
  isReady: false,
  config: { enabled: false, version: "V3", siteKey: null },
});

export function useRecaptcha(): RecaptchaContextValue {
  return useContext(RecaptchaContext);
}

function RecaptchaV3ProviderInner({
  children,
  config,
}: {
  children: ReactNode;
  config: RecaptchaPublicConfig;
}) {
  const { executeRecaptcha } = useGoogleReCaptcha();

  const getRecaptchaToken = useCallback(
    async (action: string = "submit") => {
      if (!executeRecaptcha) return null;
      try {
        return await executeRecaptcha(action);
      } catch (err) {
        console.warn("[@peanutsquare/plugin-recaptcha] executeRecaptcha error", err);
        return null;
      }
    },
    [executeRecaptcha],
  );

  return (
    <RecaptchaContext.Provider
      value={{
        getRecaptchaToken,
        isReady: Boolean(executeRecaptcha),
        config,
      }}
    >
      {children}
    </RecaptchaContext.Provider>
  );
}

function RecaptchaV2ProviderInner({
  children,
  config,
}: {
  children: ReactNode;
  config: RecaptchaPublicConfig;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recaptchaRef = useRef<any>(null);
  const showV2 = Boolean(config.enabled && config.siteKey);

  const getRecaptchaToken = useCallback(async () => {
    if (!showV2 || !recaptchaRef.current) return null;
    try {
      return (await recaptchaRef.current.executeAsync()) ?? null;
    } catch (err) {
      console.warn("[@peanutsquare/plugin-recaptcha] v2 executeAsync error", err);
      return null;
    } finally {
      recaptchaRef.current?.reset();
    }
  }, [showV2]);

  return (
    <RecaptchaContext.Provider
      value={{
        getRecaptchaToken,
        isReady: showV2,
        config,
      }}
    >
      {showV2 && config.siteKey ? (
        <div style={{ display: "none" }} aria-hidden="true">
          <ReCAPTCHAWidget
            ref={recaptchaRef}
            sitekey={config.siteKey}
            size="invisible"
            badge="bottomright"
          />
        </div>
      ) : null}
      {children}
    </RecaptchaContext.Provider>
  );
}

export function RecaptchaProvider({
  children,
  config,
}: {
  children: ReactNode;
  config: RecaptchaPublicConfig;
}) {
  if (config.enabled && config.siteKey && config.version === "V3") {
    return (
      <GoogleReCaptchaProvider reCaptchaKey={config.siteKey}>
        <RecaptchaV3ProviderInner config={config}>{children}</RecaptchaV3ProviderInner>
      </GoogleReCaptchaProvider>
    );
  }

  return <RecaptchaV2ProviderInner config={config}>{children}</RecaptchaV2ProviderInner>;
}

export function RecaptchaNotice({
  className = "recaptcha-notice text-xs text-muted-foreground",
}: {
  className?: string;
}) {
  return (
    <p className={className}>
      This site is protected by reCAPTCHA and the Google{" "}
      <a
        href="https://policies.google.com/privacy"
        target="_blank"
        rel="noreferrer"
        className="underline hover:text-foreground"
      >
        Privacy Policy
      </a>{" "}
      and{" "}
      <a
        href="https://policies.google.com/terms"
        target="_blank"
        rel="noreferrer"
        className="underline hover:text-foreground"
      >
        Terms of Service
      </a>{" "}
      apply.
    </p>
  );
}
