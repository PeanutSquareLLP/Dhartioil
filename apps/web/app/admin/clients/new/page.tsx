import { AdminBackLink } from "@/components/admin-back-link";
import { ClientForm } from "@/modules/client/client-form";

export default function NewClientPage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/clients" label="Back to Clients" />
        <h1 className="text-2xl font-semibold tracking-tight">New client</h1>
        <p className="text-sm text-muted-foreground">Add a client reference.</p>
      </div>
      <ClientForm />
    </div>
  );
}
