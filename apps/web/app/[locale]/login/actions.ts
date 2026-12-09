"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";
import { extractClientIp } from "@/lib/forms/spam-guard";
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from "@/lib/login-throttle";
import { getRequestOrigin, safeCallbackUrl } from "@/lib/safe-callback-url";

function hasAuthErrorQuery(urlString: string): boolean {
  try {
    return Boolean(new URL(urlString).searchParams.get("error"));
  } catch {
    return false;
  }
}

export async function loginFormAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const callbackUrl = safeCallbackUrl(
    String(formData.get("callbackUrl") ?? ""),
    await getRequestOrigin(),
  );

  const clientIp = extractClientIp(await headers());

  if (isLoginBlocked(email, clientIp)) {
    redirect(`/login?error=rate_limit&callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  try {
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
      redirectTo: callbackUrl,
    });

    if (typeof result === "string" && hasAuthErrorQuery(result)) {
      recordLoginFailure(email, clientIp);
      redirect(`/login?error=credentials&callbackUrl=${encodeURIComponent(callbackUrl)}`);
    }

    if (
      result &&
      typeof result === "object" &&
      "error" in result &&
      typeof (result as { error?: unknown }).error === "string" &&
      (result as { error: string }).error
    ) {
      recordLoginFailure(email, clientIp);
      redirect(`/login?error=credentials&callbackUrl=${encodeURIComponent(callbackUrl)}`);
    }
  } catch (e) {
    if (e instanceof CredentialsSignin) {
      recordLoginFailure(email, clientIp);
      redirect(`/login?error=credentials&callbackUrl=${encodeURIComponent(callbackUrl)}`);
    }
    throw e;
  }

  clearLoginFailures(email);
  redirect(callbackUrl);
}
