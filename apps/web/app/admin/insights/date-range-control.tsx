"use client";

import { parseDate } from "@internationalized/date";
import { useState } from "react";

import { JollyDateRangePicker } from "@/components/ui/date-range-picker";

const MAX_RANGE_DAYS = 366;

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function rangeError(from: string, to: string, today: string): string | null {
  if (from > to) return "Start date must be on or before the end date.";
  if (to > today) return "End date can't be in the future.";
  const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  if (!Number.isFinite(span) || span < 1) return "Choose a valid date range.";
  if (span > MAX_RANGE_DAYS) return `Choose ${MAX_RANGE_DAYS} days or fewer.`;
  return null;
}

export function InsightsDateRange({ start, end, basePath }: { start: string; end: string; basePath: string }) {
  const today = todayIso();
  const [error, setError] = useState<string | undefined>();

  return (
    <JollyDateRangePicker
      aria-label="Custom date range"
      className="w-fit gap-1"
      value={{ start: parseDate(start), end: parseDate(end) }}
      maxValue={parseDate(today)}
      isInvalid={Boolean(error)}
      errorMessage={error}
      onChange={(range) => {
        if (!range?.start || !range?.end) return;
        const from = range.start.toString();
        const to = range.end.toString();
        const message = rangeError(from, to, today);
        setError(message ?? undefined);
        if (message || (from === start && to === end)) return;
        window.location.assign(`${basePath}?from=${from}&to=${to}`);
      }}
    />
  );
}
