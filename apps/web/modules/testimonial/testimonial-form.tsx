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
import { createTestimonialAction, updateTestimonialAction } from "./testimonial.actions";
import { testimonialFormSchema, type TestimonialFormValues } from "./testimonial.schema";

type Props = { defaultValues?: Partial<TestimonialFormValues> };

export function TestimonialForm({ defaultValues }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const form = useForm<TestimonialFormValues>({
    resolver: zodResolver(testimonialFormSchema) as Resolver<TestimonialFormValues>,
    defaultValues: {
      quote: defaultValues?.quote ?? "",
      author: defaultValues?.author ?? "",
      role: defaultValues?.role ?? "",
      company: defaultValues?.company ?? "",
      sortOrder: defaultValues?.sortOrder ?? 0,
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
        const r = await runWithAdminToast({ success: "Testimonial updated" }, () => updateTestimonialAction(values));
        if (r !== undefined) router.refresh();
        return;
      }
      const r = await runWithAdminToast({ success: "Testimonial created" }, () => createTestimonialAction(values));
      if (r?.id) {
        router.push(`/admin/testimonials/${r.id}`);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Testimonial</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="quote">Quote</Label>
            <Textarea id="quote" rows={5} {...form.register("quote")} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="author">Author</Label>
              <Input id="author" {...form.register("author")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input id="company" {...form.register("company")} />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Input id="role" {...form.register("role")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sortOrder">Sort order</Label>
              <Input id="sortOrder" type="number" {...form.register("sortOrder", { valueAsNumber: true })} />
            </div>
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
