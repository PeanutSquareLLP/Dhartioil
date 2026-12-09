"use client";

import { useState } from "react";
import type { Control, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { Controller, useWatch } from "react-hook-form";
import { PublishStatus } from "@repo/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Check, X } from "lucide-react";
import type { PostFormValues } from "./post.schema";

const STATUS_OPTIONS: { value: PublishStatus; label: string; description: string }[] = [
  { value: PublishStatus.DRAFT, label: "Draft", description: "Not ready to publish." },
  { value: PublishStatus.PENDING, label: "Pending", description: "Waiting for review before publishing." },
  { value: PublishStatus.PRIVATE, label: "Private", description: "Only visible to site admins and editors." },
  { value: PublishStatus.SCHEDULED, label: "Scheduled", description: "Publish automatically on a chosen date." },
  { value: PublishStatus.PUBLISHED, label: "Published", description: "Visible to everyone." },
];

function toDatetimeLocalValue(d: Date | string | null | undefined): string {
  if (!d) return "";
  const x = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(x.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

function fromDatetimeLocalValue(s: string): Date | null {
  if (!s.trim()) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function statusLabel(status: PublishStatus): string {
  switch (status) {
    case PublishStatus.DRAFT:
      return "Draft";
    case PublishStatus.PENDING:
      return "Pending";
    case PublishStatus.PRIVATE:
      return "Private";
    case PublishStatus.SCHEDULED:
      return "Scheduled";
    case PublishStatus.PUBLISHED:
      return "Published";
    case PublishStatus.ARCHIVED:
      return "Archived";
    default:
      return status;
  }
}

type Props = {
  control: Control<PostFormValues>;
  setValue: UseFormSetValue<PostFormValues>;
  register: UseFormRegister<PostFormValues>;
};

export function PostStatusVisibilityPanel({ control, setValue, register }: Props) {
  const status = useWatch({ control, name: "status" });
  const passwordProtected = useWatch({ control, name: "passwordProtected" });
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label>Status</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 font-normal">
              {status === PublishStatus.PUBLISHED ? (
                <Check className="h-3.5 w-3.5 text-sky-600" aria-hidden />
              ) : null}
              <span>{statusLabel(status)}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[min(100vw-2rem,22rem)] space-y-4 p-4" align="end">
            <div className="flex items-start justify-between gap-2 border-b pb-2">
              <span className="text-sm font-semibold">Status &amp; visibility</span>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setOpen(false)} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <fieldset className="space-y-3">
                  <legend className="sr-only">Publication status</legend>
                  {STATUS_OPTIONS.map((opt) => (
                    <label key={opt.value} className="flex cursor-pointer gap-2 rounded-md border border-transparent p-1.5 hover:bg-muted/60">
                      <input
                        type="radio"
                        className="mt-1"
                        checked={field.value === opt.value}
                        onChange={() => {
                          field.onChange(opt.value);
                          if (opt.value !== PublishStatus.SCHEDULED) {
                            setValue("scheduledPublishAt", null, { shouldValidate: true, shouldDirty: true });
                          }
                        }}
                      />
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="text-sm font-medium leading-none">{opt.label}</span>
                        <span className="block text-xs text-muted-foreground">{opt.description}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
            />

            {status === PublishStatus.SCHEDULED ? (
              <div className="space-y-1.5">
                <Label htmlFor="wb-scheduled-at" className="text-xs">
                  Publish on
                </Label>
                <Controller
                  name="scheduledPublishAt"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="wb-scheduled-at"
                      type="datetime-local"
                      value={toDatetimeLocalValue(field.value as Date | string | null | undefined)}
                      onChange={(e) => {
                        const d = fromDatetimeLocalValue(e.target.value);
                        field.onChange(d);
                      }}
                    />
                  )}
                />
              </div>
            ) : null}

            <div className="space-y-3 border-t pt-3">
              <Controller
                name="passwordProtected"
                control={control}
                render={({ field }) => (
                  <label className="flex cursor-pointer gap-2 rounded-md border border-transparent p-1.5 hover:bg-muted/60">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={Boolean(field.value)}
                      onChange={(e) => {
                        field.onChange(e.target.checked);
                        if (!e.target.checked) {
                          setValue("visibilityPassword", "", { shouldDirty: true });
                        }
                      }}
                    />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="text-sm font-medium leading-none">Password protected</span>
                      <span className="block text-xs text-muted-foreground">Only visible to those who know the password.</span>
                    </span>
                  </label>
                )}
              />
              {passwordProtected ? (
                <div className="space-y-1.5 pl-6">
                  <Label htmlFor="wb-vis-pw" className="text-xs">
                    Password <span className="font-normal text-muted-foreground">(leave blank to keep current)</span>
                  </Label>
                  <Input id="wb-vis-pw" type="password" autoComplete="new-password" placeholder="New password" {...register("visibilityPassword")} />
                </div>
              ) : null}

              <Controller
                name="isSticky"
                control={control}
                render={({ field }) => (
                  <label className="flex cursor-pointer gap-2 rounded-md border border-transparent p-1.5 hover:bg-muted/60">
                    <input type="checkbox" className="mt-1" checked={Boolean(field.value)} onChange={(e) => field.onChange(e.target.checked)} />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="text-sm font-medium leading-none">Sticky</span>
                      <span className="block text-xs text-muted-foreground">Pin this post to the top of the blog.</span>
                    </span>
                  </label>
                )}
              />
            </div>

            <div className="border-t pt-3">
              <p className="mb-2 text-xs text-muted-foreground">Admin</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => {
                  setValue("status", PublishStatus.ARCHIVED, { shouldDirty: true, shouldValidate: true });
                  setOpen(false);
                }}
              >
                Move to archived
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="font-normal">
          {status === PublishStatus.PUBLISHED ? <Check className="mr-1 inline h-3 w-3 text-sky-600" aria-hidden /> : null}
          {statusLabel(status)}
        </Badge>
      </div>
    </div>
  );
}
