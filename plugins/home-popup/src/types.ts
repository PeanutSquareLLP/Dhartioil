export const HOME_POPUP_STEP_COUNT = 5;
export const HOME_POPUP_TAB_STEP_COUNT = 4;
export const HOME_POPUP_FORM_STEP_INDEX = HOME_POPUP_STEP_COUNT - 1;

export const HOME_POPUP_MIN_OPTIONS_PER_STEP = 1;
export const HOME_POPUP_MAX_OPTIONS_PER_STEP = 10;
export const HOME_POPUP_TAB_OPTION_COUNTS = [1, 2, 3, 4] as const;

export interface HomePopupOption {
  id: string;
  label: string;
}

export interface HomePopupStep {
  id: string;
  title: string;
  description?: string;
  options: HomePopupOption[];
}

export interface HomePopupSettingsInput {
  enabled: boolean;
  delaySeconds: number;
  showOncePerSession: boolean;
  successTitle: string;
  successMessage: string;
  consentLabel: string;
  submitLabel: string;
  steps: HomePopupStep[];
}

export type HomePopupPublicConfig = HomePopupSettingsInput;

export interface PopupSelection {
  stepId: string;
  optionId: string;
  label?: string;
}

export interface HomePopupFinalFormFields {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  consentAccepted: boolean;
}

export interface HomePopupModalProps {
  /** Optional pre-loaded or static config. If omitted, fetched from fetchUrl. */
  config?: HomePopupPublicConfig | null;
  /** Endpoint to fetch public config from. Defaults to "/api/public/home-popup-config". */
  fetchUrl?: string;
  /** Endpoint to submit lead form to. Defaults to "/api/forms/popup-consultation". */
  submitUrl?: string;
  /** Custom submit handler. Overrides submitUrl if provided. */
  onSubmit?: (data: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    consentAccepted: boolean;
    selections: PopupSelection[];
  }) => Promise<{ success: boolean; eventId?: string; error?: string }>;
  /**
   * Optional reCAPTCHA token provider. Return { required: false } when reCAPTCHA is off.
   * When required and no token is returned, submission is stopped with an error.
   */
  getRecaptchaToken?: () => Promise<{ required: false } | { required: true; token: string | null }>;
  /** Callback fired when user closes or completes the modal. */
  onDismiss?: () => void;
  /** Only show when visitor is on the home route. Defaults to true. */
  showOnlyOnHome?: boolean;
  /** Custom pathname override for routing checks. */
  pathname?: string;
  /** Session storage key for frequency management. Defaults to "ps-home-popup-dismissed". */
  sessionStorageKey?: string;
  /** Redirect URL or path function when lead is submitted. */
  onSuccessRedirect?: (eventId?: string) => void;
  /** Whether to inject default scoped CSS styling. Defaults to true. */
  includeStyles?: boolean;
  /**
   * Cookie consent storage key to wait on before opening the popup, so the modal
   * overlay never covers the consent banner. Pass `false` to disable. Default "ps-cookie-consent".
   */
  waitForConsentKey?: string | false;
}
