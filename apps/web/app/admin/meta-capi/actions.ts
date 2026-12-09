"use server";

import {
  createTrackingEventId,
  sendMetaCapiEventDetailed,
  type MetaStandardEvent,
} from "@peanutsquare/plugin-meta-capi";
import { contextHasPermission, getUserPermissionContext } from "@/lib/rbac";

export interface TestCapiResult {
  success: boolean;
  statusCode?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  error?: string;
  sentPayload?: Record<string, unknown>;
}

export async function testMetaCapiDispatchAction(input: {
  eventName: MetaStandardEvent;
  email?: string;
  phone?: string;
  testEventCode?: string;
}): Promise<TestCapiResult> {
  const ctx = await getUserPermissionContext();
  if (!ctx || !contextHasPermission(ctx, "plugins", "view")) {
    return { success: false, error: "Unauthorized" };
  }

  const eventId = createTrackingEventId();

  const response = await sendMetaCapiEventDetailed(
    {
      eventName: input.eventName,
      eventId,
      eventSourceUrl: "https://peanutsquare.com/admin/meta-capi",
      userData: {
        email: input.email || "test-user@peanutsquare.com",
        phone: input.phone || "+1234567890",
        clientIp: "127.0.0.1",
        userAgent: "PeanutSquare-Admin-Diagnostic/1.0",
      },
      customData: {
        diagnostic_test: true,
        dispatched_from: "admin_test_panel",
      },
    },
    {
      testEventCode: input.testEventCode?.trim() || undefined,
      checkConsent: false, // Diagnostic admin test bypasses cookie gating
    },
  );

  return {
    success: response.success,
    statusCode: response.statusCode,
    eventsReceived: response.eventsReceived,
    fbtraceId: response.fbtraceId,
    error: response.error,
    sentPayload: {
      eventId,
      eventName: input.eventName,
      testEventCode: input.testEventCode || "(none)",
    },
  };
}
