import { readFile } from "fs/promises";
import path from "path";

import { prisma } from "@repo/db";
import { NextResponse } from "next/server";

import {
  careerCvContentType,
  careerCvFileExists,
  resolveCareerCvDiskPath,
} from "@/lib/forms/career-cv-upload";
import { parseCareerSubmissionMetadata } from "@/lib/forms/submission-metadata";
import { ForbiddenError, requirePermission } from "@/lib/rbac";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function attachmentDisposition(fileName: string): string {
  const fallback = fileName.replace(/[^\x20-\x7E]/g, "").replace(/["\\]/g, "") || "cv";
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(_req: Request, context: RouteContext) {
  try {
    await requirePermission("form_submissions", "view");
  } catch (err) {
    const status = err instanceof ForbiddenError ? 403 : 401;
    return NextResponse.json({ error: "Unauthorized" }, { status });
  }

  const { id } = await context.params;
  const submission = await prisma.formSubmission.findUnique({
    where: { id },
    select: { metadata: true },
  });
  const career = parseCareerSubmissionMetadata(submission?.metadata);
  const stored = career?.cvUrl;
  if (!stored) {
    return NextResponse.json({ error: "CV not found" }, { status: 404 });
  }

  const diskPath = resolveCareerCvDiskPath(stored);
  if (!diskPath || !(await careerCvFileExists(diskPath))) {
    return NextResponse.json({ error: "CV not found" }, { status: 404 });
  }

  const bytes = await readFile(diskPath);
  const ext = path.extname(diskPath).toLowerCase();
  const downloadName = career?.cvFileName?.trim() || path.basename(diskPath);

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": careerCvContentType(ext),
      "Content-Disposition": attachmentDisposition(downloadName),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
