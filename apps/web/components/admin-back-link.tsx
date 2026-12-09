import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type AdminBackLinkProps = {
  href: string;
  /** Full label after the arrow, e.g. "Back to Posts". */
  label: string;
  className?: string;
};

/** Cookie Consent–style back control for admin create/edit screens. */
export function AdminBackLink({ href, label, className }: AdminBackLinkProps) {
  return (
    <Link
      href={href}
      className={
        className ??
        "mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      }
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {label}
    </Link>
  );
}
