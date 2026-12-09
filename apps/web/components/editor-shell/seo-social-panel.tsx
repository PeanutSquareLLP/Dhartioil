"use client";

import type { SeoDocument } from "@repo/seo-workbench";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Props = {
  seo: SeoDocument;
  onChange: (next: SeoDocument) => void;
  /** When set, show Facebook/Twitter previews like the snippet modal. */
  siteBase: string;
  documentTitle: string;
  slug: string;
  /** Public path prefix for preview, e.g. `/blog` or `/knowledge`. */
  pathPrefix?: string;
  /** Sidebar: stack fields only. Modal: include preview cards. */
  variant?: "sidebar" | "modal";
};

export function SeoSocialPanel({
  seo,
  onChange,
  siteBase,
  documentTitle,
  slug,
  pathPrefix = "/blog",
  variant = "sidebar",
}: Props) {
  const [socialPlatform, setSocialPlatform] = useState<"facebook" | "twitter">("facebook");

  const metaTitle = seo.title?.trim() || documentTitle;
  const metaDesc = seo.description?.trim() || "";
  const ogTitle = seo.ogTitle?.trim() || metaTitle;
  const ogDesc = seo.ogDescription?.trim() || metaDesc;
  const ogImg = seo.ogImage?.trim() || "";
  const publicPath = `${pathPrefix.replace(/\/$/, "")}/${slug || "…"}`;

  let socialHostname = "site";
  try {
    socialHostname = new URL(siteBase.startsWith("http") ? siteBase : `https://${siteBase}`).hostname || socialHostname;
  } catch {
    socialHostname = siteBase.replace(/^https?:\/\//, "").split("/")[0] || socialHostname;
  }

  const fields = (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <Label>OG title</Label>
        <Input value={seo.ogTitle ?? ""} onChange={(e) => onChange({ ...seo, ogTitle: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>OG image URL</Label>
        <Input value={seo.ogImage ?? ""} onChange={(e) => onChange({ ...seo, ogImage: e.target.value })} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>OG description</Label>
        <Textarea rows={2} value={seo.ogDescription ?? ""} onChange={(e) => onChange({ ...seo, ogDescription: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>Twitter title</Label>
        <Input value={seo.twitterTitle ?? ""} onChange={(e) => onChange({ ...seo, twitterTitle: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>Twitter image URL</Label>
        <Input value={seo.twitterImage ?? ""} onChange={(e) => onChange({ ...seo, twitterImage: e.target.value })} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>Twitter description</Label>
        <Textarea rows={2} value={seo.twitterDescription ?? ""} onChange={(e) => onChange({ ...seo, twitterDescription: e.target.value })} />
      </div>
    </div>
  );

  if (variant === "sidebar") {
    return (
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Open Graph and Twitter Card values. Leave blank to fall back to the SEO title and meta description.
        </p>
        {fields}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="truncate text-xs text-muted-foreground">{publicPath}</p>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          className={cn(socialPlatform === "facebook" && "bg-[#1877f2] hover:bg-[#1877f2]/90")}
          variant={socialPlatform === "facebook" ? "default" : "outline"}
          onClick={() => setSocialPlatform("facebook")}
        >
          Facebook
        </Button>
        <Button type="button" size="sm" variant={socialPlatform === "twitter" ? "default" : "outline"} onClick={() => setSocialPlatform("twitter")}>
          Twitter
        </Button>
      </div>
      {socialPlatform === "facebook" ? (
        <div className="overflow-hidden rounded border bg-[#f0f2f5] p-2">
          <div className="rounded-md border bg-white shadow-sm">
            {ogImg ? (
              // eslint-disable-next-line @next/next/no-img-element -- arbitrary external preview URLs
              <img src={ogImg} alt="" className="aspect-video w-full object-cover" />
            ) : null}
            <div className="space-y-1 p-2">
              <div className="text-[11px] uppercase text-muted-foreground">{socialHostname}</div>
              <div className="line-clamp-2 text-sm font-semibold">{ogTitle}</div>
              <div className="line-clamp-3 text-xs text-muted-foreground">{ogDesc}</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border p-3">
          {ogImg ? (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary external preview URLs
            <img src={ogImg} alt="" className="mb-2 max-h-48 w-full rounded object-cover" />
          ) : null}
          <div className="text-sm font-semibold">{seo.twitterTitle?.trim() || ogTitle}</div>
          <div className="text-xs text-muted-foreground">{seo.twitterDescription?.trim() || ogDesc}</div>
        </div>
      )}
      {fields}
    </div>
  );
}
