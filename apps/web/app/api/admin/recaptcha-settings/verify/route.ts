import { NextResponse } from "next/server";
import { z } from "zod";

import { requirePermission } from "@/lib/rbac";
import { resolveRecaptchaStatusWithTest } from "@/lib/recaptcha/status";
import { verifyRecaptchaToken } from "@/lib/recaptcha/verify";

export const runtime = "nodejs";

const bodySchema = z.object({
  token: z.string().trim().min(1),
});

export async function POST(req: Request) {
  try {
    await requirePermission("recaptcha", "update");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Token is required" }, { status: 400 });
  }

  const verified = await verifyRecaptchaToken({ token: parsed.data.token });
  const { status, message } = await resolveRecaptchaStatusWithTest(parsed.data.token);

  return NextResponse.json({
    ok: verified.ok,
    status,
    message: verified.ok ? undefined : verified.message ?? message,
    errorCodes: verified.ok ? [] : verified.errorCodes,
  });
}
