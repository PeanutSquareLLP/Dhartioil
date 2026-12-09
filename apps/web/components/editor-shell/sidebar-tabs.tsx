"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SidebarTab = { id: string; label: string; icon?: ReactNode };

type Props = {
  tabs: SidebarTab[];
  active: string;
  onChange: (id: string) => void;
};

export function SidebarTabs({ tabs, active, onChange }: Props) {
  return (
    <div className="flex border-b bg-background">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cn(
            "flex flex-1 flex-col items-center gap-0.5 border-b-2 border-transparent px-2 py-2 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground",
            active === t.id && "border-primary text-foreground",
          )}
        >
          {t.icon ? <span className="[&_svg]:h-4 [&_svg]:w-4">{t.icon}</span> : null}
          {t.label}
        </button>
      ))}
    </div>
  );
}
