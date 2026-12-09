"use client";

import Link from "next/link";
import { ChevronDown, ImageIcon, Type } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { AdminServerForm } from "@/components/admin-server-form";
import { MediaLibraryDialog } from "@/components/media-library/media-library-dialog";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  applyConfirmationPlaceholders,
  CONFIRMATION_EMAIL_PLACEHOLDERS,
  type FormConfirmationEmailTemplateData,
} from "@/lib/forms/confirmation-email-template";
import {
  normalizeStoredEmailAssetPath,
  resolveEmailAssetUrlForDelivery,
  resolveEmailHtmlBodyAssets,
} from "@/lib/forms/email-asset-url";
import { ConfirmationEmailClassicEditor } from "./confirmation-email-classic-editor";
import { ConfirmationEmailTemplatePreview } from "./confirmation-email-template-preview";
import { saveConfirmationEmailTemplateAction } from "./confirmation-email-template-actions";

type Props = {
  initial: FormConfirmationEmailTemplateData;
  persistEnabled?: boolean;
};

const PREVIEW_VARS = {
  name: "Jane Doe",
  email: "jane@example.com",
  phone: "+1 555 0100",
  subject: "Product supply enquiry",
  message: "We are looking for bulk 15L groundnut oil tins for our kitchen.",
  companyName: "Acme Industries",
};

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-5">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {description ? (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function ConfirmationEmailTemplateEditor({ initial, persistEnabled = true }: Props) {
  const [subject, setSubject] = useState(initial.subject);
  const [title, setTitle] = useState(initial.title);
  const [htmlBody, setHtmlBody] = useState(initial.htmlBody);
  const [textBody, setTextBody] = useState(initial.textBody);
  const [headerImageUrl, setHeaderImageUrl] = useState(initial.headerImageUrl ?? "");
  const [mediaOpen, setMediaOpen] = useState(false);
  const [plainTextOpen, setPlainTextOpen] = useState(false);

  const preview = useMemo(() => {
    const trimmedHeader = headerImageUrl.trim();
    const storedHeader = normalizeStoredEmailAssetPath(trimmedHeader || null);
    const resolvedHeader = resolveEmailAssetUrlForDelivery(storedHeader, {
      allowLoopback: true,
      preferHttps: true,
    });
    const placeholderHtml = applyConfirmationPlaceholders(htmlBody, PREVIEW_VARS);
    return {
      subject: applyConfirmationPlaceholders(subject, PREVIEW_VARS),
      title: applyConfirmationPlaceholders(title, PREVIEW_VARS),
      htmlBody: resolveEmailHtmlBodyAssets(placeholderHtml),
      headerImageUrl: resolvedHeader,
      headerImageInvalid: Boolean(trimmedHeader) && !storedHeader,
    };
  }, [subject, title, htmlBody, headerImageUrl]);

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(340px,440px)]">
      <aside className="order-1 space-y-4 xl:sticky xl:top-6 xl:order-2 xl:self-start">
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <ConfirmationEmailTemplatePreview
            subject={preview.subject}
            title={preview.title}
            headerImageUrl={preview.headerImageUrl}
            htmlBody={preview.htmlBody}
            headerImageInvalid={preview.headerImageInvalid}
          />
        </div>
      </aside>

      <div className="order-2 space-y-6 xl:order-1">
        {!persistEnabled ? (
          <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
            Saving is disabled until the database and Prisma client are ready. Fix the warnings above, then
            refresh this page.
          </p>
        ) : null}

        <AdminServerForm
          action={saveConfirmationEmailTemplateAction}
          successToast="Email template saved"
          className="space-y-6"
        >
          <SectionCard
            title="Title"
            description="Main heading shown below the header image. Supports placeholders like {{name}}."
          >
            <div className="space-y-2">
              <Label htmlFor="template-title" className="sr-only">
                Email title
              </Label>
              <Input
                id="template-title"
                name="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Thank you, {{name}}!"
                required
                disabled={!persistEnabled}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Header image"
            description="Optional banner at the top of the email. Choose from the media library or paste a URL."
          >
            <div className="flex flex-wrap gap-2">
              <Input
                id="template-header-image"
                name="headerImageUrl"
                value={headerImageUrl}
                onChange={(e) => {
                  const next = e.target.value;
                  const normalized = normalizeStoredEmailAssetPath(next);
                  setHeaderImageUrl(normalized ?? next);
                }}
                placeholder="/uploads/… or https://…"
                className="min-w-[200px] flex-1"
                disabled={!persistEnabled}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMediaOpen(true)}
                disabled={!persistEnabled}
              >
                <ImageIcon className="mr-1.5 size-4" aria-hidden />
                Choose image
              </Button>
              {headerImageUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setHeaderImageUrl("")}
                  disabled={!persistEnabled}
                >
                  Remove
                </Button>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard
            title="Description / message content"
            description="Design the email body visually. Formatting, links, lists, colors, and inline images are supported."
          >
            <ConfirmationEmailClassicEditor
              id="template-html"
              name="htmlBody"
              value={htmlBody}
              onChange={setHtmlBody}
              disabled={!persistEnabled}
            />
          </SectionCard>

          <section className="space-y-4 rounded-xl border border-dashed bg-muted/20 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Type className="size-4" aria-hidden />
              Email settings
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-subject">Email subject</Label>
              <Input
                id="template-subject"
                name="subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                disabled={!persistEnabled}
              />
            </div>

            <Collapsible open={plainTextOpen} onOpenChange={setPlainTextOpen}>
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 px-2 text-xs text-muted-foreground"
                >
                  <ChevronDown
                    className={`size-4 transition-transform ${plainTextOpen ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                  Plain text fallback
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent forceMount className="space-y-2 pt-2 data-[state=closed]:hidden">
                <p className="text-xs text-muted-foreground">
                  Used when the recipient&apos;s client cannot render HTML. Include a greeting here if needed.
                </p>
                <Textarea
                  id="template-text"
                  name="textBody"
                  value={textBody}
                  onChange={(e) => setTextBody(e.target.value)}
                  rows={8}
                  className="font-mono text-xs"
                  required
                  disabled={!persistEnabled}
                />
              </CollapsibleContent>
            </Collapsible>
          </section>

          <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">Available placeholders</p>
            <p>{CONFIRMATION_EMAIL_PLACEHOLDERS.join(", ")}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!persistEnabled}>
              Save template
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href="/admin/form-submissions">Back to submissions</Link>
            </Button>
          </div>
        </AdminServerForm>
      </div>

      <MediaLibraryDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        onSelectAsset={(url) => {
          setHeaderImageUrl(normalizeStoredEmailAssetPath(url) ?? url);
          setMediaOpen(false);
        }}
      />
    </div>
  );
}
