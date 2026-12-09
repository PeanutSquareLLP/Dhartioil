import Link from "next/link";
import { IdCard, Inbox, Mail, Plug, Shield, ShieldCheck, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getUserPermissionContext } from "@/lib/rbac";

const cards = [
  { title: "Plugins", description: "Standalone modular CMS plugins and integrations", href: "/admin/plugins", icon: Plug, permission: "plugins.view" },
  { title: "Posts", description: "Blog posts and long-form content", href: "/admin/posts", permission: "posts.view" },
  { title: "Testimonials", description: "Quotes and social proof", href: "/admin/testimonials", permission: "testimonials.view" },
  { title: "Job posts", description: "Open roles on the careers page", href: "/admin/job-posts", permission: "job_posts.view" },
  { title: "Clients", description: "Logos and client references", href: "/admin/clients", permission: "clients.view" },
  { title: "Menus", description: "Navigation JSON trees", href: "/admin/menus", permission: "menus.view" },
  { title: "Site Identity", description: "Site title, logos, and favicon", href: "/admin/site-identity", icon: IdCard, permission: "site_identity.view" },
  { title: "SMTP Settings", description: "Outbound email for form notifications", href: "/admin/smtp-settings", icon: Mail, permission: "smtp.view" },
  { title: "Form Submissions", description: "Contact and consultation requests", href: "/admin/form-submissions", icon: Inbox, permission: "form_submissions.view" },
  { title: "reCAPTCHA Settings", description: "Protect contact forms from spam", href: "/admin/recaptcha-settings", icon: ShieldCheck, permission: "recaptcha.view" },
  { title: "Users", description: "Create staff accounts and assign roles", href: "/admin/users", icon: Users, permission: "users.view" },
  { title: "Roles", description: "Module permission matrices", href: "/admin/roles", icon: Shield, permission: "roles.view" },
] as const;

export default async function AdminHomePage() {
  const ctx = await getUserPermissionContext();
  const visible = cards.filter((c) => {
    if (!ctx) return false;
    if (ctx.isSuperAdmin) return true;
    if (!("permission" in c) || !c.permission) return true;
    return ctx.permissionKeys.has(c.permission);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Manage site content. Changes apply to the public site after save.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => {
          const Icon = "icon" in c ? c.icon : null;
          return (
            <Card key={c.href}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  {Icon ? <Icon className="size-4 opacity-80" aria-hidden /> : null}
                  {c.title}
                </CardTitle>
                <CardDescription>{c.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="sm" variant="secondary">
                  <Link href={c.href}>Open</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Your role does not include module access yet. Ask a Super Admin to update your permissions.
        </p>
      ) : null}
    </div>
  );
}
