"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  Building2,
  ChartColumn,
  Cookie,
  FolderTree,
  Inbox,
  IdCard,
  KeyRound,
  LayoutPanelTop,
  List,
  LogOut,
  Mail,
  ShieldCheck,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  Plug,
  LayoutDashboard,
  Send,
  Shield,
  Tags,
  User,
  Users,
} from "lucide-react";
import { useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { logoutAction } from "./actions";

type NavLink = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Permission key required to show this link (module.view). */
  permission?: string;
};

const overviewLinks: NavLink[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/insights", label: "Site insights", icon: ChartColumn, permission: "plugins.view" },
  { href: "/admin/security", label: "Security firewall", icon: ShieldCheck, permission: "plugins.view" },
  { href: "/admin/plugins", label: "Plugins", icon: Plug, permission: "plugins.view" },
  { href: "/admin/accounts", label: "Social channels", icon: Plug, permission: "social_accounts.view" },
  { href: "/admin/social-calendar", label: "Social calendar", icon: CalendarDays, permission: "social_calendar.view" },
];

const formSettingsLinks: NavLink[] = [
  { href: "/admin/api-keys", label: "API keys", icon: KeyRound, permission: "api_keys.view" },
  { href: "/admin/site-identity", label: "Site Identity", icon: IdCard, permission: "site_identity.view" },
  { href: "/admin/smtp-settings", label: "SMTP Settings", icon: Mail, permission: "smtp.view" },
  { href: "/admin/home-popup", label: "Home Popup", icon: LayoutPanelTop, permission: "home_popup.view" },
  { href: "/admin/recaptcha-settings", label: "reCAPTCHA Settings", icon: ShieldCheck, permission: "recaptcha.view" },
  { href: "/admin/cookie-consent", label: "Cookie Consent", icon: Cookie, permission: "plugins.view" },
  { href: "/admin/meta-capi", label: "Meta CAPI", icon: Send, permission: "plugins.view" },
  { href: "/admin/marketing", label: "Marketing Tracker", icon: ChartColumn, permission: "plugins.view" },
  { href: "/admin/zernio", label: "Zernio", icon: Send, permission: "plugins.view" },
  { href: "/admin/google-jobs", label: "Google for Jobs", icon: Send, permission: "plugins.view" },
  { href: "/admin/tawk", label: "Tawk.to Chat", icon: MessageCircle, permission: "plugins.view" },
];

const contentLinks: NavLink[] = [
  { href: "/admin/posts", label: "Posts", icon: BookOpen, permission: "posts.view" },
  { href: "/admin/knowledge", label: "Knowledge", icon: BookOpen, permission: "knowledge.view" },
  { href: "/admin/knowledge-apps", label: "Knowledge apps", icon: FolderTree, permission: "knowledge_apps.view" },
  { href: "/admin/knowledge-sections", label: "Knowledge sections", icon: FolderTree, permission: "knowledge_sections.view" },
  { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquare, permission: "testimonials.view" },
  { href: "/admin/job-posts", label: "Job posts", icon: Briefcase, permission: "job_posts.view" },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, permission: "categories.view" },
  { href: "/admin/tags", label: "Tags", icon: Tags, permission: "tags.view" },
];

const structureLinks: NavLink[] = [
  { href: "/admin/clients", label: "Clients", icon: Building2, permission: "clients.view" },
  { href: "/admin/menus", label: "Menus", icon: List, permission: "menus.view" },
];

const formSubmissionsLinks: NavLink[] = [
  { href: "/admin/form-submissions", label: "All submissions", icon: Inbox, permission: "form_submissions.view" },
];

const accessLinks: NavLink[] = [
  { href: "/admin/users", label: "Users", icon: Users, permission: "users.view" },
  { href: "/admin/roles", label: "Roles", icon: Shield, permission: "roles.view" },
];

function NavGroup({
  label,
  collapsed,
  isFirst,
  children,
}: {
  label: string;
  collapsed: boolean;
  isFirst?: boolean;
  children: React.ReactNode;
}) {
  if (collapsed) {
    return <div className="flex flex-col gap-0.5">{children}</div>;
  }
  return (
    <div className="flex flex-col gap-0.5">
      <p
        className={cn(
          "px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/90",
          isFirst ? "pt-1 pb-1" : "pt-3 pb-1",
        )}
      >
        {label}
      </p>
      {children}
    </div>
  );
}

type AdminSidebarProps = {
  userEmail: string | null | undefined;
  userName?: string | null | undefined;
  collapsed: boolean;
  permissionKeys?: string[];
  isSuperAdmin?: boolean;
  brandLogo: { src: string; alt: string };
  siteName: string;
};

