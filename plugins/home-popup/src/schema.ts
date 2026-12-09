import { z } from "zod";
import {
  HOME_POPUP_FORM_STEP_INDEX,
  HOME_POPUP_MAX_OPTIONS_PER_STEP,
  HOME_POPUP_MIN_OPTIONS_PER_STEP,
  HOME_POPUP_STEP_COUNT,
  HOME_POPUP_TAB_OPTION_COUNTS,
  HOME_POPUP_TAB_STEP_COUNT,
  type HomePopupOption,
  type HomePopupSettingsInput,
  type HomePopupStep,
  type PopupSelection,
} from "./types";

export function isHomePopupFormStep(stepIndex: number): boolean {
  return stepIndex === HOME_POPUP_FORM_STEP_INDEX;
}

export function getHomePopupTabSteps(steps: HomePopupStep[]): HomePopupStep[] {
  return steps.slice(0, HOME_POPUP_TAB_STEP_COUNT);
}

export const homePopupOptionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1, "Label is required").max(200),
});

export const homePopupStepSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  options: z.array(homePopupOptionSchema).max(HOME_POPUP_MAX_OPTIONS_PER_STEP),
});

export const homePopupStepsSchema = z
  .array(homePopupStepSchema)
  .length(HOME_POPUP_STEP_COUNT)
  .superRefine((steps, ctx) => {
    steps.forEach((step, index) => {
      if (isHomePopupFormStep(index)) {
        return;
      }
      if (step.options.length < HOME_POPUP_MIN_OPTIONS_PER_STEP) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Step ${index + 1} must have at least one option`,
          path: [index, "options"],
        });
      }
    });
  });

export const homePopupSettingsSchema = z.object({
  enabled: z.boolean(),
  delaySeconds: z.number().int().min(0).max(300),
  showOncePerSession: z.boolean(),
  successTitle: z.string().trim().min(1).max(200),
  successMessage: z.string().trim().min(1).max(5000),
  consentLabel: z.string().trim().min(1).max(500),
  submitLabel: z.string().trim().min(1).max(80),
  steps: homePopupStepsSchema,
});

export const popupSelectionSchema = z.object({
  stepId: z.string().trim().min(1).max(80),
  optionId: z.string().trim().min(1).max(80),
  label: z.string().trim().max(200).optional(),
});

export const popupConsultationFormSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  email: z.string().trim().email("Please enter a valid email address").max(254),
  phone: z.string().trim().min(5, "Please enter a valid phone number").max(30),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "You must accept the terms to proceed" }),
  }),
  selections: z.array(popupSelectionSchema).default([]),
  website: z.string().optional(),
});

export function createDefaultHomePopupSettings(): HomePopupSettingsInput {
  const steps: HomePopupStep[] = [
    {
      id: "step-1",
      title: "What services do you need?",
      description: "Choose your primary goal to help us tailor our proposal.",
      options: [
        { id: "s1-opt-1", label: "Mobile App Development" },
        { id: "s1-opt-2", label: "Web Application" },
        { id: "s1-opt-3", label: "UI/UX Design" },
      ],
    },
    {
      id: "step-2",
      title: "What is your target timeline?",
      description: "When are you looking to launch?",
      options: [
        { id: "s2-opt-1", label: "Immediately (< 1 month)" },
        { id: "s2-opt-2", label: "1–3 Months" },
        { id: "s2-opt-3", label: "Flexible / Exploring" },
      ],
    },
    {
      id: "step-3",
      title: "What is your estimated budget?",
      description: "Helps us assemble the right delivery team.",
      options: [
        { id: "s3-opt-1", label: "< $10,000" },
        { id: "s3-opt-2", label: "$10,000 – $25,000" },
        { id: "s3-opt-3", label: "$25,000+" },
      ],
    },
    {
      id: "step-4",
      title: "Do you have existing designs or code?",
      description: "Select the option that best matches your project state.",
      options: [
        { id: "s4-opt-1", label: "Starting from scratch" },
        { id: "s4-opt-2", label: "We have wireframes / designs" },
        { id: "s4-opt-3", label: "Existing codebase ready for scaling" },
      ],
    },
    {
      id: "step-5",
      title: "Get Your Custom Estimate",
      description: "Leave your details and our team will get back to you within 24 hours.",
      options: [],
    },
  ];

  return {
    enabled: true,
    delaySeconds: 15,
    showOncePerSession: true,
    successTitle: "Thank you for reaching out!",
    successMessage: "We've received your request and will contact you within 24 hours.",
    consentLabel: "I agree to receive communications regarding my project consultation.",
    submitLabel: "Request Proposal",
    steps,
  };
}
