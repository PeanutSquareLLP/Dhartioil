"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ZodIssue } from "zod";

import {
  DEFAULT_SESSION_DISMISS_KEY,
  isHomePageRoute,
  isPopupDismissed,
  markPopupDismissed,
} from "../frequency";
import {
  getHomePopupTabSteps,
  isHomePopupFormStep,
  popupConsultationFormSchema,
} from "../schema";
import { HOME_POPUP_STYLES } from "../styles";
import type {
  HomePopupFinalFormFields,
  HomePopupModalProps,
  HomePopupPublicConfig,
  HomePopupStep,
  PopupSelection,
} from "../types";

import {
  HomePopupDialog,
  HomePopupDialogContent,
  HomePopupDialogHeader,
  HomePopupDialogTitle,
} from "./home-popup-dialog";
import { HomePopupFinalStep } from "./home-popup-final-step";
import { HomePopupProgress } from "./home-popup-progress";
import { HomePopupStepOptions } from "./home-popup-step-options";
import { HomePopupSuccess } from "./home-popup-success";

const EMPTY_FORM: HomePopupFinalFormFields = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  consentAccepted: false,
};

type ConfigResponse = HomePopupPublicConfig | { enabled: false };

function isActiveConfig(config: ConfigResponse | null | undefined): config is HomePopupPublicConfig {
  return Boolean(config && "steps" in config && Array.isArray(config.steps));
}

const DEFAULT_CONSENT_STORAGE_KEY = "ps-cookie-consent";
const CONSENT_CHANGE_EVENT = "ps-cookie-consent-change";

/** True once the visitor has stored a cookie consent choice (accept, reject or custom). */
function hasStoredConsentChoice(key: string): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw && (JSON.parse(raw) as { decided?: unknown })?.decided) return true;
  } catch {
    // ignore
  }
  try {
    const row = document.cookie.split("; ").find((r) => r.startsWith(`${key}=`));
    if (row) {
      const parsed = JSON.parse(decodeURIComponent(row.slice(key.length + 1))) as { decided?: unknown };
      if (parsed?.decided) return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function delayMsFromConfig(delaySeconds: number): number {
  const seconds = Number(delaySeconds);
  return (Number.isFinite(seconds) ? Math.max(0, seconds) : 0) * 1000;
}

function fieldErrorsFromIssues(
  issues: ZodIssue[],
): Partial<Record<keyof HomePopupFinalFormFields, string>> {
  const errors: Partial<Record<keyof HomePopupFinalFormFields, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && key in EMPTY_FORM && !errors[key as keyof HomePopupFinalFormFields]) {
      errors[key as keyof HomePopupFinalFormFields] = issue.message;
    }
  }
  return errors;
}

function buildSelections(
  tabSteps: HomePopupStep[],
  selectedByStep: Record<string, string>,
): PopupSelection[] {
  return tabSteps.map((step) => {
    const optionId = selectedByStep[step.id] ?? "";
    const option = step.options.find((item) => item.id === optionId);
    return {
      stepId: step.id,
      optionId,
      label: option?.label,
    };
  });
}

