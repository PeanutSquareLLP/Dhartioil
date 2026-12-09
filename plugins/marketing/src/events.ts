import type {
  ConversionEventBundle,
  Ga4EventName,
  MetaStandardEvent,
  ThankYouFormType,
} from "./types";

export type {
  ConversionEventBundle,
  Ga4EventName,
  MetaStandardEvent,
  ThankYouFormType,
};

export function conversionEventsForFormType(type: ThankYouFormType): ConversionEventBundle {
  switch (type) {
    case "consultation":
      return {
        metaEvents: ["Lead", "Schedule"],
        gaEvents: [
          { name: "generate_lead", params: { form_type: "consultation" } },
          { name: "schedule", params: { form_type: "consultation" } },
        ],
      };
    case "contact":
      return {
        metaEvents: ["Lead", "Contact"],
        gaEvents: [
          { name: "generate_lead", params: { form_type: "contact" } },
          { name: "contact", params: { form_type: "contact" } },
        ],
      };
    case "popup":
      // The SAS home popup is the free-trial sign-up form; the Meta campaign
      // optimises on StartTrial, so fire it alongside Lead (same eventID).
      return {
        metaEvents: ["Lead", "StartTrial"],
        gaEvents: [
          { name: "generate_lead", params: { form_type: "popup" } },
          { name: "start_trial", params: { form_type: "popup" } },
        ],
      };
    default:
      return { metaEvents: [], gaEvents: [] };
  }
}

export function isThankYouFormType(value: string | null | undefined): value is ThankYouFormType {
  return value === "consultation" || value === "contact" || value === "popup";
}

export function thankYouPath(type: ThankYouFormType, eventId: string): string {
  const params = new URLSearchParams({ type, eid: eventId });
  return `/thank-you?${params.toString()}`;
}
