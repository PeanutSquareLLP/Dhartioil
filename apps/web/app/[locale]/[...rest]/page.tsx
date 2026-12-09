import { notFound } from "next/navigation";

/** Paths with no matching page still render the locale 404, not the root fallback. */
export default function UnmatchedPublicPage() {
  notFound();
}
