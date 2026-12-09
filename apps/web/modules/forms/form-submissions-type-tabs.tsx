"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  FORM_SUBMISSION_TYPE_LABELS,
  type FormSubmissionTypeFilter,
} from "@/lib/forms/form-submission-types";
import { cn } from "@/lib/utils";

export type FormSubmissionTypeCounts = {
  all: number;
  popup: number;
  consultation: number;
  career: number;
};

type TabDef = {
  value: FormSubmissionTypeFilter;
  label: string;
  count: number;
};

type Props = {
  active: FormSubmissionTypeFilter;
  counts: FormSubmissionTypeCounts;
};

function buildTabHref(searchParams: URLSearchParams, formType: FormSubmissionTypeFilter): string {
  const params = new URLSearchParams(searchParams.toString());
  if (formType === "all") {
    params.delete("formType");
  } else {
    params.set("formType", formType);
  }
  params.set("page", "1");
  const qs = params.toString();
  return qs ? `/admin/form-submissions?${qs}` : "/admin/form-submissions";
}

export function FormSubmissionsTypeTabs({ active, counts }: Props) {
  const searchParams = useSearchParams();

  const tabs: TabDef[] = [
    { value: "all", label: "All forms", count: counts.all },
    { value: "popup", label: FORM_SUBMISSION_TYPE_LABELS.popup, count: counts.popup },
    {
      value: "consultation",
      label: FORM_SUBMISSION_TYPE_LABELS.consultation,
      count: counts.consultation,
    },
    { value: "career", label: FORM_SUBMISSION_TYPE_LABELS.career, count: counts.career },
  ];

  return (
    <div className="overflow-x-auto border-b">
      <nav className="-mb-px flex min-w-max gap-1" aria-label="Form type">
        {tabs.map((tab) => {
          const isActive = active === tab.value;
          return (
            <Link
              key={tab.value}
              href={buildTabHref(searchParams, tab.value)}
              className={cn(
                "inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors",
                isActive
                  ? "border-[#0072bc] text-[#0072bc]"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs tabular-nums",
                  isActive ? "bg-[#0072bc]/10 text-[#0072bc]" : "bg-muted text-muted-foreground",
                )}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
