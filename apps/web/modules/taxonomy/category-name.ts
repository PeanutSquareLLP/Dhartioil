const CATEGORY_NAME_PATTERN = /^[\p{L}\p{N}_]+$/u;

export const CATEGORY_NAME_RULE = "Use letters, numbers, and underscores only.";

/** Empty string is invalid. Letters include accented letters. Spaces, punctuation, and symbols are not allowed. */
export function categoryNameError(name: string): string | null {
  const value = name.trim();
  if (!value) return "Name is required";
  if (value.length > 200) return "Name is too long";
  if (!CATEGORY_NAME_PATTERN.test(value)) return CATEGORY_NAME_RULE;
  return null;
}
