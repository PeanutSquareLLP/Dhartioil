import { AdminBackLink } from "@/components/admin-back-link";
import { MenuForm } from "@/modules/menu/menu-form";

export default function NewMenuPage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/menus" label="Back to Menus" />
        <h1 className="text-2xl font-semibold tracking-tight">New menu</h1>
        <p className="text-sm text-muted-foreground">Paste JSON for menu items.</p>
      </div>
      <MenuForm />
    </div>
  );
}
