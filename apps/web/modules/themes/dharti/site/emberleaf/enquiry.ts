export type EnquiryCategory = 'Home' | 'Kitchen & Catering' | 'Bulk & Trade';

export const ENQUIRY_CATEGORIES: ReadonlyArray<EnquiryCategory> = [
  'Home',
  'Kitchen & Catering',
  'Bulk & Trade',
];

export const WHATSAPP_PHONE = '919879578484';
export const PLANT_EMAIL = 'dharti_industries22@yahoo.co.in';
export const PLANT_PHONE_DISPLAY = '+91 98795 78484';
export const PLANT_PHONE_HREF = 'tel:+919879578484';
export const PLANT_EMAIL_HREF = `mailto:${PLANT_EMAIL}`;

export interface EnquiryFieldErrors {
  name?: string;
  contact?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const PHONE_ALLOWED_CHARS_RE = /^[+\d\s().-]+$/;

/**
 * Validates that a contact string is either a plausible email address
 * or a phone number with 10 to 15 digits (Indian mobile, landline with STD, or international).
 */
export function isValidPhoneOrEmail(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  if (EMAIL_RE.test(value)) return true;

  if (!PHONE_ALLOWED_CHARS_RE.test(value)) return false;
  // Reject strings like "---" or "+()" with no real phone structure
  if (value.indexOf('+') > 0) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function validateEnquiryForm(
  rawName: string,
  rawContact: string
): EnquiryFieldErrors {
  const errors: EnquiryFieldErrors = {};
  const cleanName = rawName.trim();
  const cleanContact = rawContact.trim();

  if (cleanName.length < 2) {
    errors.name = 'Please enter your name or business name.';
  }

  if (!cleanContact) {
    errors.contact = 'Please enter a valid phone number or email address.';
  } else if (!isValidPhoneOrEmail(cleanContact)) {
    errors.contact =
      'Enter a 10-digit phone number (e.g. +91 98765 43210) or a valid email address.';
  }

  return errors;
}

export interface EnquiryDraft {
  name: string;
  contact: string;
  category: EnquiryCategory;
  message: string;
  whatsappHref: string;
  emailHref: string;
}

export function buildEnquiryDraft(
  rawName: string,
  rawContact: string,
  category: EnquiryCategory,
  rawMessage: string
): EnquiryDraft {
  const name = rawName.trim();
  const contact = rawContact.trim();
  const message = rawMessage.trim();

  const lines = [
    'Hello Dharti Industries,',
    '',
    `Name: ${name}`,
    `Contact: ${contact}`,
    `Enquiry Type: ${category}`,
    message
      ? `Message: ${message}`
      : 'Message: Please share pack availability and pricing (1 L PET bottle / 5 L or 15 L jerry can / 15 L or 15 kg tin).',
  ];
  const bodyText = lines.join('\n');
  const whatsappHref = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(bodyText)}`;
  const emailSubject = `Bhumi Groundnut Oil Enquiry (${category}) — ${name}`;
  const emailHref = `mailto:${PLANT_EMAIL}?subject=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(bodyText)}`;

  return {
    name,
    contact,
    category,
    message,
    whatsappHref,
    emailHref,
  };
}
