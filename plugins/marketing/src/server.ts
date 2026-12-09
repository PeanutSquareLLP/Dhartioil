import { randomUUID } from "crypto";
import type { LeadTrackingContext, MetaStandardEvent } from "./types";

export type { LeadTrackingContext };

export type MetaCapiDispatcher = (payload: {
  eventNames: MetaStandardEvent[];
  eventId: string;
  formType: string;
  email: string;
  phone: string;
  clientIp?: string | null;
  userAgent?: string | null;
  cookieHeader?: string | null;
  eventSourceUrl?: string | null;
}) => Promise<unknown>;

let customCapiDispatcher: MetaCapiDispatcher | null = null;

export function configureCapiDispatcher(dispatcher: MetaCapiDispatcher) {
  customCapiDispatcher = dispatcher;
}

export function createTrackingEventId(): string {
  return randomUUID();
}

export async function trackLeadSubmission(input: {
  eventNames: MetaStandardEvent[];
  formType: string;
  email: string;
  phone: string;
  tracking?: LeadTrackingContext;
}): Promise<string> {
  const eventId = createTrackingEventId();

  const payload = {
    eventNames: input.eventNames,
    eventId,
    formType: input.formType,
    email: input.email,
    phone: input.phone,
    clientIp: input.tracking?.clientIp,
    userAgent: input.tracking?.userAgent,
    cookieHeader: input.tracking?.cookieHeader,
    eventSourceUrl: input.tracking?.eventSourceUrl,
  };

  if (customCapiDispatcher) {
    void customCapiDispatcher(payload).catch((err) => {
      console.error("[track-lead-submission] Custom CAPI failed", err);
    });
  } else {
    // Graceful dynamic import if @peanutsquare/plugin-meta-capi is installed
    void import("@peanutsquare/plugin-meta-capi")
      .then((mod) => mod.sendLeadConversionCapi(payload))
      .catch(() => {
        // Plugin not installed in host app — safe no-op
      });
  }

  return eventId;
}

export function readLeadTrackingFromRequest(
  req: Request,
  clientIp: string | null,
): LeadTrackingContext {
  return {
    cookieHeader: req.headers.get("cookie"),
    userAgent: req.headers.get("user-agent"),
    eventSourceUrl: req.headers.get("referer") || req.headers.get("origin"),
    clientIp,
  };
}
