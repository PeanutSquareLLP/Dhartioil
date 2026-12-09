"use client";

import type { HomePopupFinalFormFields } from "../types";

interface HomePopupFinalStepProps {
  form: HomePopupFinalFormFields;
  onFormChange: (patch: Partial<HomePopupFinalFormFields>) => void;
  fieldErrors: Partial<Record<keyof HomePopupFinalFormFields, string>>;
  consentLabel: string;
}

export function HomePopupFinalStep({
  form,
  onFormChange,
  fieldErrors,
  consentLabel,
}: HomePopupFinalStepProps) {
  return (
    <div className="home-popup-final">
      <div className="home-popup-final__fields">
        <div className="home-popup-field">
          <label htmlFor="hp-first-name">First name *</label>
          <input
            id="hp-first-name"
            type="text"
            autoComplete="given-name"
            value={form.firstName}
            onChange={(e) => onFormChange({ firstName: e.target.value })}
            aria-invalid={Boolean(fieldErrors.firstName)}
            aria-describedby={fieldErrors.firstName ? "hp-first-name-error" : undefined}
          />
          {fieldErrors.firstName && (
            <span id="hp-first-name-error" className="home-popup-field__error">
              {fieldErrors.firstName}
            </span>
          )}
        </div>

        <div className="home-popup-field">
          <label htmlFor="hp-last-name">Last name *</label>
          <input
            id="hp-last-name"
            type="text"
            autoComplete="family-name"
            value={form.lastName}
            onChange={(e) => onFormChange({ lastName: e.target.value })}
            aria-invalid={Boolean(fieldErrors.lastName)}
            aria-describedby={fieldErrors.lastName ? "hp-last-name-error" : undefined}
          />
          {fieldErrors.lastName && (
            <span id="hp-last-name-error" className="home-popup-field__error">
              {fieldErrors.lastName}
            </span>
          )}
        </div>

        <div className="home-popup-field">
          <label htmlFor="hp-email">Email *</label>
          <input
            id="hp-email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => onFormChange({ email: e.target.value })}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "hp-email-error" : undefined}
          />
          {fieldErrors.email && (
            <span id="hp-email-error" className="home-popup-field__error">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div className="home-popup-field">
          <label htmlFor="hp-phone">Phone number *</label>
          <input
            id="hp-phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => onFormChange({ phone: e.target.value })}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? "hp-phone-error" : undefined}
          />
          {fieldErrors.phone && (
            <span id="hp-phone-error" className="home-popup-field__error">
              {fieldErrors.phone}
            </span>
          )}
        </div>
      </div>

      <div className="home-popup-consent">
        <input
          id="hp-consent"
          type="checkbox"
          checked={form.consentAccepted}
          onChange={(e) => onFormChange({ consentAccepted: e.target.checked })}
          aria-invalid={Boolean(fieldErrors.consentAccepted)}
          aria-describedby={fieldErrors.consentAccepted ? "hp-consent-error" : undefined}
        />
        <label htmlFor="hp-consent">{consentLabel}</label>
      </div>
      {fieldErrors.consentAccepted && (
        <span id="hp-consent-error" className="home-popup-field__error">
          {fieldErrors.consentAccepted}
        </span>
      )}
    </div>
  );
}
