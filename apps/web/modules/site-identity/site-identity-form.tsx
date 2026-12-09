"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MediaInsertProvider, MediaLibraryImageField } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { siteIdentityFormSchema, type SiteIdentityFormValues } from "@/lib/site-identity/schema";
import { saveSiteIdentityAction } from "./site-identity.actions";

type SiteIdentityFormProps = {
  initial: SiteIdentityFormValues;
  persistEnabled: boolean;
  canEdit: boolean;
  themeDefaults: {
    siteTitle: string;
    logoUrl: string;
    footerLogoUrl: string;
    logoSize: { width: number; height: number };
    footerLogoSize: { width: number; height: number };
  };
};

export function SiteIdentityForm({
  initial,
  persistEnabled,
  canEdit,
  themeDefaults,
}: SiteIdentityFormProps) {
  const [values, setValues] = useState<SiteIdentityFormValues>(initial);
  const [isPending, startTransition] = useTransition();
  const disabled = !persistEnabled || !canEdit || isPending;

  const patch = (partial: Partial<SiteIdentityFormValues>) => {
    setValues((prev) => ({ ...prev, ...partial }));
  };

  const handleSave = () => {
    const parsed = siteIdentityFormSchema.safeParse(values);
    if (!parsed.success) {
      toast.error("Please fix validation errors before saving.");
      return;
    }

    startTransition(async () => {
      const result = await saveSiteIdentityAction(parsed.data);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Site identity saved.");
    });
  };

  return (
    <MediaInsertProvider>
      <div className="space-y-6">
        <div className="border-b pb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Site Identity</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Branding for the public site: title, logos, and favicon. Empty fields fall back to the
            active theme defaults.
          </p>
        </div>

        {!canEdit ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            You can view these settings but do not have permission to change them.
          </p>
        ) : null}

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <h2 className="font-semibold">Site details</h2>
            <p className="text-xs text-muted-foreground">
              Used in browser titles, Open Graph site name, and structured data where applicable.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="site-title">Site title</Label>
              <Input
                id="site-title"
                value={values.siteTitle}
                onChange={(e) => patch({ siteTitle: e.target.value })}
                placeholder={themeDefaults.siteTitle}
                disabled={disabled}
                maxLength={200}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="site-tagline">Tagline</Label>
              <Input
                id="site-tagline"
                value={values.tagline}
                onChange={(e) => patch({ tagline: e.target.value })}
                placeholder="Optional short description"
                disabled={disabled}
                maxLength={300}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <h2 className="font-semibold">Logos</h2>
            <p className="text-xs text-muted-foreground">
              Pick from the media library (same secure picker as blog posts). Theme defaults: header{" "}
              <code className="text-[11px]">{themeDefaults.logoUrl}</code>, footer{" "}
              <code className="text-[11px]">{themeDefaults.footerLogoUrl}</code>.
            </p>
          </div>
          <fieldset disabled={disabled} className="space-y-4">
            <MediaLibraryImageField
              id="site-logo"
              label="Header logo"
              value={values.logoUrl}
              onChange={(logoUrl) => patch({ logoUrl })}
              variant="logo"
              fit="contain"
              allowUrlEdit={false}
              recommendSize={themeDefaults.logoSize}
              emptyMessage="No header logo selected. Theme default will be used until you pick one."
            />
            <MediaLibraryImageField
              id="site-footer-logo"
              label="Footer logo"
              value={values.footerLogoUrl}
              onChange={(footerLogoUrl) => patch({ footerLogoUrl })}
              variant="logo"
              fit="contain"
              allowUrlEdit={false}
              recommendSize={themeDefaults.footerLogoSize}
              emptyMessage="No footer logo selected. Theme default will be used until you pick one."
            />
          </fieldset>
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <h2 className="font-semibold">Site icon (favicon)</h2>
            <p className="text-xs text-muted-foreground">
              Shown in browser tabs and bookmarks. Prefer a square PNG or SVG.
            </p>
          </div>
          <fieldset disabled={disabled}>
            <MediaLibraryImageField
              id="site-favicon"
              label="Favicon"
              value={values.faviconUrl}
              onChange={(faviconUrl) => patch({ faviconUrl })}
              variant="logo"
              fit="contain"
              allowUrlEdit={false}
              recommendSize={{ width: 512, height: 512 }}
              emptyMessage="No favicon selected. Browser / theme default will be used."
            />
          </fieldset>
        </section>

        <div className="flex justify-end border-t pt-6">
          <Button type="button" onClick={handleSave} disabled={disabled}>
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </MediaInsertProvider>
  );
}
