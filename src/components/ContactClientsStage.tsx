import { forwardRef, useEffect, useRef, useState } from 'react';
import { DHARTI_ASSETS } from '../emberleaf/assets';
import {
  ENQUIRY_CATEGORIES,
  PLANT_EMAIL,
  PLANT_EMAIL_HREF,
  PLANT_PHONE_DISPLAY,
  PLANT_PHONE_HREF,
  buildEnquiryDraft,
  validateEnquiryForm,
  type EnquiryCategory,
  type EnquiryDraft,
  type EnquiryFieldErrors,
} from '../emberleaf/enquiry';

interface ClientLogoItem {
  id: 'cargill' | 'patanjali' | 'raj-oil-mills';
  name: string;
  src: string;
  sizeClass: string;
}

const CLIENTS: ReadonlyArray<ClientLogoItem> = [
  {
    id: 'cargill',
    name: 'Cargill',
    src: DHARTI_ASSETS.clientCargill,
    sizeClass: 'b3d-client-logo-wide',
  },
  {
    id: 'patanjali',
    name: 'Patanjali',
    src: DHARTI_ASSETS.clientPatanjali,
    sizeClass: 'b3d-client-logo-wide',
  },
  {
    id: 'raj-oil-mills',
    name: 'Raj Oil Mills Ltd.',
    src: DHARTI_ASSETS.clientRajOilMills,
    sizeClass: 'b3d-client-logo-emblem',
  },
];

interface ContactClientsStageProps {
  /** Defer fetching client logo PNGs until visitor nears Contact (keeps cold load light). */
  loadClients: boolean;
}

