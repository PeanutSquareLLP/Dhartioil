import { AdminBackLink } from "@/components/admin-back-link";
import { CaseStudyForm } from "@/modules/case-study/case-study-form";

export default function NewCaseStudyPage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/case-studies" label="Back to Case Studies" />
        <h1 className="text-2xl font-semibold tracking-tight">New case study</h1>
        <p className="text-sm text-muted-foreground">Tell a customer story.</p>
      </div>
      <CaseStudyForm />
    </div>
  );
}
