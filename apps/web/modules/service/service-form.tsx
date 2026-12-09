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
import { createServiceAction, updateServiceAction } from "./service.actions";
import { serviceFormSchema, type ServiceFormValues } from "./service.schema";

type Props = { defaultValues?: Partial<ServiceFormValues> };

export function ServiceForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema) as Resolver<ServiceFormValues>,
    defaultValues: {
      title: defaultValues?.title ?? "",
      slug: defaultValues?.slug ?? "",
      summary: defaultValues?.summary ?? "",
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
        const r = await runWithAdminToast({ success: "Service updated" }, () => updateServiceAction(values));
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Service created" }, () => createServiceAction(values));
      if (r?.id) {
        router.push(`/admin/services/${r.id}`);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Service</CardTitle>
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
            <Label htmlFor="summary">Summary</Label>
            <Textarea id="summary" rows={3} {...form.register("summary")} />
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
