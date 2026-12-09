import { AdminBackLink } from "@/components/admin-back-link";
import { ServiceForm } from "@/modules/service/service-form";

export default function NewServicePage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/services" label="Back to Services" />
        <h1 className="text-2xl font-semibold tracking-tight">New service</h1>
        <p className="text-sm text-muted-foreground">Create a service offering page.</p>
      </div>
      <ServiceForm />
    </div>
  );
}
