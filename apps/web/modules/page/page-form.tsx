"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { PublishStatus } from "@repo/db";
import { useForm, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createPageAction, deletePageAction, updatePageAction } from "./page.actions";
import { pageFormSchema, type PageFormValues } from "./page.schema";

type Props = { defaultValues?: Partial<PageFormValues> };

/** Pretty-print the stored custom JSON-LD (schema.customJsonLd) for the textarea. */
function initialJsonLdText(schema: unknown): string {
  if (!schema || typeof schema !== "object") return "";
  const custom = (schema as { customJsonLd?: unknown }).customJsonLd;
  if (custom === undefined || custom === null) return "";
  return JSON.stringify(custom, null, 2);
}

export function PageForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [jsonLdText, setJsonLdText] = useState(() => initialJsonLdText(defaultValues?.schema));
  const [jsonLdError, setJsonLdError] = useState<string | null>(null);

  const form = useForm<PageFormValues>({
    resolver: zodResolver(pageFormSchema) as Resolver<PageFormValues>,
    defaultValues: {
      title: defaultValues?.title ?? "",
      slug: defaultValues?.slug ?? "",
      contentHtml: defaultValues?.contentHtml ?? "",
      status: defaultValues?.status ?? PublishStatus.DRAFT,
      seo: defaultValues?.seo ?? {},
      ai: defaultValues?.ai ?? {},
      schema: defaultValues?.schema ?? {},
      id: defaultValues?.id,
    },
  });

  const onSubmit = form.handleSubmit((raw) => {
    // Structured data: blank clears it; otherwise it must be a JSON object (or @graph wrapper).
    let customJsonLd: unknown = undefined;
    const text = jsonLdText.trim();
    if (text) {
      try {
        customJsonLd = JSON.parse(text);
      } catch (e) {
        setJsonLdError(`Not valid JSON: ${(e as Error).message}`);
        return;
      }
      if (!customJsonLd || typeof customJsonLd !== "object" || Array.isArray(customJsonLd)) {
        setJsonLdError("Enter one JSON-LD object, e.g. { \"@context\": \"https://schema.org\", \"@graph\": [...] }");
        return;
      }
    }
    setJsonLdError(null);
    const { customJsonLd: _old, ...restSchema } = (raw.schema ?? {}) as Record<string, unknown>;
    const values: PageFormValues = {
      ...raw,
      schema: customJsonLd ? { ...restSchema, customJsonLd } : restSchema,
    };
    startTransition(async () => {
      if (values.id) {
        const r = await runWithAdminToast({ success: "Page updated" }, () => updatePageAction(values));
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Page created" }, () => createPageAction(values));
      if (r?.id) {
        router.push(`/admin/pages/${r.id}`);
        router.refresh();
      }
    });
  });

  const onDelete = () => {
    const id = defaultValues?.id;
    if (!id) return;
    const label = defaultValues?.title || defaultValues?.slug || "this page";
    if (!window.confirm(`Delete page "${label}"? This cannot be undone.`)) return;
    startTransition(async () => {
      const r = await runWithAdminToast({ success: "Page deleted" }, () => deletePageAction(id));
      if (r !== undefined) {
        router.push("/admin/pages");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Page</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" {...form.register("title")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" {...form.register("slug")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="contentHtml">HTML content</Label>
            <Textarea id="contentHtml" rows={12} {...form.register("contentHtml")} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="seoTitle">SEO title</Label>
              <Input id="seoTitle" {...form.register("seo.title")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="seoDescription">SEO meta description</Label>
              <Input id="seoDescription" {...form.register("seo.description")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="jsonLd">Structured data (JSON-LD)</Label>
            <Textarea
              id="jsonLd"
              rows={10}
              className="font-mono text-xs"
              placeholder='{ "@context": "https://schema.org", "@graph": [ ... ] }'
              value={jsonLdText}
              onChange={(e) => {
                setJsonLdText(e.target.value);
                if (jsonLdError) setJsonLdError(null);
              }}
            />
            <p className="text-xs text-muted-foreground">
              Output once in the page head as application/ld+json. Leave blank for none.
            </p>
            {jsonLdError && <p className="text-xs text-destructive">{jsonLdError}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <select id="status" className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" {...form.register("status")}>
              <option value={PublishStatus.DRAFT}>Draft</option>
              <option value={PublishStatus.PUBLISHED}>Published</option>
              <option value={PublishStatus.ARCHIVED}>Archived</option>
            </select>
          </div>
        </CardContent>
      </Card>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        {defaultValues?.id ? (
          <Button type="button" variant="destructive" disabled={pending} onClick={onDelete}>
            Delete
          </Button>
        ) : null}
      </div>
    </form>
  );
}
