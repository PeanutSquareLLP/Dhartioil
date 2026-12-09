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
import { createMenuAction, updateMenuAction } from "./menu.actions";
import { menuFormSchema, type MenuFormValues } from "./menu.schema";

type Props = { defaultValues?: Partial<MenuFormValues> };

export function MenuForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<MenuFormValues>({
    resolver: zodResolver(menuFormSchema) as Resolver<MenuFormValues>,
    defaultValues: {
      name: defaultValues?.name ?? "",
      slug: defaultValues?.slug ?? "",
      items: defaultValues?.items ?? '[\n  { "label": "Home", "href": "/" }\n]',
      status: defaultValues?.status ?? PublishStatus.DRAFT,
      id: defaultValues?.id,
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      if (values.id) {
        const r = await runWithAdminToast({ success: "Menu updated" }, () => updateMenuAction(values));
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Menu created" }, () => createMenuAction(values));
      if (r?.id) {
        router.push(`/admin/menus/${r.id}`);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Menu</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" {...form.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" {...form.register("slug")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="items">Items (JSON)</Label>
            <Textarea id="items" rows={14} className="font-mono text-xs" {...form.register("items")} />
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
