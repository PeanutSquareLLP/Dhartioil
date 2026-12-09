import { AdminBackLink } from "@/components/admin-back-link";
import { PageForm } from "@/modules/page/page-form";

export default function NewPageEntityPage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/pages" label="Back to Pages" />
        <h1 className="text-2xl font-semibold tracking-tight">New page</h1>
        <p className="text-sm text-muted-foreground">Create a standalone HTML page.</p>
      </div>
      <PageForm />
    </div>
  );
}
