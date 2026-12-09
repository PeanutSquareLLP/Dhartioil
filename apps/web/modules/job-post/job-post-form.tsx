"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PublishStatus } from "@repo/db";
import { useForm } from "react-hook-form";
import { MediaInsertProvider } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PostEditor } from "@/modules/post/post-editor";
import { createJobPostAction, updateJobPostAction } from "./job-post.actions";
import { jobPostFormSchema, type JobPostFormValues } from "./job-post.schema";

type Props = { defaultValues?: Partial<JobPostFormValues> };

type FormFields = {
  id?: string;
  title: string;
  slug: string;
  department: string;
  location: string;
  type: string;
  experience: string;
  description: string;
  requirementsText: string;
  sortOrder: number;
  status: PublishStatus;
};

function requirementsToText(requirements: string[] | undefined): string {
  return (requirements ?? []).join("\n");
}

function textToRequirements(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function JobPostForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<FormFields>({
    defaultValues: {
      title: defaultValues?.title ?? "",
      slug: defaultValues?.slug ?? "",
      department: defaultValues?.department ?? "",
      location: defaultValues?.location ?? "",
      type: defaultValues?.type ?? "Full-Time",
      experience: defaultValues?.experience ?? "",
      description: defaultValues?.description ?? "",
      requirementsText: requirementsToText(defaultValues?.requirements),
      sortOrder: defaultValues?.sortOrder ?? 0,
      status: defaultValues?.status ?? PublishStatus.DRAFT,
      id: defaultValues?.id,
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    const payload: JobPostFormValues = {
      id: values.id,
      title: values.title,
      slug: values.slug,
      department: values.department,
      location: values.location,
      type: values.type,
      experience: values.experience,
      description: values.description,
      requirements: textToRequirements(values.requirementsText),
      sortOrder: Number.isFinite(values.sortOrder) ? values.sortOrder : 0,
      status: values.status,
    };

    const parsed = jobPostFormSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      for (const [key, messages] of Object.entries(fieldErrors)) {
        if (!messages?.[0]) continue;
        if (key === "requirements") {
          form.setError("requirementsText", { message: messages[0] });
        } else {
          form.setError(key as keyof FormFields, { message: messages[0] });
        }
      }
      return;
    }

    startTransition(async () => {
      if (parsed.data.id) {
        const r = await runWithAdminToast({ success: "Job post updated" }, () =>
          updateJobPostAction(parsed.data),
        );
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Job post created" }, () =>
        createJobPostAction(parsed.data),
      );
      if (r?.id) {
        router.push(`/admin/job-posts/${r.id}`);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Job post</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" {...form.register("title")} />
              {form.formState.errors.title ? (
                <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" {...form.register("slug")} />
              <p className="text-xs text-muted-foreground">Used in apply links: /careers/apply?job=slug</p>
              {form.formState.errors.slug ? (
                <p className="text-xs text-destructive">{form.formState.errors.slug.message}</p>
              ) : null}
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input id="department" {...form.register("department")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input id="location" {...form.register("location")} />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="type">Employment type</Label>
              <Input id="type" {...form.register("type")} placeholder="Full-Time" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="experience">Experience</Label>
              <Input id="experience" {...form.register("experience")} placeholder="3+ Years" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <MediaInsertProvider>
              <div className="overflow-hidden rounded-md border border-input bg-background">
                <PostEditor
                  value={form.watch("description")}
                  onChange={(html) => form.setValue("description", html, { shouldDirty: true })}
                />
              </div>
            </MediaInsertProvider>
            {form.formState.errors.description ? (
              <p className="text-xs text-destructive">{form.formState.errors.description.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="requirementsText">Requirements</Label>
            <Textarea
              id="requirementsText"
              rows={6}
              placeholder="One requirement per line"
              {...form.register("requirementsText")}
            />
            <p className="text-xs text-muted-foreground">One requirement per line.</p>
            {form.formState.errors.requirementsText ? (
              <p className="text-xs text-destructive">{form.formState.errors.requirementsText.message}</p>
            ) : null}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="sortOrder">Sort order</Label>
              <Input id="sortOrder" type="number" {...form.register("sortOrder", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                {...form.register("status")}
              >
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
  );
}