export function HomePopupModal({
  config: initialConfig,
  fetchUrl = "/api/public/home-popup-config",
  submitUrl = "/api/forms/popup-consultation",
  onSubmit,
  getRecaptchaToken,
  onDismiss,
  showOnlyOnHome = true,
  pathname,
  sessionStorageKey = DEFAULT_SESSION_DISMISS_KEY,
  onSuccessRedirect,
  includeStyles = true,
  waitForConsentKey = DEFAULT_CONSENT_STORAGE_KEY,
}: HomePopupModalProps) {
  const [config, setConfig] = useState<HomePopupPublicConfig | null>(initialConfig ?? null);
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedByStep, setSelectedByStep] = useState<Record<string, string>>({});
  const [form, setForm] = useState<HomePopupFinalFormFields>(EMPTY_FORM);
  const [hpField, setHpField] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof HomePopupFinalFormFields, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const submitAbortRef = useRef<AbortController | null>(null);
  const scrollYRef = useRef(0);
  const reduceMotion = useReducedMotion();

  // Framework-agnostic location tracking
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (pathname !== undefined) return pathname;
    if (typeof window !== "undefined") return window.location.pathname;
    return "/";
  });

  useEffect(() => {
    if (pathname !== undefined) {
      setCurrentPath(pathname);
      return;
    }
    if (typeof window === "undefined") return;

    const onLocationChange = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", onLocationChange);
    return () => window.removeEventListener("popstate", onLocationChange);
  }, [pathname]);

  // Wait for a cookie consent choice so the modal overlay never blocks the consent banner.
  const [consentReady, setConsentReady] = useState(!waitForConsentKey);
  useEffect(() => {
    if (!waitForConsentKey) {
      setConsentReady(true);
      return;
    }
    const check = () => {
      if (hasStoredConsentChoice(waitForConsentKey)) setConsentReady(true);
    };
    check();
    window.addEventListener(CONSENT_CHANGE_EVENT, check);
    window.addEventListener("storage", check);
    return () => {
      window.removeEventListener(CONSENT_CHANGE_EVENT, check);
      window.removeEventListener("storage", check);
    };
  }, [waitForConsentKey]);

  const onHome = showOnlyOnHome ? isHomePageRoute(currentPath) : true;

  // Preserve scroll position while dialog opens
  useEffect(() => {
    if (!open) return;
    scrollYRef.current = window.scrollY;

    const restoreScroll = () => {
      if (window.scrollY !== scrollYRef.current) {
        window.scrollTo({ top: scrollYRef.current, behavior: "instant" });
      }
    };

    const rafId = window.requestAnimationFrame(restoreScroll);
    const timeoutId = window.setTimeout(restoreScroll, 0);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [open]);

  // Fetch config if not passed via props
  useEffect(() => {
    if (initialConfig) {
      setConfig(initialConfig);
      return;
    }
    if (!fetchUrl) return;

    let cancelled = false;

    async function loadConfig() {
      try {
        const res = await fetch(fetchUrl, { cache: "no-store" });
        const data = (await res.json()) as ConfigResponse;
        if (cancelled || !isActiveConfig(data)) return;
        setConfig(data);
      } catch (err) {
        console.error("[HomePopupModal] config load failed", err);
      }
    }

    void loadConfig();
    return () => {
      cancelled = true;
    };
  }, [initialConfig, fetchUrl]);

  const handleDismiss = useCallback(() => {
    if (config?.showOncePerSession) {
      markPopupDismissed(sessionStorageKey);
    }
    onDismiss?.();
  }, [config?.showOncePerSession, sessionStorageKey, onDismiss]);

  // Timing delay and trigger rules
  useEffect(() => {
    if (!config?.enabled || !onHome) {
      setOpen(false);
      return;
    }

    if (!consentReady) return;

    if (config.showOncePerSession && isPopupDismissed(sessionStorageKey)) {
      return;
    }

    const delayMs = delayMsFromConfig(config.delaySeconds);
    const timer = window.setTimeout(() => setOpen(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [config, onHome, sessionStorageKey, consentReady]);

  const steps = config?.steps ?? [];
  const tabSteps = getHomePopupTabSteps(steps);
  const totalSteps = steps.length;
  const isFormStep = isHomePopupFormStep(currentStep);
  const currentStepData = steps[currentStep];
  const selectedOptionId = currentStepData ? (selectedByStep[currentStepData.id] ?? null) : null;

  const stepTransition = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } }
    : {
        initial: { opacity: 0, x: 24 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -24 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen && !isSubmitted) {
      handleDismiss();
    }
  };

  const handleSelectOption = useCallback((step: HomePopupStep, optionId: string) => {
    setSelectedByStep((prev) => ({ ...prev, [step.id]: optionId }));
  }, []);

  const canGoNext = useMemo(() => {
    if (!currentStepData) return false;
    if (isFormStep) return true;
    return Boolean(selectedByStep[currentStepData.id]);
  }, [currentStepData, isFormStep, selectedByStep]);

  const handleNext = () => {
    if (!canGoNext || isFormStep) return;
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps - 1));
  };

  const handlePrevious = () => {
    setFormError(null);
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const updateForm = useCallback((patch: Partial<HomePopupFinalFormFields>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch) as (keyof HomePopupFinalFormFields)[]) {
        delete next[key];
      }
      return next;
    });
    setFormError(null);
  }, []);

  const handleSubmit = async () => {
    if (!config || !currentStepData || submittingRef.current) return;

    const selections = buildSelections(tabSteps, selectedByStep);
    const payload = {
      ...form,
      consentAccepted: form.consentAccepted,
      selections,
      website: hpField,
    };

    const parsed = popupConsultationFormSchema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFromIssues(parsed.error.issues));
      setFormError("Please fix the highlighted fields.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);
    submitAbortRef.current?.abort();
    submitAbortRef.current = new AbortController();

    try {
      if (onSubmit) {
        const customRes = await onSubmit(parsed.data);
        if (!customRes.success) {
          setFormError(customRes.error ?? "Submission failed. Please try again.");
          return;
        }
        handleDismiss();
        if (customRes.eventId && onSuccessRedirect) {
          onSuccessRedirect(customRes.eventId);
          return;
        }
        setIsSubmitted(true);
        return;
      }

      const recaptcha = getRecaptchaToken ? await getRecaptchaToken() : { required: false as const };
      if (recaptcha.required && !recaptcha.token) {
        setFormError("Security verification failed. Please try again.");
        return;
      }

      const res = await fetch(submitUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          recaptcha.required && recaptcha.token ? { ...parsed.data, recaptchaToken: recaptcha.token } : parsed.data,
        ),
        signal: submitAbortRef.current.signal,
      });

      const data = (await res.json().catch(() => null)) as {
        error?: string;
        emailWarnings?: string[];
        eventId?: string;
      } | null;

      if (!res.ok) {
        setFormError(data?.error ?? "Unable to submit your request. Please try again.");
        return;
      }

      handleDismiss();
      if (data?.eventId && onSuccessRedirect) {
        onSuccessRedirect(data.eventId);
        return;
      }
      setIsSubmitted(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setFormError("Unable to submit your request. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!config) return null;

  return (
    <>
      {includeStyles && <style>{HOME_POPUP_STYLES}</style>}
      <HomePopupDialog open={open} onOpenChange={handleOpenChange}>
        <HomePopupDialogContent>
          <div className="home-popup-modal__inner">
            {isSubmitted ? (
              <HomePopupSuccess title={config.successTitle} message={config.successMessage} />
            ) : (
              <>
                <HomePopupDialogHeader>
                  <HomePopupProgress currentStep={currentStep} totalSteps={totalSteps} />
                  {currentStepData ? (
                    <>
                      <HomePopupDialogTitle>{currentStepData.title}</HomePopupDialogTitle>
                      {currentStepData.description ? (
                        <p className="home-popup-modal__description">{currentStepData.description}</p>
                      ) : null}
                    </>
                  ) : null}
                </HomePopupDialogHeader>

                <div className="home-popup-modal__body">
                  <AnimatePresence mode="wait">
                    {currentStepData ? (
                      <motion.div key={currentStepData.id} className="home-popup-modal__step" {...stepTransition}>
                        {isFormStep ? (
                          <HomePopupFinalStep
                            form={form}
                            onFormChange={updateForm}
                            fieldErrors={fieldErrors}
                            consentLabel={config.consentLabel}
                          />
                        ) : (
                          <HomePopupStepOptions
                            step={currentStepData}
                            selectedOptionId={selectedOptionId}
                            onSelect={(option) => handleSelectOption(currentStepData, option.id)}
                          />
                        )}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                <fieldset className="home-popup-honeypot" aria-hidden>
                  <label htmlFor="home-popup-website">Website</label>
                  <input
                    id="home-popup-website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={hpField}
                    onChange={(e) => setHpField(e.target.value)}
                  />
                </fieldset>

                {formError ? <p className="home-popup-modal__error">{formError}</p> : null}

                <div className="home-popup-modal__footer">
                  <button
                    type="button"
                    className="home-popup-nav home-popup-nav--secondary"
                    onClick={handlePrevious}
                    disabled={currentStep === 0 || isSubmitting}
                  >
                    Previous
                  </button>

                  {isFormStep ? (
                    <button
                      type="button"
                      className="home-popup-nav home-popup-nav--primary"
                      onClick={() => void handleSubmit()}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? "Submitting…" : config.submitLabel}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="home-popup-nav home-popup-nav--primary"
                      onClick={handleNext}
                      disabled={!canGoNext}
                    >
                      Next
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </HomePopupDialogContent>
      </HomePopupDialog>
    </>
  );
}
