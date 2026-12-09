import { NextResponse } from "next/server";

import {
  CAREER_CV_MAX_BYTES,
  isAllowedCareerCvMime,
  validateCareerCvExt,
} from "@/lib/forms/career-cv-upload";
import { submitCareerApplication } from "@/lib/forms/submit-career-application";
import { getClientIpFromRequest } from "@/lib/forms/spam-guard";

export const runtime = "nodejs";

function formField(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Please submit the form with your CV file attached." },
        { status: 400 },
      );
    }

    const form = await req.formData();
    const cvFile = form.get("cv");
    if (!(cvFile instanceof File) || cvFile.size === 0) {
      return NextResponse.json({ error: "Please upload your CV" }, { status: 400 });
    }
    if (cvFile.size > CAREER_CV_MAX_BYTES) {
      return NextResponse.json({ error: "CV file must be 5 MB or smaller" }, { status: 400 });
    }
    if (!validateCareerCvExt(cvFile.name)) {
      return NextResponse.json(
        { error: "CV must be a PDF or Word document (.pdf, .doc, .docx)" },
        { status: 400 },
      );
    }
    if (!isAllowedCareerCvMime(cvFile.type)) {
      return NextResponse.json(
        { error: "CV must be a PDF or Word document (.pdf, .doc, .docx)" },
        { status: 400 },
      );
    }

    const cvBuffer = Buffer.from(await cvFile.arrayBuffer());

    const body = {
      jobId: formField(form, "jobId"),
      name: formField(form, "name"),
      email: formField(form, "email"),
      phone: formField(form, "phone"),
      currentCity: formField(form, "currentCity"),
      resume: formField(form, "resume") || undefined,
      message: formField(form, "message") || undefined,
      website: formField(form, "website") || undefined,
      recaptchaToken: formField(form, "recaptchaToken") || undefined,
    };

    const ipAddress = getClientIpFromRequest(req);
    const result = await submitCareerApplication(body, ipAddress, {
      cvUpload: { buffer: cvBuffer, fileName: cvFile.name },
    });

    if (!result.ok) {
      if (result.code === "rate_limit") {
        return NextResponse.json({ error: result.message }, { status: 429 });
      }
      if (result.code === "recaptcha") {
        return NextResponse.json({ error: result.message }, { status: 400 });
      }
      if (result.code === "honeypot") {
        return NextResponse.json({ error: result.message }, { status: 400 });
      }
      if (result.code === "server") {
        return NextResponse.json({ error: result.message }, { status: 500 });
      }
      return NextResponse.json({ error: result.message, details: result.details }, { status: 400 });
    }

    return NextResponse.json(
      { ok: true, emailWarnings: result.emailWarnings },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/forms/career-application]", err);
    return NextResponse.json(
      { error: "Unable to process your application. Please try again." },
      { status: 500 },
    );
  }
}
