import {
  hasMarketingConsentFromCookieHeader,
  normalizeEmail,
  normalizePhone,
  parseCookieValue,
  sha256Normalize,
} from "./hash";
import type {
  MetaCapiConfig,
  MetaCapiResponse,
  MetaStandardEvent,
  SendMetaCapiEventInput,
} from "./types";

function readEnvPixelId(): string | null {
  return (
    process.env.META_PIXEL_ID?.trim() ||
    process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ||
    null
  );
}

function readEnvCapiToken(): string | null {
  return process.env.META_CAPI_ACCESS_TOKEN?.trim() || null;
}

function readEnvTestCode(): string | null {
  return process.env.META_CAPI_TEST_EVENT_CODE?.trim() || null;
}

/**
 * Sends a single or batch conversion event to Meta Conversions API (Graph API).
 * Never throws — returns detailed response status.
 */
export async function sendMetaCapiEventDetailed(
  input: SendMetaCapiEventInput,
  config?: MetaCapiConfig,
): Promise<MetaCapiResponse> {
  const token = config?.accessToken ?? readEnvCapiToken();
  const pixelId = config?.pixelId ?? readEnvPixelId();
  const apiVersion = config?.apiVersion ?? "v21.0";
  const testEventCode = config?.testEventCode ?? readEnvTestCode();

  if (!token || !pixelId) {
    return {
      success: false,
      error: "Missing META_CAPI_ACCESS_TOKEN or META_PIXEL_ID configuration",
    };
  }

  // Verify marketing consent
  const shouldCheckConsent = config?.checkConsent ?? true;
  if (shouldCheckConsent) {
    const hasConsent =
      typeof config?.checkConsent === "function"
        ? config.checkConsent(input.cookieHeader)
        : hasMarketingConsentFromCookieHeader(input.cookieHeader ?? null);

    if (!hasConsent) {
      return {
        success: false,
        error: "Marketing consent denied or not yet decided by user",
      };
    }
  }

  // Format user data
  const user: Record<string, unknown> = {};
  const email = input.userData?.email?.trim();
  const phone = input.userData?.phone?.trim();

  if (email) user.em = [normalizeEmail(email)];
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits) user.ph = [normalizePhone(digits)];
  }

  if (input.userData?.firstName?.trim()) {
    user.fn = [sha256Normalize(input.userData.firstName)];
  }
  if (input.userData?.lastName?.trim()) {
    user.ln = [sha256Normalize(input.userData.lastName)];
  }
  if (input.userData?.city?.trim()) {
    user.ct = [sha256Normalize(input.userData.city)];
  }
  if (input.userData?.state?.trim()) {
    user.st = [sha256Normalize(input.userData.state)];
  }
  if (input.userData?.zip?.trim()) {
    user.zp = [sha256Normalize(input.userData.zip)];
  }
  if (input.userData?.country?.trim()) {
    user.country = [sha256Normalize(input.userData.country)];
  }
  if (input.userData?.externalId?.trim()) {
    user.external_id = [sha256Normalize(input.userData.externalId)];
  }

  if (input.userData?.clientIp) {
    user.client_ip_address = input.userData.clientIp;
  }
  if (input.userData?.userAgent) {
    user.client_user_agent = input.userData.userAgent;
  }

  const fbp =
    input.userData?.fbp?.trim() ||
    parseCookieValue(input.cookieHeader ?? null, "_fbp");
  const fbc =
    input.userData?.fbc?.trim() ||
    parseCookieValue(input.cookieHeader ?? null, "_fbc");

  if (fbp) user.fbp = fbp;
  if (fbc) user.fbc = fbc;

  const eventPayload: Record<string, unknown> = {
    event_name: input.eventName,
    event_time: input.eventTime ?? Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    event_source_url: input.eventSourceUrl || undefined,
    action_source: input.actionSource || "website",
    user_data: user,
    custom_data: input.customData,
  };

  const body: Record<string, unknown> = {
    data: [eventPayload],
  };

  if (testEventCode) {
    body.test_event_code = testEventCode;
  }

  try {
    const url = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(pixelId)}/events`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[meta-capi] Graph API error", res.status, text.slice(0, 500));
      return {
        success: false,
        statusCode: res.status,
        error: text.slice(0, 500),
      };
    }

    const data = (await res.json().catch(() => ({}))) as {
      events_received?: number;
      fbtrace_id?: string;
    };

    return {
      success: true,
      statusCode: res.status,
      eventsReceived: data.events_received,
      fbtraceId: data.fbtrace_id,
    };
  } catch (err) {
    console.error("[meta-capi] request failed", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown fetch failure",
    };
  }
}

/**
 * Send a Meta Conversion API event. No-ops when token/pixel unset or marketing consent missing.
 * Never throws — logs and returns false on failure.
 */
export async function sendMetaCapiEvent(
  input: SendMetaCapiEventInput,
  config?: MetaCapiConfig,
): Promise<boolean> {
  const result = await sendMetaCapiEventDetailed(input, config);
  return result.success;
}

/**
 * Fires Lead (+ optional Schedule/Contact) for a form conversion via CAPI. Non-blocking.
 */
export async function sendLeadConversionCapi(
  input: {
    eventNames: MetaStandardEvent[];
    eventId: string;
    eventSourceUrl?: string | null;
    email?: string | null;
    phone?: string | null;
    clientIp?: string | null;
    userAgent?: string | null;
    cookieHeader?: string | null;
    formType?: string;
  },
  config?: MetaCapiConfig,
): Promise<void> {
  await Promise.all(
    input.eventNames.map((eventName) =>
      sendMetaCapiEvent(
        {
          eventName,
          eventId: input.eventId,
          eventSourceUrl: input.eventSourceUrl,
          cookieHeader: input.cookieHeader,
          userData: {
            email: input.email,
            phone: input.phone,
            clientIp: input.clientIp,
            userAgent: input.userAgent,
          },
          customData: input.formType ? { form_type: input.formType } : undefined,
        },
        config,
      ),
    ),
  );
}