const ContactClientsStage = forwardRef<HTMLElement, ContactClientsStageProps>(
  function ContactClientsStage({ loadClients }, ref) {
    const [category, setCategory] = useState<EnquiryCategory>('Home');
    const [name, setName] = useState('');
    const [contact, setContact] = useState('');
    const [message, setMessage] = useState('');
    const [errors, setErrors] = useState<EnquiryFieldErrors>({});
    const [draft, setDraft] = useState<EnquiryDraft | null>(null);
    const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

    const nameInputRef = useRef<HTMLInputElement | null>(null);
    const contactInputRef = useRef<HTMLInputElement | null>(null);
    const reviewHeadingRef = useRef<HTMLHeadingElement | null>(null);

    useEffect(() => {
      if (draft) {
        reviewHeadingRef.current?.focus();
      }
    }, [draft]);

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const validation = validateEnquiryForm(name, contact);

      if (validation.name || validation.contact) {
        setErrors(validation);
        if (validation.name) {
          nameInputRef.current?.focus();
        } else if (validation.contact) {
          contactInputRef.current?.focus();
        }
        return;
      }

      setErrors({});
      setDraft(buildEnquiryDraft(name, contact, category, message));
    };

    const handleEditDetails = () => {
      setDraft(null);
      setErrors({});
      window.requestAnimationFrame(() => {
        nameInputRef.current?.focus();
      });
    };

    return (
      <section
        id="contact"
        ref={ref}
        className="b3d-overlay b3d-s12"
        aria-label="Contact Dharti Industries and Our Clients"
        aria-hidden="true"
      >
        <div className="b3d-contact-scroll">
          <div className="b3d-contact-shell">
            {/* Upper Band — First: Contact Us */}
            <div className="b3d-contact-band">
              <div className="b3d-contact-intro">
                <div className="b3d-kicker">Contact Us · Gondal</div>
                <h2
                  className="b3d-contact-title"
                  tabIndex={-1}
                  data-chapter-heading="11"
                >
                  Write to the plant.
                </h2>
                <p className="b3d-contact-body">
                  Reach Dharti Industries directly for 1 L PET bottles, 5 L or
                  15 L jerry cans, and 15 L or 15 kg tins across Gujarat.
                </p>

                <div className="b3d-contact-details">
                  <a className="b3d-contact-detail-link" href={PLANT_PHONE_HREF}>
                    {PLANT_PHONE_DISPLAY}
                  </a>
                  <span className="b3d-contact-dot" aria-hidden="true">
                    ·
                  </span>
                  <a className="b3d-contact-detail-link" href={PLANT_EMAIL_HREF}>
                    {PLANT_EMAIL}
                  </a>
                </div>
                <p className="b3d-contact-address">
                  NH-8-B, Opp. New Market Yard, Gondal, Gujarat 360311
                </p>
              </div>

              <div className="b3d-contact-sheet">
                {draft ? (
                  <div className="b3d-form-success" role="status" aria-live="polite">
                    <div className="b3d-form-success-head">
                      <span className="b3d-form-success-mark" aria-hidden="true">
                        <svg viewBox="0 0 24 24" focusable="false">
                          <path
                            fill="currentColor"
                            d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
                          />
                        </svg>
                      </span>
                      <div>
                        <h3
                          ref={reviewHeadingRef}
                          tabIndex={-1}
                          className="b3d-form-success-title"
                        >
                          Review your enquiry
                        </h3>
                        <p className="b3d-form-success-sub">
                          Nothing has been sent yet · Choose WhatsApp or Email below
                        </p>
                      </div>
                    </div>

                    <div className="b3d-form-success-note">
                      <p className="b3d-form-review-meta">
                        <strong>{draft.name}</strong> · {draft.category} ·{' '}
                        {draft.contact}
                      </p>
                      {draft.message ? (
                        <p className="b3d-form-review-msg">
                          &ldquo;{draft.message}&rdquo;
                        </p>
                      ) : null}
                    </div>

                    <div className="b3d-form-actions">
                      <a
                        className="b3d-copy-btn b3d-cta b3d-form-submit"
                        href={draft.whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                          <path
                            fill="currentColor"
                            d="M20 2H4C2.9 2 2 2.9 2 4v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"
                          />
                        </svg>
                        Open WhatsApp Draft
                      </a>
                      <a
                        className="b3d-copy-btn-outline b3d-cta b3d-form-alt"
                        href={draft.emailHref}
                      >
                        Open Email Draft
                      </a>
                      <button
                        type="button"
                        className="b3d-form-reset"
                        onClick={handleEditDetails}
                      >
                        Edit details
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    className="b3d-contact-form"
                    onSubmit={handleSubmit}
                    noValidate
                  >
                    <div
                      className="b3d-enquiry-tabs"
                      role="group"
                      aria-label="Enquiry type"
                    >
                      {ENQUIRY_CATEGORIES.map((item) => {
                        const active = category === item;
                        return (
                          <button
                            key={item}
                            type="button"
                            className={`b3d-enquiry-tab${active ? ' is-active' : ''}`}
                            aria-pressed={active}
                            onClick={() => setCategory(item)}
                          >
                            {item}
                          </button>
                        );
                      })}
                    </div>

                    <div className="b3d-form-row">
                      <div className="b3d-field">
                        <label htmlFor="dharti-contact-name" className="b3d-label">
                          Your Name
                        </label>
                        <input
                          ref={nameInputRef}
                          id="dharti-contact-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          placeholder="Full name or business"
                          value={name}
                          aria-invalid={errors.name ? 'true' : 'false'}
                          aria-describedby={
                            errors.name ? 'dharti-contact-name-error' : undefined
                          }
                          onChange={(e) => {
                            setName(e.target.value);
                            if (errors.name) {
                              setErrors((prev) => ({ ...prev, name: undefined }));
                            }
                          }}
                          required
                        />
                        {errors.name ? (
                          <p
                            id="dharti-contact-name-error"
                            className="b3d-field-error"
                            role="alert"
                          >
                            {errors.name}
                          </p>
                        ) : null}
                      </div>

                      <div className="b3d-field">
                        <label htmlFor="dharti-contact-info" className="b3d-label">
                          Phone or Email
                        </label>
                        <input
                          ref={contactInputRef}
                          id="dharti-contact-info"
                          name="contact"
                          type="text"
                          autoComplete="tel"
                          placeholder="+91 98765 43210 or email"
                          value={contact}
                          aria-invalid={errors.contact ? 'true' : 'false'}
                          aria-describedby={
                            errors.contact ? 'dharti-contact-info-error' : undefined
                          }
                          onChange={(e) => {
                            setContact(e.target.value);
                            if (errors.contact) {
                              setErrors((prev) => ({ ...prev, contact: undefined }));
                            }
                          }}
                          required
                        />
                        {errors.contact ? (
                          <p
                            id="dharti-contact-info-error"
                            className="b3d-field-error"
                            role="alert"
                          >
                            {errors.contact}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="b3d-field">
                      <label htmlFor="dharti-contact-msg" className="b3d-label">
                        Pack, Quantity &amp; City
                      </label>
                      <textarea
                        id="dharti-contact-msg"
                        name="message"
                        rows={2}
                        placeholder="e.g. 15 L tin, 20 units, Rajkot..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                    </div>

                    <div className="b3d-form-actions">
                      <button
                        type="submit"
                        className="b3d-copy-btn b3d-cta b3d-form-submit"
                      >
                        Review enquiry
                      </button>
                      <a
                        className="b3d-copy-btn-outline b3d-cta b3d-form-alt"
                        href={PLANT_EMAIL_HREF}
                      >
                        Email Directly
                      </a>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Lower Band — Then: Our 3 Clients (Logos Only, No Descriptions) */}
            <div className="b3d-clients-band" aria-label="Our Clients">
              <div className="b3d-clients-header">
                <span className="b3d-clients-kicker">Our Clients</span>
              </div>

              <div className="b3d-clients-strip">
                {CLIENTS.map((client, idx) => (
                  <div key={client.id} className="b3d-client-slot-wrap">
                    {idx > 0 ? (
                      <div className="b3d-client-divider" aria-hidden="true" />
                    ) : null}
                    <div className="b3d-client-slot">
                      {!loadClients || failedLogos[client.id] ? (
                        <span className="b3d-client-fallback">{client.name}</span>
                      ) : (
                        <img
                          src={client.src}
                          alt={client.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          decoding="async"
                          className={`b3d-client-logo ${client.sizeClass}`}
                          onError={() =>
                            setFailedLogos((prev) => ({ ...prev, [client.id]: true }))
                          }
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }
);

export default ContactClientsStage;
