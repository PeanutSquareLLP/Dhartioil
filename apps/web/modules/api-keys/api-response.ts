import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonError(error: string, status: number, details?: unknown): NextResponse {
  return NextResponse.json(details !== undefined ? { error, details } : { error }, { status });
}

export function zodErrorResponse(err: ZodError): NextResponse {
  return jsonError("Validation failed", 400, err.flatten());
}

export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof ZodError) return zodErrorResponse(err);
  const message = err instanceof Error ? err.message : "Request failed";
  if (/not found/i.test(message)) return jsonError(message, 404);
  if (/unique|already exists|duplicate/i.test(message)) return jsonError(message, 409);
  if (/required|invalid|must |cannot |enter |set a |pick a /i.test(message)) {
    return jsonError(message, 400);
  }
  console.error("[api/v1]", err);
  return jsonError(message, 500);
}
