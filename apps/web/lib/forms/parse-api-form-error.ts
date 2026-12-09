type ZodFlattened = {
  formErrors?: string[];
  fieldErrors?: Record<string, string[] | undefined>;
};

export function parseApiFormError(payload: {
  error?: string;
  details?: ZodFlattened;
}): { formError: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  const flattened = payload.details;

  if (flattened?.fieldErrors) {
    for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
      const first = messages?.[0];
      if (first) fieldErrors[key] = first;
    }
  }

  const formError =
    payload.error ??
    flattened?.formErrors?.[0] ??
    (Object.keys(fieldErrors).length > 0 ? "Please fix the highlighted fields." : "Something went wrong. Please try again.");

  return { formError, fieldErrors };
}
