"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { PublishStatus } from "@repo/db";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { MediaInsertProvider, MediaLibraryImageField } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClientAction, updateClientAction } from "./client.actions";
import { clientFormSchema, type ClientFormValues } from "./client.schema";

type Props = { defaultValues?: Partial<ClientFormValues> };

export function ClientForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema) as Resolver<ClientFormValues>,
    defaultValues: {
      name: defaultValues?.name ?? "",
      slug: defaultValues?.slug ?? "",
      logoUrl: defaultValues?.logoUrl ?? "",
      website: defaultValues?.website ?? "",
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
        const r = await runWithAdminToast({ success: "Client updated" }, () => updateClientAction(values));
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Client created" }, () => createClientAction(values));
      if (r?.id) {
        router.push(`/admin/clients/${r.id}`);
        router.refresh();
      }
    });
  });

  return (
    <MediaInsertProvider>
      <form onSubmit={onSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Client</CardTitle>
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
            <Controller
              name="logoUrl"
              control={form.control}
              render={({ field }) => (
                <MediaLibraryImageField
                  id="logoUrl"
                  label="Logo"
                  name={field.name}
                  inputRef={field.ref}
                  value={field.value ?? ""}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  variant="logo"
                />
              )}
            />
            {form.formState.errors.logoUrl ? (
              <p className="text-xs text-destructive">{form.formState.errors.logoUrl.message}</p>
            ) : null}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input id="website" {...form.register("website")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <select id="status" className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" {...form.register("status")}>
                  <option value={PublishStatus.DRAFT}>Draft</option>
                  <option value={PublishStatus.PUBLISHED}>Published</option>
                  <option value={PublishStatus.ARCHIVED}>Archived</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
        <Button type="submit" disabled={pending}>
          Save
        </Button>
      </form>
    </MediaInsertProvider>
  );
}
