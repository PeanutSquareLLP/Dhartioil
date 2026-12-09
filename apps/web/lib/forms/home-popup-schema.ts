import { z } from "zod";

/** Total popup steps (4 option tabs + 1 contact form step). */
export const HOME_POPUP_STEP_COUNT = 5;
/** Steps 1–4: selectable option tabs. */
export const HOME_POPUP_TAB_STEP_COUNT = 4;
/** Zero-based index of the contact form step (step 5). */
export const HOME_POPUP_FORM_STEP_INDEX = HOME_POPUP_STEP_COUNT - 1;

export const HOME_POPUP_MIN_OPTIONS_PER_STEP = 1;
export const HOME_POPUP_MAX_OPTIONS_PER_STEP = 10;

/** Default option counts for tab steps 1–4 on new installs. */
export const HOME_POPUP_TAB_OPTION_COUNTS = [1, 2, 3, 4] as const;

export function isHomePopupFormStep(stepIndex: number): boolean {
  return stepIndex === HOME_POPUP_FORM_STEP_INDEX;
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

export type HomePopupOption = z.infer<typeof homePopupOptionSchema>;
export type HomePopupStep = z.infer<typeof homePopupStepSchema>;
export type HomePopupSettingsInput = z.infer<typeof homePopupSettingsSchema>;

export type HomePopupPublicConfig = HomePopupSettingsInput;

export const popupSelectionSchema = z.object({
  stepId: z.string().trim().min(1).max(80),
  optionId: z.string().trim().min(1).max(80),
  label: z.string().trim().max(200).optional(),
});

export type PopupSelection = z.infer<typeof popupSelectionSchema>;

function createDefaultOption(stepIndex: number, optionIndex: number): HomePopupOption {
  return {
    id: `step-${stepIndex + 1}-option-${optionIndex + 1}`,
    label: `Option ${optionIndex + 1}`,
  };
}

/** Create a new option row for the admin repeater (unique id). */
export function createHomePopupOption(stepIndex: number, optionIndex: number): HomePopupOption {
  return {
    id: `step-${stepIndex + 1}-option-${optionIndex + 1}-${Date.now().toString(36)}`,
    label: `Option ${optionIndex + 1}`,
  };
}

function normalizeOption(value: unknown, stepIndex: number, optionIndex: number): HomePopupOption {
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const id =
      typeof record.id === "string" && record.id.trim()
        ? record.id.trim()
        : `step-${stepIndex + 1}-option-${optionIndex + 1}`;
    const labelCandidate =
      typeof record.label === "string"
        ? record.label.trim()
        : typeof record.imageAlt === "string"
          ? record.imageAlt.trim()
          : "";
    return {
      id,
      label: labelCandidate || `Option ${optionIndex + 1}`,
    };
  }

  return createDefaultOption(stepIndex, optionIndex);
}

function normalizeStep(value: unknown, stepIndex: number): HomePopupStep {
  const defaults = createDefaultStep(stepIndex);

  if (typeof value !== "object" || value === null) {
    return defaults;
  }

  const record = value as Record<string, unknown>;

  if (isHomePopupFormStep(stepIndex)) {
    return {
      id:
        typeof record.id === "string" && record.id.trim()
          ? record.id.trim()
          : defaults.id,
      title:
        typeof record.title === "string" && record.title.trim()
          ? record.title.trim()
          : defaults.title,
      description:
        typeof record.description === "string" ? record.description.trim() : defaults.description,
      options: [],
    };
  }

  const rawOptions = Array.isArray(record.options) ? record.options : [];
  let options = rawOptions.map((item, optionIndex) =>
    normalizeOption(item, stepIndex, optionIndex),
  );

  if (options.length < HOME_POPUP_MIN_OPTIONS_PER_STEP) {
    options = defaults.options;
  }

  if (options.length > HOME_POPUP_MAX_OPTIONS_PER_STEP) {
    options = options.slice(0, HOME_POPUP_MAX_OPTIONS_PER_STEP);
  }

  return {
    id:
      typeof record.id === "string" && record.id.trim()
        ? record.id.trim()
        : defaults.id,
    title:
      typeof record.title === "string" && record.title.trim()
        ? record.title.trim()
        : defaults.title,
    description:
      typeof record.description === "string" ? record.description.trim() : defaults.description,
    options,
  };
}

function normalizeSteps(value: unknown): HomePopupStep[] {
  const defaults = createDefaultHomePopupSettings().steps;
  if (!Array.isArray(value)) return defaults;
  return Array.from({ length: HOME_POPUP_STEP_COUNT }, (_, index) =>
    normalizeStep(value[index], index),
  );
}

function createDefaultStep(stepIndex: number): HomePopupStep {
  if (isHomePopupFormStep(stepIndex)) {
    return {
      id: `step-${stepIndex + 1}`,
      title: "Your details",
      description: "Tell us how to reach you and submit your request.",
      options: [],
    };
  }

  const optionCount = HOME_POPUP_TAB_OPTION_COUNTS[stepIndex] ?? 1;
  return {
    id: `step-${stepIndex + 1}`,
    title: `Step ${stepIndex + 1}`,
    description: `Select one of the ${optionCount} option${optionCount === 1 ? "" : "s"} below.`,
    options: Array.from({ length: optionCount }, (_, i) => createDefaultOption(stepIndex, i)),
  };
}

export function createDefaultHomePopupSettings(): HomePopupSettingsInput {
  return {
    enabled: false,
    delaySeconds: 10,
    showOncePerSession: false,
    successTitle: "Thank you!",
    successMessage:
      "We received your responses and will be in touch shortly. Our team appreciates you taking the time to share your preferences.",
    consentLabel: "I agree to be contacted about my request.",
    submitLabel: "Submit",
    steps: Array.from({ length: HOME_POPUP_STEP_COUNT }, (_, index) => createDefaultStep(index)),
  };
}

function coerceDelaySeconds(value: unknown): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) return 10;
  return Math.min(300, Math.max(0, Math.trunc(parsed)));
}

export function parseHomePopupSettings(value: unknown): HomePopupSettingsInput {
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const candidate = {
      enabled: record.enabled === true,
      delaySeconds: coerceDelaySeconds(record.delaySeconds),
      showOncePerSession: record.showOncePerSession === true,
      successTitle:
        typeof record.successTitle === "string" && record.successTitle.trim()
          ? record.successTitle.trim()
          : createDefaultHomePopupSettings().successTitle,
      successMessage:
        typeof record.successMessage === "string" && record.successMessage.trim()
          ? record.successMessage.trim()
          : createDefaultHomePopupSettings().successMessage,
      consentLabel:
        typeof record.consentLabel === "string" && record.consentLabel.trim()
          ? record.consentLabel.trim()
          : createDefaultHomePopupSettings().consentLabel,
      submitLabel:
        typeof record.submitLabel === "string" && record.submitLabel.trim()
          ? record.submitLabel.trim()
          : createDefaultHomePopupSettings().submitLabel,
      steps: normalizeSteps(record.steps),
    };

    const parsed = homePopupSettingsSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  return createDefaultHomePopupSettings();
}

export function parseHomePopupSteps(value: unknown): HomePopupStep[] {
  const parsed = homePopupStepsSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  return createDefaultHomePopupSettings().steps;
}

/** Tab steps only (steps 1–4) for option selection and submission payload. */
export function getHomePopupTabSteps(steps: HomePopupStep[]): HomePopupStep[] {
  return steps.slice(0, HOME_POPUP_TAB_STEP_COUNT);
}
