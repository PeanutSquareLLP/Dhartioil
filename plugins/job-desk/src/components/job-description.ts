export function jobDescriptionToPlainText(description: string): string {
  return description
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function jobDescriptionIsHtml(description: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(description);
}
