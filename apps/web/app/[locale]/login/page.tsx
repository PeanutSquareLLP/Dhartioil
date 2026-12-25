import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";

import { cmsEnabled } from "@/lib/cms-enabled";
import { getOgMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  title: {
    absolute: "Sign In | Dharti Industries Admin",
  },
  robots: {
    index: false,
    follow: false,
  },
  ...getOgMetadata(
    "login",
    "Sign In | Dharti Industries Admin",
    "Use your admin email and password to sign in to the Dharti Industries CMS admin panel."
  ),
};

export const dynamic = "force-dynamic";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getRequestOrigin, safeCallbackUrl } from "@/lib/safe-callback-url";
import { loginFormAction } from "./actions";

export default async function LoginPage(props: { searchParams: Promise<{ callbackUrl?: string; error?: string }> }) {
  if (!cmsEnabled) notFound();

  const session = await auth();
  const searchParams = await props.searchParams;
  const callbackUrl = safeCallbackUrl(searchParams.callbackUrl, await getRequestOrigin());
  if (session?.user?.role === "ADMIN") {
    redirect(callbackUrl);
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Use your admin email and password.</CardDescription>
        </CardHeader>
        <CardContent>
          {searchParams.error === "credentials" ? (
            <p className="mb-4 text-sm text-destructive">Invalid email or password.</p>
          ) : null}
          {searchParams.error === "rate_limit" ? (
            <p className="mb-4 text-sm text-destructive">Too many attempts. Wait a minute, then try again.</p>
          ) : null}
          <form action={loginFormAction} className="space-y-4">
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
            <Button type="submit" className="w-full">
              Continue
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              <Link href="/">Back to site</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
