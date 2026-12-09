"use client";

import { CheckCircle2, ChevronDown, CircleAlert, CircleHelp, CircleX } from "lucide-react";
import { useState } from "react";
import type { CheckSection, CheckStatus } from "@repo/seo-workbench";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function statusIcon(status: CheckStatus) {
  if (status === "pass") return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />;
  if (status === "warn") return <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />;
  return <CircleX className="h-4 w-4 shrink-0 text-red-600" aria-hidden />;
}

function sectionLabel(badge: "good" | "errors" | "mixed") {
  if (badge === "good") return { text: "All Good", className: "border-emerald-200 bg-emerald-50 text-emerald-800" };
  if (badge === "errors") return { text: "Errors", className: "border-red-200 bg-red-50 text-red-800" };
  return { text: "Improve", className: "border-amber-200 bg-amber-50 text-amber-900" };
}

type Props = {
  section: CheckSection;
  badge: "good" | "errors" | "mixed";
  defaultOpen?: boolean;
};

export function ChecklistAccordion({ section, badge, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const pill = sectionLabel(badge);
  return (
    <div className="border-b border-border">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left text-base font-medium hover:bg-muted/50"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <Badge variant="outline" className={cn("shrink-0 text-xs font-normal", pill.className)}>
            {pill.text}
          </Badge>
          <span className="truncate">{section.title}</span>
        </span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <ul className="space-y-2 border-t border-border/60 bg-muted/10 px-3 py-3">
          {section.items.map((item) => (
            <li key={item.id} className="flex items-start gap-2 text-sm leading-snug text-foreground/90">
              <span className="mt-0.5 shrink-0">{statusIcon(item.status)}</span>
              <span className="flex-1">{item.label}</span>
              <button type="button" className="shrink-0 text-muted-foreground hover:text-foreground" title="Help">
                <CircleHelp className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
