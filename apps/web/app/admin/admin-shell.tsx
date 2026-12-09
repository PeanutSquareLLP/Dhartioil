"use client";

import { useEffect, useState } from "react";
import { AdminHeader } from "./admin-header";
import { AdminSidebar } from "./admin-sidebar";
import { Toaster } from "@/components/ui/sonner";

const STORAGE_KEY = "ps-admin-sidebar-collapsed";

type AdminShellProps = {
  children: React.ReactNode;
  userEmail: string | null | undefined;
  userName?: string | null | undefined;
  permissionKeys?: string[];
  isSuperAdmin?: boolean;
  /** Public header logo from Site Identity (falls back to theme in the layout). */
  brandLogo: { src: string; alt: string };
  siteName: string;
};

export function AdminShell({
  children,
  userEmail,
  userName,
  permissionKeys = [],
  isSuperAdmin = false,
  brandLogo,
  siteName,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === "1") setCollapsed(true);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed, hydrated]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AdminSidebar
        userEmail={userEmail}
        userName={userName}
        collapsed={collapsed}
        permissionKeys={permissionKeys}
        isSuperAdmin={isSuperAdmin}
        brandLogo={brandLogo}
        siteName={siteName}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <AdminHeader onToggleSidebar={() => setCollapsed((c) => !c)} />
        <main className="min-h-0 flex-1 overflow-y-auto overflow-x-auto border-border/50 bg-background lg:border-l">
          <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6 lg:py-8">{children}</div>
        </main>
      </div>
      <Toaster />
    </div>
  );
}
