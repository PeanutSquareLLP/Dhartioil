import { z } from "zod";

import { HOME_POPUP_TAB_STEP_COUNT, popupSelectionSchema } from "./home-popup-schema";

export const popupConsultationFormSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Valid email is required").max(254),
  phone: z.string().trim().min(1, "Phone number is required").max(40),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "You must agree to be contacted" }),
  }),
  selections: z
    .array(popupSelectionSchema)
    .length(
      HOME_POPUP_TAB_STEP_COUNT,
      `Complete all ${HOME_POPUP_TAB_STEP_COUNT} option tabs before submitting`,
    ),
  /** Honeypot — must be empty */
  website: z.string().optional(),
  /** reCAPTCHA token; required by the server only when reCAPTCHA is configured. */
  recaptchaToken: z.string().max(4000).optional(),
});

export type PopupConsultationFormInput = z.infer<typeof popupConsultationFormSchema>;
