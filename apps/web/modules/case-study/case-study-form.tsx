"use client";

import { useTransition } from "react";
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
import { createCaseStudyAction, updateCaseStudyAction } from "./case-study.actions";
import { caseStudyFormSchema, type CaseStudyFormValues } from "./case-study.schema";

type Props = { defaultValues?: Partial<CaseStudyFormValues> };

export function CaseStudyForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<CaseStudyFormValues>({
    resolver: zodResolver(caseStudyFormSchema) as Resolver<CaseStudyFormValues>,
    defaultValues: {
      title: defaultValues?.title ?? "",
      slug: defaultValues?.slug ?? "",
      excerpt: defaultValues?.excerpt ?? "",
      contentHtml: defaultValues?.contentHtml ?? "",
      status: defaultValues?.status ?? PublishStatus.DRAFT,
      seo: defaultValues?.seo ?? {},
      ai: defaultValues?.ai ?? {},
      schema: defaultValues?.schema ?? {},
      id: defaultValues?.id,
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (values.id) {
        const r = await runWithAdminToast({ success: "Case study updated" }, () => updateCaseStudyAction(values));
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Case study created" }, () => createCaseStudyAction(values));
      if (r?.id) {
        router.push(`/admin/case-studies/${r.id}`);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Case study</CardTitle>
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
            <Label htmlFor="excerpt">Excerpt</Label>
            <Textarea id="excerpt" rows={3} {...form.register("excerpt")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contentHtml">HTML content</Label>
            <Textarea id="contentHtml" rows={10} {...form.register("contentHtml")} />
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
      <Button type="submit" disabled={pending}>
        Save
      </Button>
    </form>
  );
}
