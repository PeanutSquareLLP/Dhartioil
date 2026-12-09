export const HOME_POPUP_STYLES = `
/* Homepage multi-step popup
   z-index scale: header 1000, offcanvas 9999, popup overlay 10000, popup modal 10001 */
.home-popup-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgba(0, 114, 188, 0.55);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.home-popup-modal {
  position: fixed;
  left: 50%;
  top: 50%;
  z-index: 10001;
  width: min(720px, calc(100vw - 24px));
  max-height: min(92vh, 860px);
  transform: translate(-50%, -50%);
  overflow: hidden;
  padding: 0;
  border: 0;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-radius: 24px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.18);
  font-family: inherit;
}

.home-popup-modal__close {
  align-items: center;
  background: rgba(0, 114, 188, 0.1);
  border: 0;
  border-radius: 999px;
  color: #0072bc;
  cursor: pointer;
  display: inline-flex;
  height: 30px;
  justify-content: center;
  position: absolute;
  right: 11px;
  top: 12px;
  transition: background-color 0.2s ease, color 0.2s ease;
  width: 30px;
  z-index: 2;
}

.home-popup-modal__close:hover {
  background: rgba(0, 114, 188, 0.18);
  color: #005a96;
}

.home-popup-modal__close:focus-visible {
  outline: 2px solid rgba(0, 114, 188, 0.35);
  outline-offset: 2px;
}

.home-popup-modal .home-popup-modal__inner {
  display: flex;
  flex-direction: column;
  max-height: min(88vh, 860px);
}

.home-popup-modal__header {
  padding: 24px 48px 0 24px;
  text-align: left;
}

.home-popup-modal__title {
  color: #1a1a1a;
  font-size: clamp(1.25rem, 2vw, 1.5rem);
  font-weight: 700;
  line-height: 1.3;
  margin-top: 12px;
}

.home-popup-modal__description {
  color: #5f5f5f;
  font-size: 0.95rem;
  line-height: 1.5;
  margin-top: 8px;
}

.home-popup-modal__body {
  flex: 1;
  overflow: auto;
  padding: 16px 24px 8px;
}

.home-popup-modal__footer {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  padding: 12px 24px 24px;
  border-top: 1px solid rgba(0, 114, 188, 0.12);
}

.home-popup-modal__error {
  color: #b42318;
  font-size: 0.875rem;
  margin: 0 24px 8px;
}

.home-popup-progress__track {
  background: rgba(0, 114, 188, 0.12);
  border-radius: 999px;
  height: 6px;
  overflow: hidden;
}

.home-popup-progress__bar {
  background: linear-gradient(90deg, #0072bc, #8d5f82);
  border-radius: 999px;
  height: 100%;
  transition: width 0.28s ease;
}

.home-popup-progress__label {
  color: #0072bc;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  margin-top: 8px;
  text-transform: uppercase;
}

.home-popup-options {
  display: grid;
  gap: 12px;
}

.home-popup-options--cols-1 {
  grid-template-columns: 1fr;
}

.home-popup-options--cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.home-popup-options--cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

@media (max-width: 640px) {
  .home-popup-options--cols-2,
  .home-popup-options--cols-3,
  .home-popup-options--cols-4,
  .home-popup-options--cols-many {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 641px) {
  .home-popup-options--cols-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .home-popup-options--cols-many {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.home-popup-option {
  background: rgba(255, 255, 255, 0.8);
  border: 2px solid rgba(0, 114, 188, 0.15);
  border-radius: 16px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow: hidden;
  padding: 8px;
  text-align: left;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.home-popup-option:hover {
  border-color: rgba(0, 114, 188, 0.45);
  transform: translateY(-1px);
}

.home-popup-option--active {
  background: rgba(0, 114, 188, 0.08);
  border-color: #0072bc;
  box-shadow: 0 0 0 1px rgba(0, 114, 188, 0.2);
}

.home-popup-option--text {
  align-items: center;
  justify-content: center;
  min-height: 56px;
  padding: 14px 16px;
}

.home-popup-option--text .home-popup-option__label {
  font-size: 0.9375rem;
  padding: 0;
  text-align: center;
  width: 100%;
}

.home-popup-option__label {
  color: #2b2b2b;
  font-size: 0.875rem;
  font-weight: 600;
  padding: 0 4px 4px;
}

.home-popup-final {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.home-popup-final__fields {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 640px) {
  .home-popup-final__fields {
    grid-template-columns: 1fr;
  }
}

.home-popup-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.home-popup-field label {
  color: #3f3f3f;
  font-size: 0.8125rem;
  font-weight: 600;
}

.home-popup-field input {
  background: #fff;
  border: 1px solid rgba(0, 114, 188, 0.22);
  border-radius: 10px;
  color: #1a1a1a;
  font-size: 0.9375rem;
  padding: 10px 12px;
  width: 100%;
}

.home-popup-field input:focus {
  border-color: #0072bc;
  outline: 2px solid rgba(0, 114, 188, 0.15);
  outline-offset: 0;
}

.home-popup-field__error {
  color: #b42318;
  font-size: 0.75rem;
}

.home-popup-consent {
  align-items: flex-start;
  color: #3f3f3f;
  display: flex;
  font-size: 0.875rem;
  gap: 10px;
  line-height: 1.45;
}

.home-popup-consent input {
  accent-color: #0072bc;
  margin-top: 3px;
}

.home-popup-nav {
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.9375rem;
  font-weight: 600;
  min-width: 120px;
  padding: 12px 20px;
  transition: background-color 0.2s ease, opacity 0.2s ease;
}

.home-popup-nav:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.home-popup-nav--secondary {
  background: transparent;
  border: 1px solid rgba(0, 114, 188, 0.25);
  color: #0072bc;
}

.home-popup-nav--primary {
  background: #0072bc;
  border: 1px solid #0072bc;
  color: #fff;
  margin-left: auto;
}

.home-popup-nav--primary:hover:not(:disabled) {
  background: #005a96;
  border-color: #005a96;
}

.home-popup-success {
  padding: 40px 32px;
  text-align: center;
}

.home-popup-success__icon {
  align-items: center;
  background: rgba(0, 114, 188, 0.12);
  border-radius: 999px;
  color: #0072bc;
  display: inline-flex;
  height: 56px;
  justify-content: center;
  margin-bottom: 16px;
  width: 56px;
}

.home-popup-success__title {
  color: #1a1a1a;
  font-size: 1.375rem;
  font-weight: 700;
  margin-bottom: 8px;
}

.home-popup-success__message {
  color: #5f5f5f;
  font-size: 0.95rem;
  line-height: 1.6;
}

.home-popup-honeypot {
  border: 0;
  clip: rect(0 0 0 0);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  white-space: nowrap;
  width: 1px;
}
`;
