/** Canonical CMS permission modules and seed role templates. */

export const RBAC_ACTIONS = ["view", "create", "update", "delete"] as const;
export type RbacActionKey = (typeof RBAC_ACTIONS)[number];

export const RBAC_MODULES = [
  { key: "posts", label: "Posts", group: "Content" },
  { key: "knowledge", label: "Knowledge", group: "Content" },
  { key: "knowledge_apps", label: "Knowledge apps", group: "Content" },
  { key: "knowledge_sections", label: "Knowledge sections", group: "Content" },
  { key: "testimonials", label: "Testimonials", group: "Content" },
  { key: "job_posts", label: "Job posts", group: "Content" },
  { key: "services", label: "Services", group: "Content" },
  { key: "case_studies", label: "Case studies", group: "Content" },
  { key: "pages", label: "Pages", group: "Content" },
  { key: "media", label: "Media", group: "Content" },
  { key: "categories", label: "Categories", group: "Structure" },
  { key: "tags", label: "Tags", group: "Structure" },
  { key: "clients", label: "Clients", group: "Structure" },
  { key: "menus", label: "Menus", group: "Structure" },
  { key: "social_accounts", label: "Social accounts", group: "Marketing" },
  { key: "social_calendar", label: "Social calendar", group: "Marketing" },
  { key: "social_approvals", label: "Social post approval", group: "Marketing" },
  { key: "form_submissions", label: "Form submissions", group: "Forms" },
  { key: "api_keys", label: "API keys", group: "Settings" },
  { key: "site_identity", label: "Site identity", group: "Settings" },
  { key: "smtp", label: "SMTP", group: "Settings" },
  { key: "home_popup", label: "Home popup", group: "Settings" },
  { key: "recaptcha", label: "reCAPTCHA", group: "Settings" },
  { key: "plugins", label: "Plugins", group: "Settings" },
  { key: "users", label: "Users", group: "Access" },
  { key: "roles", label: "Roles", group: "Access" },
] as const;

export type RbacModuleKey = (typeof RBAC_MODULES)[number]["key"];

export function permissionKey(module: RbacModuleKey | string, action: RbacActionKey | string): string {
  return `${module}.${action}`;
}

export function allPermissionKeys(): string[] {
  const keys: string[] = [];
  for (const mod of RBAC_MODULES) {
    for (const action of RBAC_ACTIONS) {
      keys.push(permissionKey(mod.key, action));
    }
  }
  return keys;
}

const CONTENT_MODULE_KEYS: RbacModuleKey[] = [
  "posts",
  "knowledge",
  "knowledge_apps",
  "knowledge_sections",
  "testimonials",
  "job_posts",
  "services",
  "case_studies",
  "pages",
  "media",
  "categories",
  "tags",
  "clients",
  "menus",
  "social_accounts",
  "social_calendar",
  "form_submissions",
];

function expandModuleCrud(modules: RbacModuleKey[]): string[] {
  const keys: string[] = [];
  for (const mod of modules) {
    for (const action of RBAC_ACTIONS) {
      keys.push(permissionKey(mod, action));
    }
  }
  return keys;
}

export const SUPER_ADMIN_SLUG = "super-admin";
export const EDITOR_SLUG = "editor";
export const AUTHOR_SLUG = "author";

/** Permission keys granted to the seeded Editor role. */
export const EDITOR_PERMISSION_KEYS = expandModuleCrud(CONTENT_MODULE_KEYS);

/** Permission keys granted to the seeded Author role. */
export const AUTHOR_PERMISSION_KEYS = [
  permissionKey("posts", "view"),
  permissionKey("posts", "create"),
  permissionKey("posts", "update"),
  permissionKey("media", "view"),
  permissionKey("media", "create"),
  permissionKey("categories", "view"),
  permissionKey("tags", "view"),
];

/** Map admin URL prefixes to RBAC modules (longest match wins). */
export const ADMIN_ROUTE_PERMISSION_MAP: { prefix: string; module: RbacModuleKey }[] = [
  { prefix: "/admin/knowledge-apps", module: "knowledge_apps" },
  { prefix: "/admin/knowledge-sections", module: "knowledge_sections" },
  { prefix: "/admin/form-submissions", module: "form_submissions" },
  { prefix: "/admin/case-studies", module: "case_studies" },
  { prefix: "/admin/testimonials", module: "testimonials" },
  { prefix: "/admin/job-posts", module: "job_posts" },
  { prefix: "/admin/categories", module: "categories" },
  { prefix: "/admin/recaptcha-settings", module: "recaptcha" },
  { prefix: "/admin/cookie-consent", module: "plugins" },
  { prefix: "/admin/meta-capi", module: "plugins" },
  { prefix: "/admin/marketing", module: "plugins" },
  { prefix: "/admin/insights", module: "plugins" },
  { prefix: "/admin/plugins", module: "plugins" },
  { prefix: "/admin/smtp-settings", module: "smtp" },
  { prefix: "/admin/site-identity", module: "site_identity" },
  { prefix: "/admin/home-popup", module: "home_popup" },
  { prefix: "/admin/api-keys", module: "api_keys" },
  { prefix: "/admin/accounts", module: "social_accounts" },
  { prefix: "/admin/social-calendar", module: "social_calendar" },
  { prefix: "/admin/zernio", module: "plugins" },
  { prefix: "/admin/knowledge", module: "knowledge" },
  { prefix: "/admin/services", module: "services" },
  { prefix: "/admin/clients", module: "clients" },
  { prefix: "/admin/posts", module: "posts" },
  { prefix: "/admin/pages", module: "pages" },
  { prefix: "/admin/menus", module: "menus" },
  { prefix: "/admin/tags", module: "tags" },
  { prefix: "/admin/users", module: "users" },
  { prefix: "/admin/roles", module: "roles" },
  { prefix: "/admin/media", module: "media" },
];

export function moduleForAdminPath(pathname: string): RbacModuleKey | null {
  const path = pathname.split("?")[0] ?? pathname;
  for (const entry of ADMIN_ROUTE_PERMISSION_MAP) {
    if (path === entry.prefix || path.startsWith(`${entry.prefix}/`)) {
      return entry.module;
    }
  }
  return null;
}
