"use client";

import { ImageOff, Mail } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { CONFIRMATION_EMAIL_LAYOUT } from "@/lib/forms/confirmation-email-layout";
import { stripActiveMarkup } from "@/lib/sanitize-html-dom";

export type ConfirmationEmailTemplatePreviewProps = {
  subject: string;
  title: string;
  headerImageUrl: string | null;
  htmlBody: string;
  /** True when a URL was entered but could not be resolved to a public asset path */
  headerImageInvalid?: boolean;
};

function safePreviewHtml(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return stripActiveMarkup(doc);
}

function PreviewHeaderBanner({
  src,
  invalid,
}: {
  src: string | null;
  invalid?: boolean;
}) {
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setLoadFailed(false);
  }, [src]);

  if (!src || loadFailed || invalid) {
    return (
      <div
        className="flex aspect-[2.5/1] w-full flex-col items-center justify-center gap-2 border-b border-dashed bg-muted/20 px-4 text-center text-xs text-muted-foreground"
        role="img"
        aria-label={invalid ? "Invalid header image URL" : "No header image"}
      >
        <ImageOff className="size-5 opacity-60" aria-hidden />
        <span>
          {invalid
            ? "Image unavailable — use /uploads/… from the media library or set SITE_URL for production emails"
            : loadFailed
              ? "Image could not be loaded"
              : "No header image"}
        </span>
      </div>
    );
  }

  return (
    <div className="relative aspect-[2.5/1] w-full bg-muted/30">
      {/* eslint-disable-next-line @next/next/no-img-element -- email preview must mirror client img behavior */}
      <img
        src={src}
        alt=""
        className="h-full w-full object-cover"
        onError={() => setLoadFailed(true)}
      />
    </div>
  );
}

export function ConfirmationEmailTemplatePreview({
  subject,
  title,
  headerImageUrl,
  htmlBody,
  headerImageInvalid,
}: ConfirmationEmailTemplatePreviewProps) {
  const { canvasBackground, titleColor, bodyColor } = CONFIRMATION_EMAIL_LAYOUT;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Mail className="size-4 text-muted-foreground" aria-hidden />
          Live preview
        </div>
        <Badge variant="secondary" className="text-[10px] font-normal">
          Sample data
        </Badge>
      </div>

      <div className="rounded-lg border bg-card/50 px-3 py-2">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Subject</p>
        <p className="truncate text-sm text-foreground" title={subject}>
          {subject || "—"}
        </p>
      </div>

      <div
        className="overflow-hidden rounded-xl border shadow-sm"
        style={{ backgroundColor: canvasBackground }}
      >
        <div className="flex min-h-[280px] items-start justify-center p-4 sm:p-6">
          <article className="w-full max-w-[600px] overflow-hidden rounded-xl border border-black/5 bg-white shadow-md">
            <PreviewHeaderBanner src={headerImageUrl} invalid={headerImageInvalid} />

            <div className="px-6 py-5 sm:px-8 sm:py-6">
              <h1
                className="mb-4 text-[22px] font-semibold leading-tight tracking-tight"
                style={{ color: titleColor }}
              >
                {title || "—"}
              </h1>
              {htmlBody ? (
                <div
                  className="confirmation-email-preview-body max-w-none text-[15px] leading-relaxed [&_a]:text-[#0072bc] [&_a]:underline [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#0072bc] [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#0072bc] [&_img]:my-3 [&_img]:block [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-md [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_u]:underline [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
                  style={{ color: bodyColor }}
                  dangerouslySetInnerHTML={{ __html: safePreviewHtml(htmlBody) }}
                />
              ) : (
                <p className="text-[15px] italic text-muted-foreground">No message content yet.</p>
              )}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
