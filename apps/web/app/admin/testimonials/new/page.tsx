import { AdminBackLink } from "@/components/admin-back-link";
import { TestimonialForm } from "@/modules/testimonial/testimonial-form";

export default function NewTestimonialPage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/testimonials" label="Back to Testimonials" />
        <h1 className="text-2xl font-semibold tracking-tight">New testimonial</h1>
        <p className="text-sm text-muted-foreground">Add a quote.</p>
      </div>
      <TestimonialForm />
    </div>
  );
}