export function AdminSidebar({
  userEmail,
  userName,
  collapsed,
  permissionKeys = [],
  isSuperAdmin = false,
  brandLogo,
  siteName,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const logoutFormRef = useRef<HTMLFormElement>(null);
  const logoUnoptimized =
    brandLogo.src.endsWith(".svg") || /^https?:\/\//i.test(brandLogo.src);

  const can = useMemo(() => {
    const set = new Set(permissionKeys);
    return (key?: string) => {
      if (!key) return true;
      if (isSuperAdmin) return true;
      return set.has(key);
    };
  }, [permissionKeys, isSuperAdmin]);

  const emailLocalPart = userEmail?.split("@")[0]?.trim() || "";
  const displayName = userName?.trim() || emailLocalPart || "Admin";
  const initials =
    displayName.length >= 2
      ? displayName.slice(0, 2).toUpperCase()
      : (displayName.slice(0, 1) || "?").toUpperCase();

  const linkClass = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
      active
        ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
        : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
      collapsed && "justify-center px-0",
    );

  const renderLink = (l: NavLink) => {
    if (!can(l.permission)) return null;
    const active = pathname === l.href || (l.href !== "/admin" && pathname.startsWith(`${l.href}/`));
    const Icon = l.icon;
    const inner = (
      <Link key={l.href} href={l.href} className={cn(linkClass(active))} title={collapsed ? l.label : undefined}>
        <Icon className="size-4 shrink-0 opacity-90" strokeWidth={1.75} aria-hidden />
        {!collapsed ? <span className="truncate">{l.label}</span> : null}
      </Link>
    );
    if (collapsed) {
      return (
        <Tooltip key={l.href}>
          <TooltipTrigger asChild>{inner}</TooltipTrigger>
          <TooltipContent side="right" className="text-xs">
            {l.label}
          </TooltipContent>
        </Tooltip>
      );
    }
    return inner;
  };

  const filteredOverview = overviewLinks.filter((l) => can(l.permission));
  const filteredSettings = formSettingsLinks.filter((l) => can(l.permission));
  const filteredContent = contentLinks.filter((l) => can(l.permission));
  const filteredStructure = structureLinks.filter((l) => can(l.permission));
  const filteredForms = formSubmissionsLinks.filter((l) => can(l.permission));
  const filteredAccess = accessLinks.filter((l) => can(l.permission));

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "sticky top-0 flex h-screen shrink-0 flex-col border-r border-border/60 bg-muted/40 transition-[width] duration-200 ease-out",
          collapsed ? "w-[56px]" : "w-[232px]",
        )}
      >
        <div
          className={cn(
            "flex items-center border-b border-border/50 bg-background/60",
            collapsed ? "h-16 justify-center px-1" : "min-h-[76px] px-2.5 py-3",
          )}
        >
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/admin"
                  className="flex size-11 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={siteName}
                >
                  <Image
                    src={brandLogo.src}
                    alt=""
                    width={44}
                    height={44}
                    unoptimized={logoUnoptimized}
                    className="size-11 object-contain"
                    priority
                  />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">{siteName}</TooltipContent>
            </Tooltip>
          ) : (
            <Link
              href="/admin"
              className="flex w-full items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={siteName}
              title={siteName}
            >
              <Image
                src={brandLogo.src}
                alt={brandLogo.alt || siteName}
                width={208}
                height={64}
                unoptimized={logoUnoptimized}
                className="h-14 w-full max-w-full object-contain object-center"
                priority
              />
            </Link>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden p-1.5">
          {filteredOverview.length > 0 ? (
            <NavGroup label="Overview" collapsed={collapsed} isFirst>
              {filteredOverview.map((l) => renderLink(l))}
            </NavGroup>
          ) : null}

          {filteredSettings.length > 0 ? (
            <NavGroup label="Settings" collapsed={collapsed}>
              {filteredSettings.map((l) => renderLink(l))}
            </NavGroup>
          ) : null}

          {filteredContent.length > 0 ? (
            <NavGroup label="Content" collapsed={collapsed}>
              {filteredContent.map((l) => renderLink(l))}
            </NavGroup>
          ) : null}

          {filteredStructure.length > 0 ? (
            <NavGroup label="Structure" collapsed={collapsed}>
              {filteredStructure.map((l) => renderLink(l))}
            </NavGroup>
          ) : null}

          {filteredForms.length > 0 ? (
            <NavGroup label="Form Submissions" collapsed={collapsed}>
              {filteredForms.map((l) => renderLink(l))}
            </NavGroup>
          ) : null}

          {filteredAccess.length > 0 ? (
            <NavGroup label="Access" collapsed={collapsed}>
              {filteredAccess.map((l) => renderLink(l))}
            </NavGroup>
          ) : null}
        </nav>

        <Separator className="bg-border/60" />

        <div className={cn("p-2", collapsed && "flex flex-col items-center")}>
          <form ref={logoutFormRef} action={logoutAction} className="sr-only" aria-hidden="true">
            <button type="submit" tabIndex={-1}>
              Sign out
            </button>
          </form>

          {!collapsed ? (
            <div className="flex items-center gap-2 rounded-md p-1.5 pr-1 hover:bg-background/50">
              <div
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-foreground ring-1 ring-border/60"
                aria-hidden
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium leading-tight text-foreground">{displayName}</p>
                {userEmail ? (
                  <p className="truncate text-[11px] leading-tight text-muted-foreground">{userEmail}</p>
                ) : null}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" aria-label="Account menu">
                    <MoreHorizontal className="size-4" strokeWidth={1.75} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem asChild className="gap-2 text-sm">
                    <Link href="/admin/profile">
                      <User className="size-4" strokeWidth={1.75} />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 text-sm"
                    onSelect={() => {
                      logoutFormRef.current?.requestSubmit();
                    }}
                  >
                    <LogOut className="size-4" strokeWidth={1.75} />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full p-0" aria-label="Account menu">
                  <span className="flex size-8 items-center justify-center rounded-full bg-background text-[10px] font-semibold ring-1 ring-border/60">
                    {initials}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="end" className="w-40">
                <DropdownMenuItem asChild className="gap-2 text-sm">
                  <Link href="/admin/profile">
                    <User className="size-4" strokeWidth={1.75} />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="gap-2 text-sm"
                  onSelect={() => {
                    logoutFormRef.current?.requestSubmit();
                  }}
                >
                  <LogOut className="size-4" strokeWidth={1.75} />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </aside>
    </TooltipProvider>
  );
}
